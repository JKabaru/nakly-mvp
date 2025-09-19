// Multi-LLM Provider Integration for Nakly MVP
// Supports OpenAI, Anthropic, Google Gemini with unified interface

import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { 
  LLMProvider, 
  ForecastContext, 
  ForecastResult, 
  JudgeEvaluation,
  Prediction,
  Actual 
} from '@/types';

// Base configuration for all providers
interface LLMConfig {
  apiKey: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeout?: number;
}

// Prompt templates following Nakly specification
export class PromptBuilder {
  static buildForecasterPrompt(context: ForecastContext): string {
    const { country, indicator, target_period, historical_data, related_data, peer_data, cutoff_timestamp } = context;

    // Format historical data table
    const contextTable = historical_data
      .slice(-60) // Last 60 points as per spec
      .map(d => `${d.date} | ${d.value_raw.toFixed(2)}`)
      .join('\n');

    // Format related indicators table if available
    const relatedTable = related_data
      ? related_data
          .slice(-60)
          .map(d => `${d.date} | ${d.value_raw.toFixed(2)}`)
          .join('\n')
      : '';

    // Format peer data if available
    const peerInfo = peer_data
      ? peer_data.map(p => `${p.country_name}: ${p.value.toFixed(2)}`).join(', ')
      : '';

    return `YOU ARE: Expert macroeconomic forecaster for ${country.name}.

TARGET:
- Indicator: ${indicator.name} (${indicator.unit_canonical || indicator.symbol})
- Frequency: ${indicator.frequency}
- Horizon: predict for ${target_period}

COUNTRY RELATION MEMO:
${indicator.name} is a ${indicator.category.toLowerCase()} indicator. Consider economic relationships and seasonal patterns specific to ${country.name}.

DATA - Target (values up to cutoff ${cutoff_timestamp}):
PERIOD | ${indicator.name} (${indicator.unit_canonical || '%'})
${contextTable}

${related_data ? `DATA - Related indicators:
PERIOD | Related Values
${relatedTable}` : ''}

${peer_data ? `PEER COMPARISON:
Similar economies: ${peerInfo}` : ''}

TASK:
1) Produce exactly one numeric forecast for ${target_period}.
2) Provide a concise rationale (<=200 words) referencing ONLY the data above.
3) Output JSON EXACTLY in this format:
{"prediction_value": <decimal>, "prediction_unit": "${indicator.unit_canonical || '%'}", "reasoning": "<text up to 200 words>", "confidence": <0.0-1.0>}

CONSTRAINTS:
- No external data, no web lookups.
- No policy or trading advice.
- If unsure, state uncertainty in rationale; prediction must be scalar.
- Reference specific data points and dates in your reasoning.`;
  }

  static buildJudgePrompt(prediction: Prediction, actual: Actual, context: ForecastContext): string {
    const error = Math.abs(prediction.prediction_value - actual.value);
    const errorPercent = (error / Math.abs(actual.value)) * 100;

    return `YOU ARE: Economic forecasting evaluation expert.

TASK: Evaluate the quality of this economic forecast reasoning.

FORECAST DETAILS:
- Country: ${context.country.name}
- Indicator: ${context.indicator.name}
- Target Period: ${actual.target_period}
- Predicted: ${prediction.prediction_value} ${prediction.prediction_unit}
- Actual: ${actual.value} ${actual.unit}
- Error: ${error.toFixed(2)} (${errorPercent.toFixed(1)}%)

FORECASTER REASONING:
"${prediction.reasoning}"

AVAILABLE DATA CONTEXT:
- Historical series with ${context.historical_data.length} data points
- Data cutoff: ${context.cutoff_timestamp}
- Related indicators: ${context.related_data ? 'Available' : 'Not provided'}

EVALUATION CRITERIA:
1. DATA RELEVANCE (40 points): Did the reasoning reference specific data points, dates, and trends from the provided context?
2. LOGICAL STRUCTURE (40 points): Is the reasoning logically coherent with clear cause-and-effect relationships?
3. ECONOMIC PLAUSIBILITY (20 points): Does the reasoning align with economic principles for this indicator and country?

Output JSON in this exact format:
{
  "coherence_score": <0-100>,
  "breakdown": {
    "data_relevance": <0-40>,
    "logical_structure": <0-40>, 
    "economic_plausibility": <0-20>
  },
  "suggestion": "<one sentence improvement suggestion>",
  "reasoning": "<brief explanation of scores>"
}`;
  }
}

// OpenAI Provider Implementation
export class OpenAIProvider implements LLMProvider {
  name = 'OpenAI';
  private client: OpenAI;
  private model: string;
  private temperature: number;
  private maxTokens: number;

