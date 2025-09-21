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
  sidebarCollapsed: boolean;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  setUser: (user: User | null) => void;
  fetchUser: (clerkId: string) => Promise<void>;
  toggleSidebar: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      isLoading: false,
      error: null,
      user: null,
      sidebarCollapsed: false,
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
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// Backtest state
interface BacktestState {
  isRunning: boolean;
  progress: number;
  setRunning: (running: boolean) => void;
  setProgress: (progress: number) => void;
}

export const useBacktestStore = create<BacktestState>()(
  persist(
    (set) => ({
      isRunning: false,
      progress: 0,
      setRunning: (running) => set({ isRunning: running }),
      setProgress: (progress) => set({ progress }),
    }),
    {
      name: 'backtest-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// Reference data state
interface ReferenceDataState {
  countries: Country[];
  indicators: Indicator[];
  models: any[];
  countriesLoading: boolean;
  indicatorsLoading: boolean;
  modelsLoading: boolean;
  error: string | null;
  shouldRefresh: { countries: boolean; indicators: boolean; models: boolean };
  setCountries: (countries: Country[]) => void;
  setIndicators: (indicators: Indicator[]) => void;
  setModels: (models: any[]) => void;
  setCountriesLoading: (loading: boolean) => void;
  setIndicatorsLoading: (loading: boolean) => void;
  setModelsLoading: (loading: boolean) => void;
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
      countriesLoading: false,
      indicatorsLoading: false,
      modelsLoading: false,
      error: null,
      shouldRefresh: { countries: true, indicators: true, models: true },
      // Corrected `set` calls to use the state-updater function
      setCountries: (countries) => set((state) => ({ countries, shouldRefresh: { ...state.shouldRefresh, countries: false } })),
      setIndicators: (indicators) => set((state) => ({ indicators, shouldRefresh: { ...state.shouldRefresh, indicators: false } })),
      setModels: (models) => set((state) => ({ models, shouldRefresh: { ...state.shouldRefresh, models: false } })),
      setCountriesLoading: (loading) => set({ countriesLoading: loading }),
      setIndicatorsLoading: (loading) => set({ indicatorsLoading: loading }),
      setModelsLoading: (loading) => set({ modelsLoading: loading }),
      fetchCountries: async () => {
        set({ countriesLoading: true });
        try {
          const countries = await naklyDb.getCountries();
          // Corrected `set` call
          set((state) => ({ countries, countriesLoading: false, error: null, shouldRefresh: { ...state.shouldRefresh, countries: false } }));
        } catch (error) {
          set({ error: error instanceof Error ? error.message : 'Failed to fetch countries', countriesLoading: false });
        }
      },
      fetchIndicators: async (category?: string) => {
        set({ indicatorsLoading: true });
        try {
          const indicators = await naklyDb.getIndicators(category);
          // Corrected `set` call
          set((state) => ({ indicators, indicatorsLoading: false, error: null, shouldRefresh: { ...state.shouldRefresh, indicators: false } }));
        } catch (error) {
          set({ error: error instanceof Error ? error.message : 'Failed to fetch indicators', indicatorsLoading: false });
        }
      },
      fetchModels: async () => {
        set({ modelsLoading: true });
        try {
          const models = await naklyDb.getModels();
          // Corrected `set` call
          set((state) => ({ models, modelsLoading: false, error: null, shouldRefresh: { ...state.shouldRefresh, models: false } }));
        } catch (error) {
          set({ error: error instanceof Error ? error.message : 'Failed to fetch models', modelsLoading: false });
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
  setKeys: (keys: any[]) => void;
  fetchApiKeys: (userId: string) => Promise<void>;
  storeApiKey: (userId: string, service: string, encryptedKey: string, keyName?: string) => Promise<void>;
}

export const useApiKeysStore = create<ApiKeysState>()(
  persist(
    (set) => ({
      apiKeys: [],
      isLoading: false,
      error: null,
      setKeys: (keys) => set({ apiKeys: keys }),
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
interface EvaluationWithPrediction extends Evaluation {
  prediction?: {
    forecast_task?: {
      country_code: string;
      category: string;
      target_period: string;
    };
  };
}

interface EvaluationsState {
  evaluations: EvaluationWithPrediction[];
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
          let evaluations: EvaluationWithPrediction[] = [];
          if (manifestId) {
            evaluations = await naklyDb.getManifestEvaluations(manifestId);
          } else {
            evaluations = await naklyDb.getEvaluations();
          }

          // Apply filters
          let filtered = evaluations;

          if (filters.category) {
            filtered = filtered.filter(evaluation =>
              evaluation.prediction?.forecast_task?.category === filters.category
            );
          }

          if (filters.country) {
            filtered = filtered.filter(evaluation =>
              evaluation.prediction?.forecast_task?.country_code === filters.country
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
