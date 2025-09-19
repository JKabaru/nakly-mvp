// Core TypeScript definitions for Nakly MVP
// Based on database schema and API requirements

export interface User {
  id: string;
  clerk_id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role: 'admin' | 'curator' | 'evaluator' | 'viewer';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApiKey {
  id: string;
  user_id: string;
  service: 'trading_economics' | 'openai' | 'anthropic' | 'google';
  encrypted_key: string;
  key_name?: string;
  is_valid: boolean;
  last_used_at?: string;
  expires_at?: string;
  created_at: string;
}

export interface Country {
  id: string;
  code: string; // ISO 3-letter code
  name: string;
  region?: string;
  income_group?: string;
  is_supported: boolean;
  created_at: string;
}

export interface Indicator {
  id: string;
  symbol: string;
  name: string;
  category: 'Growth' | 'Prices' | 'Money' | 'Trade' | 'Sentiment';
  unit_canonical?: string;
  frequency: 'Annual' | 'Quarterly' | 'Monthly' | 'Weekly' | 'Daily';
  primary_rank: number; // 0 = primary, 1+ = fallbacks
  aliases: string[];
  metadata: Record<string, any>;
  is_active: boolean;
  created_at: string;
}

export interface DataPoint {
  id: string;
  country_code: string;
  indicator_id: string;
  date: string;
  value_raw: number;
  unit_raw: string;
  vintage_date: string;
  release_date?: string;
  ingestion_ts: string;
  hash: string;
}

export interface Model {
  id: string;
  name: string;
  vendor: string;
  version: string;
  model_type: 'llm' | 'baseline';
  context_limit?: number;
  cost_per_token?: number;
  notes?: string;
  is_active: boolean;
  created_at: string;
}

export interface BacktestConfig {
  name: string;
  description?: string;
  countries: string[]; // Country codes
  categories: Indicator['category'][];
  timeframe: {
    start: string;
    end: string;
  };
  duration: number; // Lookahead steps
  models: string[]; // Model IDs
  judge_model?: string;
  simulation_mode: 'blind' | 'feedback_aware';
  vintage_mode: 'first_release' | 'latest';
  include_peers: boolean;
}

export interface Manifest {
  id: string;
  created_by: string;
  name: string;
  description?: string;
  config: BacktestConfig;
  code_commit_sha?: string;
  input_hashes: Record<string, string>;
  vintage_mode: 'first_release' | 'latest';
  status: 'created' | 'running' | 'completed' | 'failed' | 'cancelled';
  started_at?: string;
  completed_at?: string;
  created_at: string;
}

export interface ForecastTask {
  id: string;
  manifest_id: string;
  country_code: string;
  category: Indicator['category'];
  target_indicator_id: string;
  target_period: string;
  cutoff_ts: string;
  context_data: {
    target_series: DataPoint[];
    related_series?: DataPoint[];
    peer_data?: PeerIndicator[];
  };
  status: 'pending' | 'running' | 'completed' | 'failed';
  created_at: string;
}

export interface Prediction {
  id: string;
  task_id: string;
  model_id: string;
  prediction_value: number;
  prediction_unit: string;
  confidence?: number;
  reasoning: string;
  raw_response: Record<string, any>;
  issued_ts: string;
  processing_time_ms?: number;
  cost_usd?: number;
}

export interface Actual {
  id: string;
  country_code: string;
  indicator_id: string;
  target_period: string;
  value: number;
  unit: string;
  release_date?: string;
  vintage_date: string;
  source_id?: string;
  created_at: string;
}

export interface Evaluation {
  id: string;
  prediction_id: string;
  actual_id: string;
  // Numerical metrics
  mae?: number;
  rmse?: number;
  mape?: number;
  smape?: number;
  directional_acc?: number; // 0.0 to 1.0
  // Qualitative metrics
  coherence_score?: number; // 0.0 to 100.0
  data_relevance?: number;
  logical_structure?: number;
  economic_plausibility?: number;
  // Composite
  score_composite: number;
  vintage_mode: 'first_release' | 'latest';
  evaluated_at: string;
}

// Trading Economics API types
export interface TradingEconomicsIndicator {
  Category: string;
  CategoryGroup: string;
  Country: string;
  CountryISO: string;
  Frequency: string;
  HistoricalDataSymbol: string;
  IsAreaChart: boolean;
  LastUpdate: string;
  PreviousValue?: number;
  PreviousValueDate?: string;
  Symbol: string;
  Title: string;
  Unit: string;
  Value?: number;
  ValueDate?: string;
}

export interface TradingEconomicsHistoricalData {
  Country: string;
  Category: string;
  DateTime: string;
  Value: number;
  Frequency: string;
  HistoricalDataSymbol: string;
  LastUpdate: string;
}

export interface TradingEconomicsForecast {
  Country: string;
  Category: string;
  ForecastValue: number;
  ForecastValueDate: string;
  ForecastLastUpdate: string;
  HistoricalDataSymbol: string;
  TradingEconomicsGlobalRank: number;
  Unit: string;
}

export interface PeerIndicator {
  country_code: string;
  country_name: string;
  indicator_symbol: string;
  value: number;
  similarity_score: number;
  last_update: string;
}

// LLM Provider interfaces
export interface LLMProvider {
  name: string;
  generateForecast(context: ForecastContext): Promise<ForecastResult>;
  evaluateAsJudge?(prediction: Prediction, actual: Actual): Promise<JudgeEvaluation>;
}

export interface ForecastContext {
  country: Country;
  indicator: Indicator;
  target_period: string;
  historical_data: DataPoint[];
  related_data?: DataPoint[];
  peer_data?: PeerIndicator[];
  previous_predictions?: Prediction[];
  cutoff_timestamp: string;
}

export interface ForecastResult {
  prediction_value: number;
  prediction_unit: string;
  confidence?: number;
  reasoning: string;
  assumptions?: string[];
  raw_response: Record<string, any>;
}

export interface JudgeEvaluation {
  coherence_score: number; // 0-100
  breakdown: {
    data_relevance: number; // 0-40
    logical_structure: number; // 0-40
    economic_plausibility: number; // 0-20
  };
  suggestion?: string;
  reasoning: string;
}

// Frontend state management types
export interface AppState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

export interface BacktestState {
  currentConfig: Partial<BacktestConfig>;
  availableCountries: Country[];
  availableIndicators: Indicator[];
  availableModels: Model[];
  isConfiguring: boolean;
  isRunning: boolean;
  currentManifest: Manifest | null;
}

export interface ResultsState {
  manifests: Manifest[];
  selectedManifest: Manifest | null;
  evaluations: Evaluation[];
  leaderboard: LeaderboardEntry[];
  isLoading: boolean;
}

export interface LeaderboardEntry {
  model_name: string;
  vendor: string;
  total_predictions: number;
  avg_composite_score: number;
  avg_directional_acc_pct: number;
  avg_smape: number;
  avg_coherence_score: number;
  correct_direction_count: number;
}

// API response types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// Form validation types
export interface BacktestFormData {
  name: string;
  description?: string;
  countries: string[];
  categories: string[];
  startDate: string;
  endDate: string;
  duration: number;
  models: string[];
  judgeModel?: string;
  simulationMode: 'blind' | 'feedback_aware';
  vintageMode: 'first_release' | 'latest';
  includePeers: boolean;
}

export interface ApiKeyFormData {
  service: ApiKey['service'];
  keyName: string;
  keyValue: string;
  expiresAt?: string;
}

// Chart and visualization types
export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
  color?: string;
}

