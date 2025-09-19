// Trading Economics API Client for Nakly MVP
// Production-ready client with rate limiting, retries, and error handling

import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { 
  TradingEconomicsIndicator, 
  TradingEconomicsHistoricalData, 
  TradingEconomicsForecast,
  Country,
  DataPoint 
} from '@/types';

interface TradingEconomicsConfig {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  maxRetries?: number;
  rateLimitDelay?: number;
}

interface RateLimiter {
  lastRequestTime: number;
  requestCount: number;
  windowStart: number;
  maxRequestsPerSecond: number;
  maxRequestsPerHour: number;
}

export class TradingEconomicsClient {
  private client: AxiosInstance;
  private rateLimiter: RateLimiter;
  private config: Required<TradingEconomicsConfig>;

  constructor(config: TradingEconomicsConfig) {
    this.config = {
      baseUrl: 'https://api.tradingeconomics.com',
      timeout: 30000,
      maxRetries: 3,
      rateLimitDelay: 1100, // Just over 1 second to respect 1 req/sec limit
      ...config,
    };

    this.rateLimiter = {
      lastRequestTime: 0,
      requestCount: 0,
      windowStart: Date.now(),
      maxRequestsPerSecond: 1,
      maxRequestsPerHour: 3600, // Conservative estimate
    };

    this.client = axios.create({
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Nakly-MVP/1.0',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor for rate limiting and auth
    this.client.interceptors.request.use(
      async (config) => {
        await this.enforceRateLimit();
        
        // Add API key to query params
        config.params = {
          ...config.params,
          c: this.config.apiKey,
          f: 'json', // Force JSON format
        };

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling and retries
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        // Handle rate limiting (429) with exponential backoff
        if (error.response?.status === 429 && !originalRequest._retry) {
          originalRequest._retry = true;
          const delay = Math.min(this.config.rateLimitDelay * 2, 10000);
          await this.sleep(delay);
          return this.client(originalRequest);
        }

        // Handle server errors (5xx) with retry
        if (
          error.response?.status >= 500 &&
          originalRequest._retryCount < this.config.maxRetries
        ) {
          originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;
          const delay = Math.pow(2, originalRequest._retryCount) * 1000;
          await this.sleep(delay);
          return this.client(originalRequest);
        }

        return Promise.reject(this.transformError(error));
      }
    );
  }

  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.rateLimiter.lastRequestTime;

    // Reset hourly counter if needed
    if (now - this.rateLimiter.windowStart > 3600000) {
      this.rateLimiter.requestCount = 0;
      this.rateLimiter.windowStart = now;
    }

    // Check hourly limit
    if (this.rateLimiter.requestCount >= this.rateLimiter.maxRequestsPerHour) {
      const waitTime = 3600000 - (now - this.rateLimiter.windowStart);
      throw new Error(`Hourly rate limit exceeded. Wait ${Math.ceil(waitTime / 60000)} minutes.`);
    }

    // Enforce per-second rate limit
    if (timeSinceLastRequest < this.config.rateLimitDelay) {
      const delay = this.config.rateLimitDelay - timeSinceLastRequest;
      await this.sleep(delay);
    }

    this.rateLimiter.lastRequestTime = Date.now();
    this.rateLimiter.requestCount++;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private transformError(error: any): Error {
    if (error.response) {
      const status = error.response.status;
      const message = error.response.data?.message || error.message;
      
      switch (status) {
        case 401:
          return new Error('Invalid API key or unauthorized access');
        case 403:
          return new Error('Access forbidden. Check your subscription level.');
        case 404:
          return new Error('Resource not found. Check country/indicator symbols.');
        case 429:
          return new Error('Rate limit exceeded. Please slow down your requests.');
        default:
          return new Error(`API Error (${status}): ${message}`);
      }
    }
    
    if (error.code === 'ECONNABORTED') {
      return new Error('Request timeout. Trading Economics API might be slow.');
    }
    
    return new Error(`Network Error: ${error.message}`);
  }

  // Core API Methods

  /**
   * Get all available countries
   */
  async getCountries(): Promise<Country[]> {
    try {
      const response: AxiosResponse<any[]> = await this.client.get('/country');
      
      return response.data.map((item: any) => ({
        id: item.CountryISO || item.Country,
        code: item.CountryISO || this.extractCountryCode(item.Country),
        name: item.Country,
        region: item.Region,
        income_group: item.IncomeGroup,
        is_supported: true,
        created_at: new Date().toISOString(),
      }));
    } catch (error) {
      throw new Error(`Failed to fetch countries: ${error}`);
    }
  }

  /**
   * Get all indicators for a specific country
   */
  async getIndicators(countryCode?: string): Promise<TradingEconomicsIndicator[]> {
    try {
      const endpoint = countryCode ? `/country/${countryCode}` : '/indicators';
      const response: AxiosResponse<TradingEconomicsIndicator[]> = await this.client.get(endpoint, {
        params: { calendar: 1 } // Filter to calendar indicators
      });
      
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch indicators: ${error}`);
    }
  }

  /**
   * Get historical data for a specific indicator
   */
  async getHistoricalData(
    country: string,
    indicator: string,
    startDate?: string,
    endDate?: string
  ): Promise<TradingEconomicsHistoricalData[]> {
    try {
      const params: Record<string, any> = {};
      if (startDate) params.d1 = startDate;
      if (endDate) params.d2 = endDate;

      const response: AxiosResponse<TradingEconomicsHistoricalData[]> = await this.client.get(
        `/historical/country/${encodeURIComponent(country)}/indicator/${encodeURIComponent(indicator)}`,
        { params }
      );
      
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch historical data for ${country}/${indicator}: ${error}`);
    }
  }

  /**
   * Get forecasts for a specific indicator
   */
  async getForecasts(
    country: string,
    indicator: string
  ): Promise<TradingEconomicsForecast[]> {
    try {
      const response: AxiosResponse<TradingEconomicsForecast[]> = await this.client.get(
        `/forecast/country/${encodeURIComponent(country)}/indicator/${encodeURIComponent(indicator)}`
      );
      
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch forecasts for ${country}/${indicator}: ${error}`);
    }
  }

  /**
   * Get peer indicators for comparison
   */
  async getPeers(ticker: string): Promise<any[]> {
    try {
      const response: AxiosResponse<any[]> = await this.client.get(`/peers/${encodeURIComponent(ticker)}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch peers for ${ticker}: ${error}`);
    }
  }

  /**
   * Get peer indicators by country and category
   */
  async getPeersByCountryCategory(country: string, category: string): Promise<any[]> {
    try {
      const response: AxiosResponse<any[]> = await this.client.get(
        `/peers/country/${encodeURIComponent(country)}/${encodeURIComponent(category)}`
      );
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch peers for ${country}/${category}: ${error}`);
    }
  }

