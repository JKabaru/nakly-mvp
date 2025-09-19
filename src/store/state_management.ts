// Nakly MVP State Management with Zustand
// Gothic theme-aware, production-ready state management

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { 
  User, 
  Country, 
  Indicator, 
  Model, 
  Manifest, 
  BacktestConfig, 
  Evaluation,
  LeaderboardEntry,
  BacktestProgressEvent 
} from '@/types';

// App-wide state
interface AppState {
  // User and authentication
  user: User | null;
  isAuthenticated: boolean;
  
  // UI state
  isLoading: boolean;
  error: string | null;
  theme: 'gothic' | 'light' | 'dark';
  sidebarCollapsed: boolean;
  
  // Actions
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setTheme: (theme: 'gothic' | 'light' | 'dark') => void;
  toggleSidebar: () => void;
  clearError: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Initial state
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      theme: 'gothic',
      sidebarCollapsed: false,
      
      // Actions
      setUser: (user) => set({ 
        user, 
        isAuthenticated: !!user 
      }),
      
      setLoading: (isLoading) => set({ isLoading }),
      
      setError: (error) => set({ error }),
      
      setTheme: (theme) => set({ theme }),
      
      toggleSidebar: () => set((state) => ({ 
        sidebarCollapsed: !state.sidebarCollapsed 
      })),
      
      clearError: () => set({ error: null }),
    }),
    {
      name: 'nakly-app-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        theme: state.theme, 
        sidebarCollapsed: state.sidebarCollapsed 
      }),
    }
  )
);

// Reference data state (countries, indicators, models)
interface ReferenceDataState {
  countries: Country[];
  indicators: Indicator[];
  models: Model[];
  
  // Loading states
  countriesLoading: boolean;
  indicatorsLoading: boolean;
  modelsLoading: boolean;
  
  // Last updated timestamps
  countriesLastUpdated?: number;
  indicatorsLastUpdated?: number;
  modelsLastUpdated?: number;
  
  // Actions
  setCountries: (countries: Country[]) => void;
  setIndicators: (indicators: Indicator[]) => void;
  setModels: (models: Model[]) => void;
  setCountriesLoading: (loading: boolean) => void;
  setIndicatorsLoading: (loading: boolean) => void;
  setModelsLoading: (loading: boolean) => void;
  
  // Computed getters
  getCountriesByRegion: () => Record<string, Country[]>;
  getIndicatorsByCategory: () => Record<string, Indicator[]>;
  getModelsByType: () => Record<string, Model[]>;
  
  // Cache management
  shouldRefreshCountries: () => boolean;
  shouldRefreshIndicators: () => boolean;
  shouldRefreshModels: () => boolean;
}

export const useReferenceDataStore = create<ReferenceDataState>()(
  persist(
    (set, get) => ({
      // Initial state
      countries: [],
      indicators: [],
      models: [],
      countriesLoading: false,
      indicatorsLoading: false,
      modelsLoading: false,
      
      // Actions
      setCountries: (countries) => set({ 
        countries, 
        countriesLastUpdated: Date.now() 
      }),
      
      setIndicators: (indicators) => set({ 
        indicators, 
        indicatorsLastUpdated: Date.now() 
      }),
      
      setModels: (models) => set({ 
        models, 
        modelsLastUpdated: Date.now() 
      }),
      
      setCountriesLoading: (countriesLoading) => set({ countriesLoading }),
      setIndicatorsLoading: (indicatorsLoading) => set({ indicatorsLoading }),
      setModelsLoading: (modelsLoading) => set({ modelsLoading }),
      
      // Computed getters
      getCountriesByRegion: () => {
        const { countries } = get();
        return countries.reduce((acc, country) => {
          const region = country.region || 'Other';
          if (!acc[region]) acc[region] = [];
          acc[region].push(country);
          return acc;
        }, {} as Record<string, Country[]>);
      },
      
      getIndicatorsByCategory: () => {
        const { indicators } = get();
        return indicators.reduce((acc, indicator) => {
          if (!acc[indicator.category]) acc[indicator.category] = [];
          acc[indicator.category].push(indicator);
          return acc;
        }, {} as Record<string, Indicator[]>);
      },
      
      getModelsByType: () => {
        const { models } = get();
        return models.reduce((acc, model) => {
          if (!acc[model.model_type]) acc[model.model_type] = [];
          acc[model.model_type].push(model);
          return acc;
        }, {} as Record<string, Model[]>);
      },
      
      // Cache management (24 hour TTL)
      shouldRefreshCountries: () => {
        const { countriesLastUpdated } = get();
        if (!countriesLastUpdated) return true;
        return Date.now() - countriesLastUpdated > 24 * 60 * 60 * 1000;
      },
      
      shouldRefreshIndicators: () => {
        const { indicatorsLastUpdated } = get();
        if (!indicatorsLastUpdated) return true;
        return Date.now() - indicatorsLastUpdated > 24 * 60 * 60 * 1000;
      },
      
      shouldRefreshModels: () => {
        const { modelsLastUpdated } = get();
        if (!modelsLastUpdated) return true;
        return Date.now() - modelsLastUpdated > 24 * 60 * 60 * 1000;
      },
    }),
    {
      name: 'nakly-reference-data',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    }
  )
);

