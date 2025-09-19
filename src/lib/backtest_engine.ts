// Nakly Backtesting Engine - Core simulation logic
// Implements deterministic tick-by-tick forecasting with strict vintage cutoffs

import { 
  BacktestConfig, 
  Manifest, 
  ForecastTask, 
  Prediction, 
  Evaluation,
  ForecastContext,
  Country,
  Indicator,
  DataPoint,
  Model,
  LLMProvider,
  JudgeEvaluation
} from '@/types';
import { NaklyDatabase } from './supabase';
import { TradingEconomicsClient } from './trading-economics';
import { globalProviderManager } from './llm-providers';

interface BacktestProgress {
  manifest_id: string;
  status: Manifest['status'];
  progress: number; // 0-100
  current_task?: string;
  completed_tasks: number;
  total_tasks: number;
  estimated_completion?: Date;
  errors: string[];
}

interface TickResult {
  task_id: string;
  predictions: Prediction[];
  evaluations: Evaluation[];
  errors: string[];
}

export class BacktestEngine {
  private progressCallback?: (progress: BacktestProgress) => void;
  
  constructor(
    private db: NaklyDatabase,
    private teClient: TradingEconomicsClient,
    onProgress?: (progress: BacktestProgress) => void
  ) {
    this.progressCallback = onProgress;
  }

  /**
   * Main entry point for running a backtest
   */
  async runBacktest(manifest: Manifest): Promise<void> {
    const config = manifest.config;
    const progress: BacktestProgress = {
      manifest_id: manifest.id,
      status: 'running',
      progress: 0,
      completed_tasks: 0,
      total_tasks: 0,
      errors: [],
    };

    try {
      // Update manifest status
      await this.db.updateManifestStatus(manifest.id, 'running', {
        started_at: new Date().toISOString(),
      });

      this.reportProgress({ ...progress, current_task: 'Validating configuration' });

      // Step 1: Validate configuration and providers
      await this.validateConfiguration(config);
      progress.progress = 10;
      this.reportProgress(progress);

      // Step 2: Pre-fetch all required data
      this.reportProgress({ ...progress, current_task: 'Pre-fetching historical data' });
      const dataCache = await this.prefetchData(config);
      progress.progress = 30;
      this.reportProgress(progress);

      // Step 3: Generate forecast tasks
      this.reportProgress({ ...progress, current_task: 'Generating forecast tasks' });
      const tasks = await this.generateForecastTasks(manifest.id, config, dataCache);
      progress.total_tasks = tasks.length;
      progress.progress = 40;
      this.reportProgress(progress);

      // Step 4: Execute tick-by-tick simulation
      this.reportProgress({ ...progress, current_task: 'Running simulations' });
      for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];
        
        try {
          const tickResult = await this.executeTickSimulation(task, config, dataCache);
          progress.completed_tasks = i + 1;
          progress.progress = 40 + Math.floor((i + 1) / tasks.length * 50);
          
          this.reportProgress({
            ...progress,
            current_task: `Processing ${task.country_code} ${task.category} (${i + 1}/${tasks.length})`,
          });

          // Optional: Brief pause to prevent overwhelming APIs
          if (i < tasks.length - 1) {
            await this.sleep(100);
          }
        } catch (error) {
          const errorMsg = `Task ${task.id} failed: ${error}`;
          progress.errors.push(errorMsg);
          console.error(errorMsg);
          
          // Continue with other tasks unless too many failures
          if (progress.errors.length > Math.floor(tasks.length * 0.1)) {
            throw new Error(`Too many task failures (${progress.errors.length})`);
          }
        }
      }

      // Step 5: Finalize results
      this.reportProgress({ ...progress, current_task: 'Finalizing results' });
      await this.finalizeBacktest(manifest.id);
      progress.progress = 100;
      progress.status = 'completed';

      await this.db.updateManifestStatus(manifest.id, 'completed', {
        completed_at: new Date().toISOString(),
      });