export interface PerformanceMetrics {
  model_id: string;
  model_name: string;
  total_predictions: number;
  accuracy_metrics: {
    mae: number;
    rmse: number;
    smape: number;
    directional_accuracy: number;
  };
  coherence_metrics: {
    avg_coherence: number;
    data_relevance: number;
    logical_structure: number;
    economic_plausibility: number;
  };
  composite_score: number;
}

// Error types
export interface NaklyError {
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: string;
}

export interface ValidationError extends NaklyError {
  field: string;
  value: any;
}

// Utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type Required<T, K extends keyof T> = T & { [P in K]-?: T[P] };

// Event types for real-time updates
export interface BacktestProgressEvent {
  manifest_id: string;
  status: Manifest['status'];
  progress: number; // 0-100
  current_task?: string;
  completed_tasks: number;
  total_tasks: number;
  estimated_completion?: string;
}

export interface ModelResponseEvent {
  task_id: string;
  model_id: string;
  prediction?: Prediction;
  error?: NaklyError;
}

// Configuration constants
export const CATEGORIES = ['Growth', 'Prices', 'Money', 'Trade', 'Sentiment'] as const;
export const FREQUENCIES = ['Annual', 'Quarterly', 'Monthly', 'Weekly', 'Daily'] as const;
export const MODEL_TYPES = ['llm', 'baseline'] as const;
export const VINTAGE_MODES = ['first_release', 'latest'] as const;
export const SIMULATION_MODES = ['blind', 'feedback_aware'] as const;
export const USER_ROLES = ['admin', 'curator', 'evaluator', 'viewer'] as const;