// Backtest configuration and execution state
interface BacktestState {
  // Configuration wizard state
  currentStep: number;
  totalSteps: number;
  configData: Partial<BacktestConfig>;
  isConfigValid: boolean;
  
  // Execution state
  activeManifest: Manifest | null;
  isRunning: boolean;
  progress: BacktestProgressEvent | null;
  
  // Recent manifests
  recentManifests: Manifest[];
  
  // API key status
  apiKeysValid: Record<string, boolean>;
  
  // Actions
  setCurrentStep: (step: number) => void;
  updateConfigData: (data: Partial<BacktestConfig>) => void;
  setConfigValid: (valid: boolean) => void;
  
  startBacktest: (manifest: Manifest) => void;
  updateProgress: (progress: BacktestProgressEvent) => void;
  completeBacktest: () => void;
  cancelBacktest: () => void;
  
  addRecentManifest: (manifest: Manifest) => void;
  setApiKeyStatus: (service: string, valid: boolean) => void;
  
  // Computed
  getEstimatedCost: () => number;
  getEstimatedDuration: () => number;
  canRunBacktest: () => boolean;
  
  // Reset
  resetConfiguration: () => void;
}

export const useBacktestStore = create<BacktestState>((set, get) => ({
  // Initial state
  currentStep: 1,
  totalSteps: 5,
  configData: {
    countries: [],
    categories: [],
    models: [],
    timeframe: { start: '', end: '' },
    duration: 1,
    simulation_mode: 'blind',
    vintage_mode: 'first_release',
    include_peers: false,
  },
  isConfigValid: false,
  
  activeManifest: null,
  isRunning: false,
  progress: null,
  
  recentManifests: [],
  apiKeysValid: {},
  
  // Actions
  setCurrentStep: (currentStep) => set({ currentStep }),
  
  updateConfigData: (data) => set((state) => ({
    configData: { ...state.configData, ...data }
  })),
  
  setConfigValid: (isConfigValid) => set({ isConfigValid }),
  
  startBacktest: (activeManifest) => set({ 
    activeManifest, 
    isRunning: true, 
    progress: null 
  }),
  
  updateProgress: (progress) => set({ progress }),
  
  completeBacktest: () => set({ 
    isRunning: false, 
    progress: null,
    activeManifest: null 
  }),
  
  cancelBacktest: () => set({ 
    isRunning: false, 
    progress: null,
    activeManifest: null 
  }),
  
  addRecentManifest: (manifest) => set((state) => ({
    recentManifests: [manifest, ...state.recentManifests.slice(0, 9)] // Keep last 10
  })),
  
  setApiKeyStatus: (service, valid) => set((state) => ({
    apiKeysValid: { ...state.apiKeysValid, [service]: valid }
  })),
  
  // Computed getters
  getEstimatedCost: () => {
    const { configData } = get();
    if (!configData.countries || !configData.models) return 0;
    
    const totalTasks = configData.countries.length * 
                      (configData.categories?.length || 1);
    const avgCostPerTask = 0.01; // Rough estimate
    
    return totalTasks * configData.models.length * avgCostPerTask;
  },
  
  getEstimatedDuration: () => {
    const { configData } = get();
    if (!configData.countries || !configData.models) return 0;
    
    const totalTasks = configData.countries.length * 
                      (configData.categories?.length || 1);
    const avgTimePerTask = 30; // 30 seconds
    
    return Math.ceil(totalTasks * configData.models.length * avgTimePerTask / 60);
  },
  
  canRunBacktest: () => {
    const { configData, apiKeysValid, isRunning } = get();
    
    if (isRunning) return false;
    
    const hasValidConfig = !!(
      configData.name &&
      configData.countries?.length &&
      configData.categories?.length &&
      configData.models?.length &&
      configData.timeframe?.start &&
      configData.timeframe?.end
    );
    
    const hasRequiredApiKeys = configData.models?.some(model => {
      if (model === 'arima' || model === 'baseline') return true;
      const service = model.split('-')[0].toLowerCase();
      return apiKeysValid[service] === true;
    });
    
    return hasValidConfig && !!hasRequiredApiKeys;
  },
  
  resetConfiguration: () => set({
    currentStep: 1,
    configData: {
      countries: [],
      categories: [],
      models: [],
      timeframe: { start: '', end: '' },
      duration: 1,
      simulation_mode: 'blind',
      vintage_mode: 'first_release',
      include_peers: false,
    },
    isConfigValid: false,
  }),
}));