  constructor(config: LLMConfig) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      timeout: config.timeout || 60000,
    });
    this.model = config.model || 'gpt-4';
    this.temperature = config.temperature || 0.1; // Low temperature for consistency
    this.maxTokens = config.maxTokens || 1000;
  }

  async generateForecast(context: ForecastContext): Promise<ForecastResult> {
    const prompt = PromptBuilder.buildForecasterPrompt(context);
    
    try {
      const startTime = Date.now();
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: this.temperature,
        max_tokens: this.maxTokens,
        response_format: { type: 'json_object' },
      });

      const processingTime = Date.now() - startTime;
      const content = response.choices[0]?.message?.content;
      
      if (!content) {
        throw new Error('No content in OpenAI response');
      }

      const parsed = JSON.parse(content);
      
      // Validate required fields
      if (typeof parsed.prediction_value !== 'number') {
        throw new Error('Invalid prediction_value in response');
      }

      return {
        prediction_value: parsed.prediction_value,
        prediction_unit: parsed.prediction_unit || context.indicator.unit_canonical || '%',
        confidence: parsed.confidence || 0.5,
        reasoning: parsed.reasoning || 'No reasoning provided',
        assumptions: parsed.assumptions || [],
        raw_response: {
          ...parsed,
          model: this.model,
          processing_time_ms: processingTime,
          token_usage: response.usage,
        },
      };
    } catch (error) {
      throw new Error(`OpenAI forecast failed: ${error}`);
    }
  }

  async evaluateAsJudge(prediction: Prediction, actual: Actual, context?: ForecastContext): Promise<JudgeEvaluation> {
    if (!context) {
      throw new Error('Context required for judge evaluation');
    }

    const prompt = PromptBuilder.buildJudgePrompt(prediction, actual, context);
    
    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2, // Very low for consistent evaluation
        max_tokens: 800,
        response_format: { type: 'json_object' },
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content in judge response');
      }

      const parsed = JSON.parse(content);
      
      return {
        coherence_score: parsed.coherence_score || 0,
        breakdown: {
          data_relevance: parsed.breakdown?.data_relevance || 0,
          logical_structure: parsed.breakdown?.logical_structure || 0,
          economic_plausibility: parsed.breakdown?.economic_plausibility || 0,
        },
        suggestion: parsed.suggestion,
        reasoning: parsed.reasoning || 'No reasoning provided',
      };
    } catch (error) {
      throw new Error(`OpenAI judge evaluation failed: ${error}`);
    }
  }
}

// Anthropic Claude Provider Implementation
export class AnthropicProvider implements LLMProvider {
  name = 'Anthropic';
  private client: Anthropic;
  private model: string;
  private temperature: number;
  private maxTokens: number;

  constructor(config: LLMConfig) {
    this.client = new Anthropic({
      apiKey: config.apiKey,
      timeout: config.timeout || 60000,
    });
    this.model = config.model || 'claude-3-5-sonnet-20241022';
    this.temperature = config.temperature || 0.1;
    this.maxTokens = config.maxTokens || 1000;
  }

  async generateForecast(context: ForecastContext): Promise<ForecastResult> {
    const prompt = PromptBuilder.buildForecasterPrompt(context);
    
    try {
      const startTime = Date.now();
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        temperature: this.temperature,
        messages: [{ role: 'user', content: prompt }],
      });

      const processingTime = Date.now() - startTime;
      const content = response.content[0];
      
      if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
      }

      // Extract JSON from response (Claude may include additional text)
      const jsonMatch = content.text.match(/\{.*\}/s);
      if (!jsonMatch) {
        throw new Error('No JSON found in Claude response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      if (typeof parsed.prediction_value !== 'number') {
        throw new Error('Invalid prediction_value in response');
      }

      return {
        prediction_value: parsed.prediction_value,
        prediction_unit: parsed.prediction_unit || context.indicator.unit_canonical || '%',
        confidence: parsed.confidence || 0.5,
        reasoning: parsed.reasoning || 'No reasoning provided',
        assumptions: parsed.assumptions || [],
        raw_response: {
          ...parsed,
          model: this.model,
          processing_time_ms: processingTime,
          full_response: content.text,
          usage: response.usage,
        },
      };
    } catch (error) {
      throw new Error(`Anthropic forecast failed: ${error}`);
    }
  }

  async evaluateAsJudge(prediction: Prediction, actual: Actual, context?: ForecastContext): Promise<JudgeEvaluation> {
    if (!context) {
      throw new Error('Context required for judge evaluation');
    }

    const prompt = PromptBuilder.buildJudgePrompt(prediction, actual, context);
    
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 800,
        temperature: 0.2,
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
      }

      const jsonMatch = content.text.match(/\{.*\}/s);
      if (!jsonMatch) {
        throw new Error('No JSON found in Claude judge response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      return {
        coherence_score: parsed.coherence_score || 0,
        breakdown: {
          data_relevance: parsed.breakdown?.data_relevance || 0,
          logical_structure: parsed.breakdown?.logical_structure || 0,
          economic_plausibility: parsed.breakdown?.economic_plausibility || 0,
        },
        suggestion: parsed.suggestion,
        reasoning: parsed.reasoning || 'No reasoning provided',
      };
    } catch (error) {
      throw new Error(`Anthropic judge evaluation failed: ${error}`);
    }
  }
}