  /**
   * Get latest data updates
   */
  async getLatestUpdates(country?: string, date?: string): Promise<any[]> {
    try {
      const params: Record<string, any> = {};
      if (country) params.country = country;
      if (date) params.date = date;

      const response: AxiosResponse<any[]> = await this.client.get('/historical/latest', { params });
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch latest updates: ${error}`);
    }
  }

  /**
   * Batch fetch multiple indicators for a country
   */
  async batchFetchIndicators(
    country: string,
    indicators: string[],
    startDate?: string,
    endDate?: string
  ): Promise<Record<string, TradingEconomicsHistoricalData[]>> {
    const results: Record<string, TradingEconomicsHistoricalData[]> = {};
    
    // Process indicators sequentially to respect rate limits
    for (const indicator of indicators) {
      try {
        const data = await this.getHistoricalData(country, indicator, startDate, endDate);
        results[indicator] = data;
      } catch (error) {
        console.warn(`Failed to fetch ${indicator} for ${country}:`, error);
        results[indicator] = [];
      }
    }
    
    return results;
  }

  // Utility Methods

  private extractCountryCode(countryName: string): string {
    // Map common country names to ISO codes
    const countryMap: Record<string, string> = {
      'United States': 'USA',
      'United Kingdom': 'GBR',
      'Germany': 'DEU',
      'Japan': 'JPN',
      'China': 'CHN',
      'Brazil': 'BRA',
      'India': 'IND',
      'South Africa': 'ZAF',
      'Mexico': 'MEX',
      'Nigeria': 'NGA',
      // Add more mappings as needed
    };

    return countryMap[countryName] || countryName.substring(0, 3).toUpperCase();
  }

  /**
   * Validate API key by making a test request
   */
  async validateApiKey(): Promise<boolean> {
    try {
      const response = await this.client.get('/country', {
        params: { c: this.config.apiKey }
      });
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get current rate limit status
   */
  getRateLimitStatus(): {
    requestsThisHour: number;
    maxRequestsPerHour: number;
    timeUntilReset: number;
    canMakeRequest: boolean;
  } {
    const now = Date.now();
    const timeUntilReset = 3600000 - (now - this.rateLimiter.windowStart);
    const canMakeRequest = this.rateLimiter.requestCount < this.rateLimiter.maxRequestsPerHour;

    return {
      requestsThisHour: this.rateLimiter.requestCount,
      maxRequestsPerHour: this.rateLimiter.maxRequestsPerHour,
      timeUntilReset: Math.max(0, timeUntilReset),
      canMakeRequest,
    };
  }

  /**
   * Transform Trading Economics data to Nakly DataPoint format
   */
  transformToDataPoints(
    data: TradingEconomicsHistoricalData[],
    countryCode: string,
    indicatorId: string
  ): DataPoint[] {
    return data.map((item, index) => ({
      id: `${countryCode}_${indicatorId}_${item.DateTime}_${index}`,
      country_code: countryCode,
      indicator_id: indicatorId,
      date: item.DateTime,
      value_raw: item.Value,
      unit_raw: item.Frequency,
      vintage_date: item.LastUpdate,
      release_date: item.LastUpdate,
      ingestion_ts: new Date().toISOString(),
      hash: this.generateDataHash(item),
    }));
  }

  private generateDataHash(data: any): string {
    // Simple hash generation - in production, use crypto.createHash
    const str = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
  }
}

// Factory function for easy client creation
export function createTradingEconomicsClient(apiKey: string): TradingEconomicsClient {
  if (!apiKey || apiKey === 'guest:guest') {
    console.warn('Using guest API key. This has limited access and is for testing only.');
  }

  return new TradingEconomicsClient({
    apiKey,
    rateLimitDelay: 1100, // Slightly over 1 second
    maxRetries: 3,
    timeout: 30000,
  });
}

// Singleton pattern for app-wide usage
let globalClient: TradingEconomicsClient | null = null;

export function getTradingEconomicsClient(): TradingEconomicsClient | null {
  return globalClient;
}

export function initializeTradingEconomicsClient(apiKey: string): TradingEconomicsClient {
  globalClient = createTradingEconomicsClient(apiKey);
  return globalClient;
}

// Type guards and validation utilities
export function isTradingEconomicsIndicator(obj: any): obj is TradingEconomicsIndicator {
  return (
    obj &&
    typeof obj.Country === 'string' &&
    typeof obj.Category === 'string' &&
    typeof obj.Symbol === 'string'
  );
}

export function isTradingEconomicsHistoricalData(obj: any): obj is TradingEconomicsHistoricalData {
  return (
    obj &&
    typeof obj.Country === 'string' &&
    typeof obj.DateTime === 'string' &&
    typeof obj.Value === 'number'
  );
}

// Error classes for better error handling
export class TradingEconomicsError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public endpoint?: string
  ) {
    super(message);
    this.name = 'TradingEconomicsError';
  }
}

export class RateLimitError extends TradingEconomicsError {
  constructor(message = 'Rate limit exceeded') {
    super(message, 429);
    this.name = 'RateLimitError';
  }
}

export class AuthenticationError extends TradingEconomicsError {
  constructor(message = 'Invalid API key') {
    super(message, 401);
    this.name = 'AuthenticationError';
  }
}

// Helper functions for common operations
export async function fetchCountryIndicators(
  client: TradingEconomicsClient,
  countryCode: string,
  categories?: string[]
): Promise<TradingEconomicsIndicator[]> {
  const indicators = await client.getIndicators(countryCode);
  
  if (categories && categories.length > 0) {
    return indicators.filter(indicator =>
      categories.some(category =>
        indicator.Category.toLowerCase().includes(category.toLowerCase()) ||
        indicator.CategoryGroup.toLowerCase().includes(category.toLowerCase())
      )
    );
  }
  
  return indicators;
}

export async function fetchHistoricalDataWithFallback(
  client: TradingEconomicsClient,
  country: string,
  primaryIndicator: string,
  fallbackIndicators: string[] = [],
  startDate?: string,
  endDate?: string
): Promise<{
  data: TradingEconomicsHistoricalData[];
  indicator: string;
  wasFallback: boolean;
}> {
  // Try primary indicator first
  try {
    const data = await client.getHistoricalData(country, primaryIndicator, startDate, endDate);
    if (data && data.length > 0) {
      return { data, indicator: primaryIndicator, wasFallback: false };
    }
  } catch (error) {
    console.warn(`Primary indicator ${primaryIndicator} failed:`, error);
  }

  // Try fallback indicators
  for (const fallback of fallbackIndicators) {
    try {
      const data = await client.getHistoricalData(country, fallback, startDate, endDate);
      if (data && data.length > 0) {
        console.info(`Using fallback indicator ${fallback} for ${country}`);
        return { data, indicator: fallback, wasFallback: true };
      }
    } catch (error) {
      console.warn(`Fallback indicator ${fallback} failed:`, error);
    }
  }

  throw new Error(`No data available for ${country} with any of the specified indicators`);
}