// Results and analytics state
interface ResultsState {
  selectedManifest: Manifest | null;
  evaluations: Evaluation[];
  leaderboard: LeaderboardEntry[];
  
  // Filtering and sorting
  filters: {
    modelType?: 'llm' | 'baseline';
    category?: string;
    country?: string;
    dateRange?: { start: string; end: string };
    vintageMode: 'first_release' | 'latest';
  };
  
  sortBy: 'composite_score' | 'directional_acc' | 'coherence_score';
  sortOrder: 'asc' | 'desc';
  
  // Loading states
  evaluationsLoading: boolean;
  leaderboardLoading: boolean;
  
  // Actions
  setSelectedManifest: (manifest: Manifest | null) => void;
  setEvaluations: (evaluations: Evaluation[]) => void;
  setLeaderboard: (leaderboard: LeaderboardEntry[]) => void;
  
  updateFilters: (filters: Partial<ResultsState['filters']>) => void;
  setSorting: (sortBy: ResultsState['sortBy'], order: ResultsState['sortOrder']) => void;
  
  setEvaluationsLoading: (loading: boolean) => void;
  setLeaderboardLoading: (loading: boolean) => void;
  
  // Computed
  getFilteredEvaluations: () => Evaluation[];
  getTopPerformers: (limit?: number) => LeaderboardEntry[];
  getModelPerformanceComparison: () => Record<string, any>;
}

export const useResultsStore = create<ResultsState>((set, get) => ({
  // Initial state
  selectedManifest: null,
  evaluations: [],
  leaderboard: [],
  
  filters: {
    vintageMode: 'first_release',
  },
  
  sortBy: 'composite_score',
  sortOrder: 'desc',
  
  // Actions
  setSelectedManifest: (selectedManifest) => set({ selectedManifest }),
  
  setEvaluations: (evaluations) => set({ evaluations }),
  
  setLeaderboard: (leaderboard) => set({ leaderboard }),
  
  updateFilters: (newFilters) => set((state) => ({
    filters: { ...state.filters, ...newFilters }
  })),
  
  setSorting: (sortBy, sortOrder) => set({ sortBy, sortOrder }),
  
  setEvaluationsLoading: (evaluationsLoading) => set({ evaluationsLoading }),
  
  setLeaderboardLoading: (leaderboardLoading) => set({ leaderboardLoading }),
  
  // Computed getters
  getFilteredEvaluations: () => {
    const { evaluations, filters, sortBy, sortOrder } = get();
    
    let filtered = [...evaluations];
    
    // Apply filters
    if (filters.category) {
      filtered = filtered.filter(eval => 
        // Need to join with predictions/tasks to get category
        true // Placeholder - implement based on actual data structure
      );
    }
    
    if (filters.country) {
      filtered = filtered.filter(eval => 
        // Need to join with predictions/tasks to get country
        true // Placeholder
      );
    }
    
    if (filters.dateRange) {
      filtered = filtered.filter(eval => {
        const evalDate = new Date(eval.evaluated_at);
        const startDate = new Date(filters.dateRange!.start);
        const endDate = new Date(filters.dateRange!.end);
        return evalDate >= startDate && evalDate <= endDate;
      });
    }
    
    filtered = filtered.filter(eval => eval.vintage_mode === filters.vintageMode);
    
    // Apply sorting
    filtered.sort((a, b) => {
      let aVal, bVal;
      
      switch (sortBy) {
        case 'composite_score':
          aVal = a.score_composite;
          bVal = b.score_composite;
          break;
        case 'directional_acc':
          aVal = a.directional_acc || 0;
          bVal = b.directional_acc || 0;
          break;
        case 'coherence_score':
          aVal = a.coherence_score || 0;
          bVal = b.coherence_score || 0;
          break;
        default:
          aVal = a.score_composite;
          bVal = b.score_composite;
      }
      
      return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
    });
    
    return filtered;
  },
  
  getTopPerformers: (limit = 5) => {
    const { leaderboard } = get();
    return leaderboard
      .sort((a, b) => b.avg_composite_score - a.avg_composite_score)
      .slice(0, limit);
  },
  
  getModelPerformanceComparison: () => {
    const { leaderboard } = get();
    
    return leaderboard.reduce((acc, entry) => {
      acc[entry.model_name] = {
        composite: entry.avg_composite_score,
        directional: entry.avg_directional_acc_pct,
        coherence: entry.avg_coherence_score,
        predictions: entry.total_predictions,
        vendor: entry.vendor,
      };
      return acc;
    }, {} as Record<string, any>);
  },
}));