      this.reportProgress(progress);
      
    } catch (error) {
      console.error('Backtest failed:', error);
      progress.status = 'failed';
      progress.errors.push(error instanceof Error ? error.message : 'Unknown error');
      
      await this.db.updateManifestStatus(manifest.id, 'failed');
      this.reportProgress(progress);
      
      throw error;
    }
  }

  private async validateConfiguration(config: BacktestConfig): Promise<void> {
    // Validate date range
    const start = new Date(config.timeframe.start);
    const end = new Date(config.timeframe.end);
    
    if (start >= end) {
      throw new Error('Start date must be before end date');
    }
    
    if (end > new Date()) {
      throw new Error('End date cannot be in the future');
    }

    // Validate models exist and are accessible
    const availableProviders = globalProviderManager.listProviders();
    for (const modelId of config.models) {
      if (!availableProviders.includes(modelId)) {
        throw new Error(`Model ${modelId} is not available`);
      }
    }

    // Validate countries and categories
    const countries = await this.db.getCountries();
    const indicators = await this.db.getIndicators();
    
    const countryMap = new Map(countries.map(c => [c.code, c]));
    const categoryMap = new Map(indicators.map(i => [i.category, i]));
    
    for (const countryCode of config.countries) {
      if (!countryMap.has(countryCode)) {
        throw new Error(`Country ${countryCode} is not supported`);
      }
    }
    
    for (const category of config.categories) {
      if (!categoryMap.has(category)) {
        throw new Error(`Category ${category} is not supported`);
      }
    }
  }

  private async prefetchData(config: BacktestConfig): Promise<Map<string, DataPoint[]>> {
    const dataCache = new Map<string, DataPoint[]>();
    const startDate = config.timeframe.start;
    const endDate = config.timeframe.end;
    
    // Add buffer for historical context (lookback window)
    const bufferDate = new Date(startDate);
    bufferDate.setFullYear(bufferDate.getFullYear() - 2); // 2-year lookback
    
    const indicators = await this.db.getIndicators();
    
    for (const countryCode of config.countries) {
      for (const category of config.categories) {
        // Find primary indicator for this category
        const primaryIndicator = indicators
          .filter(i => i.category === category && i.primary_rank === 0)
          .sort((a, b) => a.primary_rank - b.primary_rank)[0];
        
        if (!primaryIndicator) {
          console.warn(`No primary indicator found for ${countryCode} ${category}`);
          continue;
        }
        
        try {
          // Fetch historical data from Trading Economics
          const historicalData = await this.teClient.getHistoricalData(
            countryCode,
            primaryIndicator.symbol,
            bufferDate.toISOString().split('T')[0],
            endDate
          );
          
          // Transform to DataPoint format
          const dataPoints = this.teClient.transformToDataPoints(
            historicalData,
            countryCode,
            primaryIndicator.id
          );
          
          const cacheKey = `${countryCode}_${category}`;
          dataCache.set(cacheKey, dataPoints);
          
          // Store in database for governance
          await this.db.storeHistoricalData(dataPoints.map(dp => ({
            country_code: dp.country_code,
            indicator_id: dp.indicator_id,
            date: dp.date,
            value_raw: dp.value_raw,
            unit_raw: dp.unit_raw,
            vintage_date: dp.vintage_date,
            release_date: dp.release_date,
            ingestion_ts: dp.ingestion_ts,
            hash: dp.hash,
          })));
          
        } catch (error) {
          console.warn(`Failed to prefetch ${countryCode} ${category}:`, error);
        }
      }
    }
    
    return dataCache;
  }

  private async generateForecastTasks(
    manifestId: string, 
    config: BacktestConfig,
    dataCache: Map<string, DataPoint[]>
  ): Promise<ForecastTask[]> {
    const tasks: ForecastTask[] = [];
    const start = new Date(config.timeframe.start);
    const end = new Date(config.timeframe.end);
    
    // Generate time periods based on duration
    const periods = this.generateTimePeriods(start, end, config.duration);
    
    for (const countryCode of config.countries) {
      for (const category of config.categories) {
        const cacheKey = `${countryCode}_${category}`;
        const historicalData = dataCache.get(cacheKey);
        
        if (!historicalData || historicalData.length === 0) {
          console.warn(`No data available for ${countryCode} ${category}`);
          continue;
        }
        
        // Get indicator info
        const indicators = await this.db.getIndicators(category);
        const primaryIndicator = indicators.find(i => i.primary_rank === 0);
        
        if (!primaryIndicator) continue;
        
        for (const period of periods) {
          // Create cutoff timestamp (no data beyond this point)
          const cutoffDate = new Date(period.target);
          cutoffDate.setDate(cutoffDate.getDate() - config.duration * 30); // Approximate monthly intervals
          
          // Filter historical data up to cutoff
          const contextData = historicalData.filter(d => 
            new Date(d.date) < cutoffDate
          );
          
          if (contextData.length < 3) {
            console.warn(`Insufficient context data for ${countryCode} ${category} ${period.target}`);
            continue;
          }
          
          const task: ForecastTask = {
            id: `${manifestId}_${countryCode}_${category}_${period.target}`,
            manifest_id: manifestId,
            country_code: countryCode,
            category,
            target_indicator_id: primaryIndicator.id,
            target_period: period.target,
            cutoff_ts: cutoffDate.toISOString(),
            context_data: {
              target_series: contextData,
            },
            status: 'pending',
            created_at: new Date().toISOString(),
          };
          
          tasks.push(task);
        }
      }
    }
    
    return tasks;
  }

  private generateTimePeriods(start: Date, end: Date, duration: number): Array<{ target: string }> {
    const periods: Array<{ target: string }> = [];
    const current = new Date(start);
    
    while (current <= end) {
      periods.push({
        target: current.toISOString().split('T')[0],
      });
      
      // Move to next period (monthly for MVP)
      current.setMonth(current.getMonth() + 1);
    }
    
    return periods;
  }

  private async executeTickSimulation(
    task: ForecastTask,
    config: BacktestConfig,
    dataCache: Map<string, DataPoint[]>
  ): Promise<TickResult> {
    const result: TickResult = {
      task_id: task.id,
      predictions: [],
      evaluations: [],
      errors: [],
    };

    try {
      // Get country and indicator info
      const countries = await this.db.getCountries();
      const indicators = await this.db.getIndicators();
      
      const country = countries.find(c => c.code === task.country_code);
      const indicator = indicators.find(i => i.id === task.target_indicator_id);
      
      if (!country || !indicator) {
        throw new Error(`Missing country or indicator data for task ${task.id}`);
      }

      // Build forecast context
      const context: ForecastContext = {
        country,
        indicator,
        target_period: task.target_period,
        historical_data: task.context_data.target_series,
        cutoff_timestamp: task.cutoff_ts,
      };

      // Run predictions for each configured model
      for (const modelId of config.models) {
        try {
          const provider = globalProviderManager.getProvider(modelId);
          if (!provider) {
            result.errors.push(`Provider ${modelId} not found`);
            continue;
          }

          const forecastResult = await provider.generateForecast(context);
          
          // Store prediction
          const prediction: Prediction = {
            id: `${task.id}_${modelId}`,
            task_id: task.id,
            model_id: modelId,
            prediction_value: forecastResult.prediction_value,
            prediction_unit: forecastResult.prediction_unit,
            confidence: forecastResult.confidence,
            reasoning: forecastResult.reasoning,
            raw_response: forecastResult.raw_response,
            issued_ts: new Date().toISOString(),
            processing_time_ms: forecastResult.raw_response.processing_time_ms,
          };

          const storedPrediction = await this.db.storePrediction(prediction);
          result.predictions.push(storedPrediction);

          // Get actual value for evaluation (if available)
          const actualValue = await this.getActualValue(
            task.country_code,
            task.target_indicator_id,
            task.target_period,
            config.vintage_mode
          );

          if (actualValue) {
            // Calculate numerical metrics
            const evaluation = await this.evaluatePrediction(
              storedPrediction,
              actualValue,
              context,
              config.judge_model
            );

            const storedEvaluation = await this.db.storeEvaluation(evaluation);
            result.evaluations.push(storedEvaluation);
          }

        } catch (error) {
          const errorMsg = `Model ${modelId} failed: ${error}`;
          result.errors.push(errorMsg);
          console.error(errorMsg);
        }
      }

    } catch (error) {
      const errorMsg = `Task execution failed: ${error}`;
      result.errors.push(errorMsg);
      console.error(errorMsg);
    }

    return result;
  }

  private async getActualValue(
    countryCode: string,
    indicatorId: string,
    targetPeriod: string,
    vintageMode: 'first_release' | 'latest'
  ): Promise<any | null> {
    try {
      const historicalData = await this.db.getHistoricalData(
        countryCode,
        indicatorId,
        targetPeriod,
        targetPeriod
      );

      if (historicalData.length === 0) return null;

      // Apply vintage mode logic
      let actual;
      if (vintageMode === 'first_release') {
        // Find earliest vintage for this period
        actual = historicalData.reduce((earliest, current) => 
          new Date(current.vintage_date) < new Date(earliest.vintage_date) ? current : earliest
        );
      } else {
        // Find latest vintage for this period
        actual = historicalData.reduce((latest, current) => 
          new Date(current.vintage_date) > new Date(latest.vintage_date) ? current : latest
        );
      }

      return {
        id: actual.id,
        country_code: countryCode,
        indicator_id: indicatorId,
        target_period: targetPeriod,
        value: actual.value_raw,
        unit: actual.unit_raw,
        vintage_date: actual.vintage_date,
        release_date: actual.release_date,
        created_at: new Date().toISOString(),
      };

    } catch (error) {
      console.warn(`Failed to get actual value for ${countryCode}/${indicatorId}/${targetPeriod}:`, error);
      return null;
    }
  }

  private async evaluatePrediction(
    prediction: Prediction,
    actual: any,
    context: ForecastContext,
    judgeModelId?: string
  ): Promise<Partial<Evaluation>> {
    const predictedValue = prediction.prediction_value;
    const actualValue = actual.value;
    
    // Calculate numerical metrics
    const mae = Math.abs(predictedValue - actualValue);
    const rmse = Math.sqrt(Math.pow(predictedValue - actualValue, 2));
    const mape = Math.abs((predictedValue - actualValue) / actualValue) * 100;
    const smape = (Math.abs(predictedValue - actualValue) / ((Math.abs(predictedValue) + Math.abs(actualValue)) / 2)) * 100;
    
    // Calculate directional accuracy
    const previousValue = context.historical_data[context.historical_data.length - 1]?.value_raw;
    let directional_acc = 0;
    
    if (previousValue !== undefined) {
      const actualDirection = actualValue > previousValue ? 1 : -1;
      const predictedDirection = predictedValue > previousValue ? 1 : -1;
      directional_acc = actualDirection === predictedDirection ? 1 : 0;
    }

    // Calculate coherence score using judge model
    let coherence_score = 0;
    let data_relevance = 0;
    let logical_structure = 0;
    let economic_plausibility = 0;

    if (judgeModelId) {
      try {
        const judgeProvider = globalProviderManager.getProvider(judgeModelId);
        if (judgeProvider && judgeProvider.evaluateAsJudge) {
          const judgeEvaluation = await judgeProvider.evaluateAsJudge(prediction, actual, context);
          coherence_score = judgeEvaluation.coherence_score;
          data_relevance = judgeEvaluation.breakdown.data_relevance;
          logical_structure = judgeEvaluation.breakdown.logical_structure;
          economic_plausibility = judgeEvaluation.breakdown.economic_plausibility;
        }
      } catch (error) {
        console.warn(`Judge evaluation failed: ${error}`);
        // Use rule-based fallback
        coherence_score = this.calculateRuleBasedCoherence(prediction, context);
      }
    } else {
      // Use rule-based coherence scoring
      coherence_score = this.calculateRuleBasedCoherence(prediction, context);
    }

    return {
      prediction_id: prediction.id,
      actual_id: actual.id,
      mae,
      rmse,
      mape,
      smape,
      directional_acc,
      coherence_score,
      data_relevance,
      logical_structure,
      economic_plausibility,
      vintage_mode: 'first_release', // TODO: Use actual vintage mode
      evaluated_at: new Date().toISOString(),
    };
  }

  private calculateRuleBasedCoherence(prediction: Prediction, context: ForecastContext): number {
    const reasoning = prediction.reasoning.toLowerCase();
    let score = 0;

    // Data relevance (40 points): Check for references to data, dates, trends
    const dataKeywords = ['data', 'trend', 'recent', 'previous', 'increase', 'decrease', 'rate', 'period'];
    const dataReferences = dataKeywords.filter(keyword => reasoning.includes(keyword)).length;
    const dataRelevance = Math.min(40, (dataReferences / dataKeywords.length) * 40);

    // Logical structure (40 points): Check for logical connectors and structure
    const logicalKeywords = ['because', 'therefore', 'due to', 'as a result', 'consequently', 'given', 'based on'];
    const logicalStructure = logicalKeywords.some(keyword => reasoning.includes(keyword)) ? 30 : 10;

    // Economic plausibility (20 points): Basic check for economic terms
    const economicKeywords = ['inflation', 'growth', 'economic', 'policy', 'market', 'demand', 'supply'];
    const economicReferences = economicKeywords.filter(keyword => reasoning.includes(keyword)).length;
    const economicPlausibility = Math.min(20, (economicReferences / 3) * 20);

    score = dataRelevance + logicalStructure + economicPlausibility;
    return Math.min(100, Math.max(0, score));
  }

  private async finalizeBacktest(manifestId: string): Promise<void> {
    // Log completion audit
    await this.db.logAudit(
      'manifest',
      manifestId,
      'completed',
      undefined,
      { timestamp: new Date().toISOString() }
    );

    // TODO: Generate summary statistics
    // TODO: Update cached leaderboards if needed
  }

  private reportProgress(progress: BacktestProgress): void {
    if (this.progressCallback) {
      this.progressCallback(progress);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Static utility methods
  static calculateEstimatedDuration(config: BacktestConfig): number {
    const totalTasks = config.countries.length * config.categories.length;
    const timePerTask = 30; // 30 seconds average per task
    const modelMultiplier = config.models.length * 0.8; // Parallel execution efficiency
    
    return Math.ceil(totalTasks * timePerTask * modelMultiplier / 60); // Return in minutes
  }

  static validateDateRange(start: string, end: string, duration: number): string[] {
    const errors: string[] = [];
    const startDate = new Date(start);
    const endDate = new Date(end);
    const now = new Date();
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      errors.push('Invalid date format');
    }
    
    if (startDate >= endDate) {
      errors.push('Start date must be before end date');
    }
    
    if (endDate > now) {
      errors.push('End date cannot be in the future');
    }
    
    // Check if there's enough time for at least one prediction
    const minDuration = duration * 30 * 24 * 60 * 60 * 1000; // Convert to milliseconds
    if (endDate.getTime() - startDate.getTime() < minDuration) {
      errors.push(`Time range too short for duration of ${duration} periods`);
    }
    
    return errors;
  }
}