// Google Gemini Provider Implementation
export class GoogleProvider implements LLMProvider {
  name = 'Google';
  private client: GoogleGenerativeAI;
  private model: string;
  private temperature: number;
  private maxTokens: number;

  constructor(config: LLMConfig) {
    this.client = new GoogleGenerativeAI(config.apiKey);
    this.model = config.model || 'gemini-1.5-pro';
    this.temperature = config.temperature || 0.1;
    this.maxTokens = config.maxTokens || 1000;
  }

  async generateForecast(context: ForecastContext): Promise<ForecastResult> {
    const prompt = PromptBuilder.buildForecasterPrompt(context);
    
    try {
      const startTime = Date.now();
      const model = this.client.getGenerativeModel({ 
        model: this.model,
        generationConfig: {
          temperature: this.temperature,
          maxOutputTokens: this.maxTokens,
          responseMimeType: 'application/json',
        },
      });

      const result = await model.generateContent(prompt);
      const processingTime = Date.now() - startTime;
      const response = result.response;
      const content = response.text();

      if (!content) {
        throw new Error('No content in Gemini response');
      }

      const parsed = JSON.parse(content);
      
      if (typeof parsed.prediction_value !== 'number') {
        throw new Error('Invalid prediction_value in response');
      }

      return {
        prediction_value: parsed.prediction_value,
        prediction_unit: parsed.prediction_unit || context.indicator.unit_canonical || '%',
        confidence: parsed.confidence || 0.5,
        reasoning: parsed.reasoning || 'No reasoning provided',
        assumptions: parsed.assumptions || [],
        raw_response: {
          ...parsed,
          model: this.model,
          processing_time_ms: processingTime,
          usage: response.usageMetadata,
        },
      };
    } catch (error) {
      throw new Error(`Google forecast failed: ${error}`);
    }
  }

  async evaluateAsJudge(prediction: Prediction, actual: Actual, context?: ForecastContext): Promise<JudgeEvaluation> {
    if (!context) {
      throw new Error('Context required for judge evaluation');
    }

    const prompt = PromptBuilder.buildJudgePrompt(prediction, actual, context);
    
    try {
      const model = this.client.getGenerativeModel({ 
        model: this.model,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 800,
          responseMimeType: 'application/json',
        },
      });

      const result = await model.generateContent(prompt);
      const response = result.response;
      const content = response.text();

      if (!content) {
        throw new Error('No content in Gemini judge response');
      }

      const parsed = JSON.parse(content);
      
      return {
        coherence_score: parsed.coherence_score || 0,
        breakdown: {
          data_relevance: parsed.breakdown?.data_relevance || 0,
          logical_structure: parsed.breakdown?.logical_structure || 0,
          economic_plausibility: parsed.breakdown?.economic_plausibility || 0,
        },
        suggestion: parsed.suggestion,
        reasoning: parsed.reasoning || 'No reasoning provided',
      };
    } catch (error) {
      throw new Error(`Google judge evaluation failed: ${error}`);
    }
  }
}

// Simple ARIMA Baseline Implementation
export class ARIMABaseline implements LLMProvider {
  name = 'ARIMA-Baseline';

  async generateForecast(context: ForecastContext): Promise<ForecastResult> {
    const { historical_data } = context;
    
    if (historical_data.length < 3) {
      throw new Error('Insufficient data for ARIMA baseline (minimum 3 points required)');
    }

    // Simple moving average as baseline (placeholder for actual ARIMA)
    const recent_values = historical_data
      .slice(-3)
      .map(d => d.value_raw);
    
    const prediction_value = recent_values.reduce((sum, val) => sum + val, 0) / recent_values.length;
    
    // Calculate simple trend
    const trend = recent_values.length > 1 
      ? (recent_values[recent_values.length - 1] - recent_values[0]) / (recent_values.length - 1)
      : 0;
    
    const adjusted_prediction = prediction_value + trend;

    return {
      prediction_value: adjusted_prediction,
      prediction_unit: context.indicator.unit_canonical || '%',
      confidence: 0.6, // Fixed confidence for baseline
      reasoning: `ARIMA baseline using 3-period moving average (${recent_values.join(', ')}) with trend adjustment of ${trend.toFixed(3)}. Simple statistical model without economic reasoning.`,
      assumptions: ['Stationary time series', 'Linear trend continuation', 'No structural breaks'],
      raw_response: {
        model: 'ARIMA-Baseline',
        method: 'moving_average_with_trend',
        window_size: 3,
        historical_values: recent_values,
        trend: trend,
        base_prediction: prediction_value,
        processing_time_ms: 1, // Instant calculation
      },
    };
  }