// API Keys management state
interface ApiKeysState {
  keys: Array<{
    id: string;
    service: string;
    key_name?: string;
    is_valid: boolean;
    last_used_at?: string;
    created_at: string;
  }>;
  
  isLoading: boolean;
  
  // Actions
  setKeys: (keys: ApiKeysState['keys']) => void;
  addKey: (key: ApiKeysState['keys'][0]) => void;
  updateKey: (id: string, updates: Partial<ApiKeysState['keys'][0]>) => void;
  removeKey: (id: string) => void;
  setLoading: (loading: boolean) => void;
  
  // Computed
  getKeysByService: () => Record<string, ApiKeysState['keys'][0][]>;
  hasValidKey: (service: string) => boolean;
  getValidationStatus: () => Record<string, boolean>;
}

export const useApiKeysStore = create<ApiKeysState>((set, get) => ({
  keys: [],
  isLoading: false,
  
  setKeys: (keys) => set({ keys }),
  
  addKey: (key) => set((state) => ({
    keys: [...state.keys, key]
  })),
  
  updateKey: (id, updates) => set((state) => ({
    keys: state.keys.map(key => 
      key.id === id ? { ...key, ...updates } : key
    )
  })),
  
  removeKey: (id) => set((state) => ({
    keys: state.keys.filter(key => key.id !== id)
  })),
  
  setLoading: (isLoading) => set({ isLoading }),
  
  getKeysByService: () => {
    const { keys } = get();
    return keys.reduce((acc, key) => {
      if (!acc[key.service]) acc[key.service] = [];
      acc[key.service].push(key);
      return acc;
    }, {} as Record<string, ApiKeysState['keys'][0][]>);
  },
  
  hasValidKey: (service) => {
    const { keys } = get();
    return keys.some(key => key.service === service && key.is_valid);
  },
  
  getValidationStatus: () => {
    const { keys } = get();
    const services = ['trading_economics', 'openai', 'anthropic', 'google'];
    
    return services.reduce((acc, service) => {
      acc[service] = keys.some(key => key.service === service && key.is_valid);
      return acc;
    }, {} as Record<string, boolean>);
  },
}));

// Toast/notification state
interface NotificationState {
  notifications: Array<{
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
    duration?: number;
    timestamp: number;
  }>;
  
  addNotification: (notification: Omit<NotificationState['notifications'][0], 'id' | 'timestamp'>) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  
  addNotification: (notification) => {
    const id = Math.random().toString(36).substr(2, 9);
    const timestamp = Date.now();
    
    set((state) => ({
      notifications: [
        ...state.notifications,
        { ...notification, id, timestamp }
      ]
    }));
    
    // Auto-remove after duration (default 5 seconds)
    const duration = notification.duration || 5000;
    setTimeout(() => {
      set((state) => ({
        notifications: state.notifications.filter(n => n.id !== id)
      }));
    }, duration);
  },
  
  removeNotification: (id) => set((state) => ({
    notifications: state.notifications.filter(n => n.id !== id)
  })),
  
  clearNotifications: () => set({ notifications: [] }),
}));

