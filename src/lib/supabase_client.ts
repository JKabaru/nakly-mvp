// Supabase client configuration for Nakly MVP
// Server-side and client-side database access with RLS

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { 
  User, 
  Country, 
  Indicator, 
  Manifest, 
  Prediction, 
  Evaluation, 
  LeaderboardEntry 
} from '@/types';

// Environment variables validation
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

// Client-side Supabase client
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

// Server-side client for API routes (with service role)
export const supabaseAdmin = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

// Server-side client for SSR with cookies
export function createServerSupabaseClient() {
  const cookieStore = cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: any) {
        cookieStore.set({ name, value, ...options });
      },
      remove(name: string, options: any) {
        cookieStore.set({ name, value: '', ...options });
      },
    },
  });
}

// Middleware helper for auth
export function createMiddlewareSupabaseClient(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const client = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: any) {
        response.cookies.set({
          name,
          value,
          ...options,
        });
      },
      remove(name: string, options: any) {
        response.cookies.set({
          name,
          value: '',
          ...options,
        });
      },
    },
  });

  return { client, response };
}

// Database service classes
export class NaklyDatabase {
  constructor(private client: SupabaseClient) {}

  // User management
  async createUser(clerkId: string, email: string, userData: Partial<User>): Promise<User> {
    const { data, error } = await this.client
      .from('users')
      .insert({
        clerk_id: clerkId,
        email,
        ...userData,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to create user: ${error.message}`);
    return data;
  }

  async getUserByClerkId(clerkId: string): Promise<User | null> {
    const { data, error } = await this.client
      .from('users')
      .select()
      .eq('clerk_id', clerkId)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw new Error(`Failed to fetch user: ${error.message}`);
    }
    
    return data;
  }

  async updateUser(clerkId: string, updates: Partial<User>): Promise<User> {
    const { data, error } = await this.client
      .from('users')
      .update(updates)
      .eq('clerk_id', clerkId)
      .select()
      .single();

    if (error) throw new Error(`Failed to update user: ${error.message}`);
    return data;
  }

  // API Keys management
  async storeApiKey(userId: string, service: string, encryptedKey: string, keyName?: string): Promise<void> {
    const { error } = await this.client
      .from('api_keys')
      .upsert({
        user_id: userId,
        service,
        encrypted_key: encryptedKey,
        key_name: keyName,
      });

    if (error) throw new Error(`Failed to store API key: ${error.message}`);
  }

  async getUserApiKeys(userId: string): Promise<any[]> {
    const { data, error } = await this.client
      .from('api_keys')
      .select('id, service, key_name, is_valid, last_used_at, created_at')
      .eq('user_id', userId)
      .eq('is_valid', true);

    if (error) throw new Error(`Failed to fetch API keys: ${error.message}`);
    return data || [];
  }

  async getDecryptedApiKey(userId: string, service: string): Promise<string | null> {
    const { data, error } = await this.client
      .from('api_keys')
      .select('encrypted_key')
      .eq('user_id', userId)
      .eq('service', service)
      .eq('is_valid', true)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw new Error(`Failed to fetch API key: ${error.message}`);
    }

    // In production, decrypt the key here
    return data?.encrypted_key || null;
  }

  // Reference data
  async getCountries(): Promise<Country[]> {
    const { data, error } = await this.client
      .from('countries')
      .select()
      .eq('is_supported', true)
      .order('name');

    if (error) throw new Error(`Failed to fetch countries: ${error.message}`);
    return data || [];
  }

  async getIndicators(category?: string): Promise<Indicator[]> {
    let query = this.client
      .from('indicators')
      .select()
      .eq('is_active', true)
      .order('category, primary_rank');

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Failed to fetch indicators: ${error.message}`);
    return data || [];
  }

  async getModels(): Promise<any[]> {
    const { data, error } = await this.client
      .from('models')
      .select()
      .eq('is_active', true)
      .order('model_type, name');

    if (error) throw new Error(`Failed to fetch models: ${error.message}`);
    return data || [];
  }

  // Manifest management
  async createManifest(userId: string, manifestData: Partial<Manifest>): Promise<Manifest> {
    const { data, error } = await this.client
      .from('manifests')
      .insert({
        created_by: userId,
        ...manifestData,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to create manifest: ${error.message}`);
    return data;
  }

  async getManifest(manifestId: string): Promise<Manifest | null> {
    const { data, error } = await this.client
      .from('manifests')
      .select()
      .eq('id', manifestId)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw new Error(`Failed to fetch manifest: ${error.message}`);
    }
    
    return data;
  }

  async getUserManifests(userId: string, limit: number = 50): Promise<Manifest[]> {
    const { data, error } = await this.client
      .from('manifests')
      .select()
      .eq('created_by', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Failed to fetch user manifests: ${error.message}`);
    return data || [];
  }

  async updateManifestStatus(
    manifestId: string, 
    status: Manifest['status'], 
    timestamps?: { started_at?: string; completed_at?: string }
  ): Promise<void> {
    const updates: any = { status };
    if (timestamps?.started_at) updates.started_at = timestamps.started_at;
    if (timestamps?.completed_at) updates.completed_at = timestamps.completed_at;

    const { error } = await this.client
      .from('manifests')
      .update(updates)
      .eq('id', manifestId);

    if (error) throw new Error(`Failed to update manifest status: ${error.message}`);
  }

  // Predictions and evaluations
  async storePrediction(predictionData: Partial<Prediction>): Promise<Prediction> {
    const { data, error } = await this.client
      .from('predictions')
      .insert(predictionData)
      .select()
      .single();

    if (error) throw new Error(`Failed to store prediction: ${error.message}`);
    return data;
  }

  async storeEvaluation(evaluationData: Partial<Evaluation>): Promise<Evaluation> {
    const { data, error } = await this.client
      .from('evaluations')
      .insert(evaluationData)
      .select()
      .single();

    if (error) throw new Error(`Failed to store evaluation: ${error.message}`);
    return data;
  }

  async getManifestEvaluations(manifestId: string): Promise<any[]> {
    const { data, error } = await this.client
      .from('evaluations')
      .select(`
        *,
        predictions!inner (
          *,
          models (name, vendor),
          forecast_tasks!inner (
            country_code,
            category,
            target_period,
            manifests!inner (id)
          )
        )
      `)
      .eq('predictions.forecast_tasks.manifests.id', manifestId)
      .order('score_composite', { ascending: false });

    if (error) throw new Error(`Failed to fetch manifest evaluations: ${error.message}`);
    return data || [];
  }

  // Leaderboard queries
  async getGlobalLeaderboard(
    vintageMode: 'first_release' | 'latest' = 'first_release',
    limit: number = 20
  ): Promise<LeaderboardEntry[]> {
    const { data, error } = await this.client
      .from('v_leaderboard')
      .select()
      .order('avg_composite_score', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Failed to fetch leaderboard: ${error.message}`);
    return data || [];
  }

  async getCategoryLeaderboard(
    category: string,
    vintageMode: 'first_release' | 'latest' = 'first_release'
  ): Promise<any[]> {
    // Custom query for category-specific leaderboard
    const { data, error } = await this.client.rpc('get_category_leaderboard', {
      p_category: category,
      p_vintage_mode: vintageMode,
    });

    if (error) throw new Error(`Failed to fetch category leaderboard: ${error.message}`);
    return data || [];
  }

  async getCountryLeaderboard(
    countryCode: string,
    vintageMode: 'first_release' | 'latest' = 'first_release'
  ): Promise<any[]> {
    const { data, error } = await this.client.rpc('get_country_leaderboard', {
      p_country_code: countryCode,
      p_vintage_mode: vintageMode,
    });

    if (error) throw new Error(`Failed to fetch country leaderboard: ${error.message}`);
    return data || [];
  }

  // Analytics and reporting
  async getPerformanceMetrics(
    modelId?: string,
    countryCode?: string,
    category?: string,
    dateRange?: { start: string; end: string }
  ): Promise<any[]> {
    let query = this.client
      .from('evaluations')
      .select(`
        *,
        predictions!inner (
          model_id,
          models (name, vendor),
          forecast_tasks!inner (
            country_code,
            category,
            target_period
          )
        )
      `);

    if (modelId) {
      query = query.eq('predictions.model_id', modelId);
    }

    if (countryCode) {
      query = query.eq('predictions.forecast_tasks.country_code', countryCode);
    }

    if (category) {
      query = query.eq('predictions.forecast_tasks.category', category);
    }

    if (dateRange) {
      query = query
        .gte('predictions.forecast_tasks.target_period', dateRange.start)
        .lte('predictions.forecast_tasks.target_period', dateRange.end);
    }

    const { data, error } = await query.order('evaluated_at', { ascending: false });

    if (error) throw new Error(`Failed to fetch performance metrics: ${error.message}`);
    return data || [];
  }

  // Historical data storage
  async storeHistoricalData(seriesData: any[]): Promise<void> {
    const { error } = await this.client
      .from('series_raw')
      .insert(seriesData);

    if (error) throw new Error(`Failed to store historical data: ${error.message}`);
  }

  async getHistoricalData(
    countryCode: string,
    indicatorId: string,
    startDate?: string,
    endDate?: string
  ): Promise<any[]> {
    let query = this.client
      .from('series_raw')
      .select()
      .eq('country_code', countryCode)
      .eq('indicator_id', indicatorId)
      .order('date', { ascending: true });

    if (startDate) {
      query = query.gte('date', startDate);
    }

    if (endDate) {
      query = query.lte('date', endDate);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Failed to fetch historical data: ${error.message}`);
    return data || [];
  }

  // Audit logging
  async logAudit(
    entityType: string,
    entityId: string,
    action: string,
    actorId?: string,
    details?: Record<string, any>,
    metadata?: { ip?: string; userAgent?: string }
  ): Promise<void> {
    const { error } = await this.client
      .from('audits')
      .insert({
        entity_type: entityType,
        entity_id: entityId,
        action,
        actor_id: actorId,
        details,
        ip_address: metadata?.ip,
        user_agent: metadata?.userAgent,
      });

    if (error) {
      // Don't throw on audit failures, just log
      console.error('Failed to log audit:', error.message);
    }
  }

  // Utility methods
  async healthCheck(): Promise<{ status: 'ok' | 'error'; message?: string }> {
    try {
      const { data, error } = await this.client
        .from('users')
        .select('count')
        .limit(1);

      if (error) throw error;

      return { status: 'ok' };
    } catch (error) {
      return { 
        status: 'error', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }
}

// Singleton instances
export const db = new NaklyDatabase(supabase);
export const dbAdmin = supabaseAdmin ? new NaklyDatabase(supabaseAdmin) : null;

// Helper functions
export async function requireAuth(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    throw new Error('Authentication required');
  }
  
  return user.id;
}

export async function requireUser(): Promise<User> {
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    throw new Error('Authentication required');
  }
  
  const naklyUser = await db.getUserByClerkId(user.id);
  if (!naklyUser) {
    throw new Error('User profile not found');
  }
  
  return naklyUser;
}

export async function requireRole(requiredRole: User['role']): Promise<User> {
  const user = await requireUser();
  
  const roleHierarchy: Record<User['role'], number> = {
    viewer: 1,
    evaluator: 2,
    curator: 3,
    admin: 4,
  };
  
  if (roleHierarchy[user.role] < roleHierarchy[requiredRole]) {
    throw new Error(`Insufficient permissions. Required: ${requiredRole}`);
  }
  
  return user;
}

// Error handling utilities
export class DatabaseError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

export function handleSupabaseError(error: any): never {
  if (error.code === 'PGRST116') {
    throw new DatabaseError('Resource not found', 'NOT_FOUND');
  }
  
  if (error.code === '23505') {
    throw new DatabaseError('Resource already exists', 'DUPLICATE');
  }
  
  if (error.code === '42501') {
    throw new DatabaseError('Insufficient permissions', 'FORBIDDEN');
  }
  
  throw new DatabaseError(error.message || 'Database operation failed', error.code, error);
}