// Scoring utilities
export class ScoringUtils {
  static calculateDirectionalAccuracy(
    predicted: number,
    actual: number,
    previous: number,
    epsilon: number = 0.001
  ): number {
    const actualChange = actual - previous;
    const predictedChange = predicted - previous;
    
    // Handle flat cases
    if (Math.abs(actualChange) < epsilon && Math.abs(predictedChange) < epsilon) {
      return 1; // Both predicted and actual were flat
    }
    
    // Check direction match
    return (actualChange * predictedChange > 0) ? 1 : 0;
  }

  static calculateMagnitudeScore(
    predicted: number,
    actual: number,
    tolerance: number = 0.05
  ): number {
    const error = Math.abs(predicted - actual) / Math.abs(actual);
    return error <= tolerance ? 1 : Math.max(0, 1 - (error - tolerance) / tolerance);
  }

  static normalizeScores(
    scores: Array<{ model: string; value: number }>,
    method: 'zscore' | 'minmax' = 'zscore'
  ): Array<{ model: string; normalized: number }> {
    if (scores.length === 0) return [];
    
    const values = scores.map(s => s.value);
    
    if (method === 'zscore') {
      const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
      const std = Math.sqrt(values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length);
      
      if (std === 0) {
        return scores.map(s => ({ model: s.model, normalized: 50 }));
      }
      
      return scores.map(s => ({
        model: s.model,
        normalized: Math.max(0, Math.min(100, 50 + ((s.value - mean) / std) * 15))
      }));
    } else {
      const min = Math.min(...values);
      const max = Math.max(...values);
      const range = max - min;
      
      if (range === 0) {
        return scores.map(s => ({ model: s.model, normalized: 50 }));
      }
      
      return scores.map(s => ({
        model: s.model,
        normalized: ((s.value - min) / range) * 100
      }));
    }
  }
}