// Custom hooks for common patterns
export function useNotify() {
  const addNotification = useNotificationStore(state => state.addNotification);
  
  return {
    success: (title: string, message: string) => 
      addNotification({ type: 'success', title, message }),
    
    error: (title: string, message: string) => 
      addNotification({ type: 'error', title, message }),
    
    warning: (title: string, message: string) => 
      addNotification({ type: 'warning', title, message }),
    
    info: (title: string, message: string) => 
      addNotification({ type: 'info', title, message }),
  };
}

// Helper hooks for common state combinations
export function useBacktestConfiguration() {
  const {
    currentStep,
    totalSteps,
    configData,
    isConfigValid,
    setCurrentStep,
    updateConfigData,
    setConfigValid,
    resetConfiguration,
    getEstimatedCost,
    getEstimatedDuration,
    canRunBacktest,
  } = useBacktestStore();
  
  return {
    currentStep,
    totalSteps,
    configData,
    isConfigValid,
    setCurrentStep,
    updateConfigData,
    setConfigValid,
    resetConfiguration,
    estimatedCost: getEstimatedCost(),
    estimatedDuration: getEstimatedDuration(),
    canRunBacktest: canRunBacktest(),
  };
}

export function useBacktestExecution() {
  const {
    activeManifest,
    isRunning,
    progress,
    startBacktest,
    updateProgress,
    completeBacktest,
    cancelBacktest,
  } = useBacktestStore();
  
  return {
    activeManifest,
    isRunning,
    progress,
    startBacktest,
    updateProgress,
    completeBacktest,
    cancelBacktest,
  };
}

export function useReferenceData() {
  const {
    countries,
    indicators,
    models,
    countriesLoading,
    indicatorsLoading,
    modelsLoading,
    setCountries,
    setIndicators,
    setModels,
    setCountriesLoading,
    setIndicatorsLoading,
    setModelsLoading,
    getCountriesByRegion,
    getIndicatorsByCategory,
    getModelsByType,
    shouldRefreshCountries,
    shouldRefreshIndicators,
    shouldRefreshModels,
  } = useReferenceDataStore();
  
  return {
    countries,
    indicators,
    models,
    loading: {
      countries: countriesLoading,
      indicators: indicatorsLoading,
      models: modelsLoading,
    },
    setters: {
      countries: setCountries,
      indicators: setIndicators,
      models: setModels,
    },
    loadingSetters: {
      countries: setCountriesLoading,
      indicators: setIndicatorsLoading,
      models: setModelsLoading,
    },
    computed: {
      countriesByRegion: getCountriesByRegion(),
      indicatorsByCategory: getIndicatorsByCategory(),
      modelsByType: getModelsByType(),
    },
    shouldRefresh: {
      countries: shouldRefreshCountries(),
      indicators: shouldRefreshIndicators(),
      models: shouldRefreshModels(),
    },
  };
}

// State persistence utilities
export function clearAllStores() {
  localStorage.removeItem('nakly-app-store');
  localStorage.removeItem('nakly-reference-data');
  
  // Reset all stores to initial state
  useAppStore.getState().setUser(null);
  useAppStore.getState().setError(null);
  useReferenceDataStore.setState({
    countries: [],
    indicators: [],
    models: [],
    countriesLastUpdated: undefined,
    indicatorsLastUpdated: undefined,
    modelsLastUpdated: undefined,
  });
  useBacktestStore.getState().resetConfiguration();
  useResultsStore.setState({
    selectedManifest: null,
    evaluations: [],
    leaderboard: [],
  });
  useApiKeysStore.setState({ keys: [] });
  useNotificationStore.getState().clearNotifications();
}

// Development helpers
export function getStoreSnapshot() {
  return {
    app: useAppStore.getState(),
    referenceData: useReferenceDataStore.getState(),
    backtest: useBacktestStore.getState(),
    results: useResultsStore.getState(),
    apiKeys: useApiKeysStore.getState(),
    notifications: useNotificationStore.getState(),
  };
}

if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  // Make stores available in dev console
  (window as any).naklyStores = {
    app: useAppStore,
    referenceData: useReferenceDataStore,
    backtest: useBacktestStore,
    results: useResultsStore,
    apiKeys: useApiKeysStore,
    notifications: useNotificationStore,
    getSnapshot: getStoreSnapshot,
    clearAll: clearAllStores,
  };
}