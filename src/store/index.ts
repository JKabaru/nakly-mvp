import { create } from 'zustand';
  import { persist, createJSONStorage } from 'zustand/middleware';
  import { naklyDb, DatabaseError } from '@/lib/supabase';
  import { 
    User, 
    Country, 
    Indicator, 
    Manifest, 
    Prediction, 
    Evaluation, 
    LeaderboardEntry 
  } from '@/types';

  // Notification state
  interface NotifyState {
    message: string | null;
    type: 'success' | 'error' | 'info' | null;
    setMessage: (message: string, type: NotifyState['type']) => void;
    clearMessage: () => void;
  }

  export const useNotify = create<NotifyState>()(
    persist(
      (set) => ({
        message: null,
        type: null,
        setMessage: (message, type) => set({ message, type }),
        clearMessage: () => set({ message: null, type: null }),
      }),
      {
        name: 'notify-storage',
        storage: createJSONStorage(() => localStorage),
      }
    )
  );

  // App state
  interface AppState {
    isLoading: boolean;
    error: string | null;
    user: User | null;
    setLoading: (isLoading: boolean) => void;
    setError: (error: string | null) => void;
    setUser: (user: User | null) => void;
    fetchUser: (clerkId: string) => Promise<void>;
  }

  export const useAppStore = create<AppState>()(
    persist(
      (set) => ({
        isLoading: false,
        error: null,
        user: null,
        setLoading: (isLoading) => set({ isLoading }),
        setError: (error) => set({ error }),
        setUser: (user) => set({ user }),
        fetchUser: async (clerkId: string) => {
          set({ isLoading: true });
          try {
            const user = await naklyDb.getUserByClerkId(clerkId);
            set({ user, isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to fetch user', isLoading: false });
          }
        },
      }),
      {
        name: 'app-storage',
        storage: createJSONStorage(() => localStorage),
      }
    )
  );

  // Reference data state
  interface ReferenceDataState {
    countries: Country[];
    indicators: Indicator[];
    models: any[];
    isLoading: boolean;
    error: string | null;
    fetchCountries: () => Promise<void>;
    fetchIndicators: (category?: string) => Promise<void>;
    fetchModels: () => Promise<void>;
  }

  export const useReferenceDataStore = create<ReferenceDataState>()(
    persist(
      (set) => ({
        countries: [],
        indicators: [],
        models: [],
        isLoading: false,
        error: null,
        fetchCountries: async () => {
          set({ isLoading: true });
          try {
            const countries = await naklyDb.getCountries();
            set({ countries, isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to fetch countries', isLoading: false });
          }
        },
        fetchIndicators: async (category?: string) => {
          set({ isLoading: true });
          try {
            const indicators = await naklyDb.getIndicators(category);
            set({ indicators, isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to fetch indicators', isLoading: false });
          }
        },
        fetchModels: async () => {
          set({ isLoading: true });
          try {
            const models = await naklyDb.getModels();
            set({ models, isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to fetch models', isLoading: false });
          }
        },
      }),
      {
        name: 'reference-data-storage',
        storage: createJSONStorage(() => localStorage),
      }
    )
  );

  // API keys state
  interface ApiKeysState {
    apiKeys: any[];
    isLoading: boolean;
    error: string | null;
    fetchApiKeys: (userId: string) => Promise<void>;
    storeApiKey: (userId: string, service: string, encryptedKey: string, keyName?: string) => Promise<void>;
  }

  export const useApiKeysStore = create<ApiKeysState>()(
    persist(
      (set) => ({
        apiKeys: [],
        isLoading: false,
        error: null,
        fetchApiKeys: async (userId: string) => {
          set({ isLoading: true });
          try {
            const apiKeys = await naklyDb.getUserApiKeys(userId);
            set({ apiKeys, isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to fetch API keys', isLoading: false });
          }
        },
        storeApiKey: async (userId: string, service: string, encryptedKey: string, keyName?: string) => {
          set({ isLoading: true });
          try {
            await naklyDb.storeApiKey(userId, service, encryptedKey, keyName);
            set({ isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to store API key', isLoading: false });
          }
        },
      }),
      {
        name: 'api-keys-storage',
        storage: createJSONStorage(() => localStorage),
      }
    )
  );

  // Evaluations state
  interface EvaluationsState {
    evaluations: Evaluation[];
    isLoading: boolean;
    error: string | null;
    fetchEvaluations: (
      manifestId?: string,
      filters?: {
        category?: string;
        country?: string;
        dateRange?: { start: string; end: string };
        vintageMode?: 'first_release' | 'latest';
      }
    ) => Promise<void>;
  }

  export const useEvaluationsStore = create<EvaluationsState>()(
    persist(
      (set) => ({
        evaluations: [],
        isLoading: false,
        error: null,
        fetchEvaluations: async (manifestId, filters = {}) => {
          set({ isLoading: true });
          try {
            let evaluations: Evaluation[] = [];
            if (manifestId) {
              evaluations = await naklyDb.getManifestEvaluations(manifestId);
            } else {
              const { data, error } = await naklyDb.client
                .from('evaluations')
                .select(`
                  *,
                  predictions!inner (
                    *,
                    forecast_tasks!inner (
                      country_code,
                      category,
                      target_period
                    )
                  )
                `);
              if (error) throw new DatabaseError(`Failed to fetch evaluations: ${error.message}`, error.code);
              evaluations = data || [];
            }

            // Apply filters
            let filtered = evaluations;

            if (filters.category) {
              filtered = filtered.filter(evaluation =>
                evaluation.predictions?.forecast_tasks?.category === filters.category
              );
            }

            if (filters.country) {
              filtered = filtered.filter(evaluation =>
                evaluation.predictions?.forecast_tasks?.country_code === filters.country
              );
            }

            if (filters.dateRange) {
              filtered = filtered.filter(evaluation => {
                const evalDate = new Date(evaluation.evaluated_at);
                const startDate = new Date(filters.dateRange!.start);
                const endDate = new Date(filters.dateRange!.end);
                return evalDate >= startDate && evalDate <= endDate;
              });
            }

            if (filters.vintageMode) {
              filtered = filtered.filter(evaluation => evaluation.vintage_mode === filters.vintageMode);
            }

            // Apply sorting
            filtered.sort((a, b) => {
              return new Date(b.evaluated_at).getTime() - new Date(a.evaluated_at).getTime();
            });

            set({ evaluations: filtered, isLoading: false, error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to fetch evaluations', isLoading: false });
          }
        },
      }),
      {
        name: 'evaluations-storage',
        storage: createJSONStorage(() => localStorage),
      }
    )
  );