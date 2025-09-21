'use client';

  // Application provider for Nakly MVP
  // Handles user synchronization, initial data loading, and global error boundaries

  import { useEffect } from 'react';
  import { useUser } from '@clerk/nextjs';
  import { useAppStore, useReferenceDataStore, useApiKeysStore, useNotify } from '@/store';
  import { naklyDb } from '@/lib/supabase';
  import { ErrorBoundary } from '@/components/ui/error-boundary';
  import { LoadingScreen } from '@/components/ui/loading-screen';

  interface AppProviderProps {
    children: React.ReactNode;
  }

  export function AppProvider({ children }: AppProviderProps) {
    return (
      <ErrorBoundary>
        <AppInitializer>
          {children}
        </AppInitializer>
      </ErrorBoundary>
    );
  }

  function AppInitializer({ children }: { children: React.ReactNode }) {
    const { user: clerkUser, isLoaded: clerkLoaded } = useUser();
    const { user, setUser, isLoading, setLoading, setError } = useAppStore();
    const {
      setCountries,
      setIndicators,
      setModels,
      setCountriesLoading,
      setIndicatorsLoading,
      setModelsLoading,
      shouldRefresh,
    } = useReferenceDataStore();
    const { setKeys } = useApiKeysStore();
    const { setMessage } = useNotify();

    // Initialize user and sync with database
    useEffect(() => {
      async function initializeUser() {
        if (!clerkLoaded) return;

        setLoading(true);
        
        try {
          if (clerkUser) {
            // Check if user exists in our database
            let naklyUser = await naklyDb.getUserByClerkId(clerkUser.id);
            
            if (!naklyUser) {
              // Create user in our database
              naklyUser = await naklyDb.createUser(clerkUser.id, clerkUser.emailAddresses[0]?.emailAddress || '', {
                first_name: clerkUser.firstName || undefined,
                last_name: clerkUser.lastName || undefined,
                role: 'viewer', // Default role
              });
              
              setMessage('Welcome to Nakly! Your account has been created successfully.', 'success');
            }
            
            setUser(naklyUser);
            
            // Load user's API keys
            const apiKeys = await naklyDb.getUserApiKeys(naklyUser.id);
            setKeys(apiKeys);
            
          } else {
            setUser(null);
            setKeys([]);
          }
        } catch (error) {
          console.error('Failed to initialize user:', error);
          setError(error instanceof Error ? error.message : 'Failed to initialize user');
          setMessage('Failed to load your profile. Please try refreshing.', 'error');
        } finally {
          setLoading(false);
        }
      }

      initializeUser();
    }, [clerkUser, clerkLoaded, setUser, setLoading, setError, setKeys, setMessage]);

    // Load reference data (countries, indicators, models)
    useEffect(() => {
      async function loadReferenceData() {
        try {
          // Load countries
          if (shouldRefresh.countries) {
            setCountriesLoading(true);
            const countries = await naklyDb.getCountries();
            setCountries(countries);
            setCountriesLoading(false);
          }

          // Load indicators
          if (shouldRefresh.indicators) {
            setIndicatorsLoading(true);
            const indicators = await naklyDb.getIndicators();
            setIndicators(indicators);
            setIndicatorsLoading(false);
          }

          // Load models
          if (shouldRefresh.models) {
            setModelsLoading(true);
            const models = await naklyDb.getModels();
            setModels(models);
            setModelsLoading(false);
          }
        } catch (error) {
          console.error('Failed to load reference data:', error);
          setError('Failed to load reference data. Some features may not work properly.');
        }
      }

      if (clerkLoaded) {
        loadReferenceData();
      }
    }, [
      clerkLoaded,
      shouldRefresh,
      setCountries,
      setIndicators,
      setModels,
      setCountriesLoading,
      setIndicatorsLoading,
      setModelsLoading,
      setError,
    ]);

    // Show loading screen while initializing
    if (!clerkLoaded || isLoading) {
      return <LoadingScreen />;
    }

    return <>{children}</>;
  }