  // ARIMA doesn't provide judge evaluation
  async evaluateAsJudge(): Promise<JudgeEvaluation> {
    throw new Error('ARIMA baseline cannot act as judge');
  }
}

// Provider Factory and Management
export class LLMProviderManager {
  private providers: Map<string, LLMProvider> = new Map();

  addProvider(id: string, provider: LLMProvider): void {
    this.providers.set(id, provider);
  }

  getProvider(id: string): LLMProvider | undefined {
    return this.providers.get(id);
  }

  listProviders(): string[] {
    return Array.from(this.providers.keys());
  }

  static createProvider(type: string, config: LLMConfig): LLMProvider {
    switch (type.toLowerCase()) {
      case 'openai':
      case 'gpt':
        return new OpenAIProvider(config);
      case 'anthropic':
      case 'claude':
        return new AnthropicProvider(config);
      case 'google':
      case 'gemini':
        return new GoogleProvider(config);
      case 'arima':
      case 'baseline':
        return new ARIMABaseline();
      default:
        throw new Error(`Unknown LLM provider type: ${type}`);
    }
  }
}

// Global provider manager instance
export const globalProviderManager = new LLMProviderManager();

// Utility functions for provider management
export function initializeLLMProviders(apiKeys: Record<string, string>): void {
  // Initialize all available providers
  if (apiKeys.openai) {
    const openai = new OpenAIProvider({ apiKey: apiKeys.openai });
    globalProviderManager.addProvider('openai', openai);
    globalProviderManager.addProvider('gpt-4', openai);
  }

  if (apiKeys.anthropic) {
    const anthropic = new AnthropicProvider({ apiKey: apiKeys.anthropic });
    globalProviderManager.addProvider('anthropic', anthropic);
    globalProviderManager.addProvider('claude', anthropic);
  }

  if (apiKeys.google) {
    const google = new GoogleProvider({ apiKey: apiKeys.google });
    globalProviderManager.addProvider('google', google);
    globalProviderManager.addProvider('gemini', google);
  }

  // Always add baseline
  const arima = new ARIMABaseline();
  globalProviderManager.addProvider('arima', arima);
  globalProviderManager.addProvider('baseline', arima);
}

export async function validateProviders(providerIds: string[]): Promise<Record<string, boolean>> {
  const results: Record<string, boolean> = {};
  
  for (const id of providerIds) {
    const provider = globalProviderManager.getProvider(id);
    if (!provider) {
      results[id] = false;
      continue;
    }

    // Simple validation - try to get provider info
    try {
      results[id] = provider.name !== undefined;
    } catch {
      results[id] = false;
    }
  }
  
  return results;
}

// Cost estimation utilities
export function estimateForecastCost(
  providerType: string,
  contextLength: number,
  expectedOutputTokens: number = 200
): number {
  const costPerToken: Record<string, { input: number; output: number }> = {
    'openai': { input: 0.00003, output: 0.00006 }, // GPT-4 pricing
    'anthropic': { input: 0.000015, output: 0.000075 }, // Claude-3.5-Sonnet
    'google': { input: 0.000001, output: 0.000003 }, // Gemini Pro
    'arima': { input: 0, output: 0 }, // Free baseline
  };

  const costs = costPerToken[providerType.toLowerCase()];
  if (!costs) return 0;

  return (contextLength * costs.input) + (expectedOutputTokens * costs.output);
}

export function estimateBacktestCost(
  config: {
    countries: number;
    categories: number; 
    timeHorizons: number;
    providers: string[];
  }
): Record<string, number> {
  const totalTasks = config.countries * config.categories * config.timeHorizons;
  const avgContextTokens = 1500; // Estimated tokens per forecast context
  const costs: Record<string, number> = {};

  for (const provider of config.providers) {
    const costPerTask = estimateForecastCost(provider, avgContextTokens);
    costs[provider] = costPerTask * totalTasks;
  }

  return costs;
}