import { AppState } from 'react-native';
import {
  focusManager,
  QueryClient,
  QueryCache,
  MutationCache,
} from '@tanstack/react-query';

import { reportQueryError } from '@/lib/errorReporting';

/**
 * React Query client.
 *
 * A single shared instance so data (e.g. monuments) fetched on one screen is
 * reused on another without a second request. `staleTime` controls how long
 * cached data is considered fresh.
 */
export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // Report every failed query to Sentry (GlitchTip) once, de-duplicated by
    // the query key, so a flaky endpoint doesn't flood the dashboard.
    onError: (error, query) => {
      reportQueryError(error, {
        source: 'query',
        queryKey: query.queryKey,
      });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      reportQueryError(error, {
        source: 'mutation',
        mutationKey: mutation.options.mutationKey,
      });
    },
  }),
  defaultOptions: {
    queries: {
      // Data is considered stale after 30 seconds so places added in Supabase
      // show up soon after you switch tabs or reopen the app.
      staleTime: 30 * 1000,
      gcTime: 10 * 60 * 1000,
      // Retry transient failures (network/5xx) with a short backoff before
      // surfacing the error. Auth/validation errors are not retried.
      retry: (failureCount, error) => {
        if (isAuthOrValidationError(error)) return false;
        return failureCount < 2;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 8000),
      // On React Native "focus" means the app returned to the foreground.
      refetchOnWindowFocus: true,
    },
  },
});
// React Query does not know about app foreground/background on React Native.
// Tell it, so stale data refetches when the app is reopened.
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (state) => {
    handleFocus(state === 'active');
  });
  return () => subscription.remove();
});

/**
 * Errors that should never be retried — retrying a 401/403/422 just wastes
 * time and can trip rate limits.
 */
function isAuthOrValidationError(error: unknown): boolean {
  const status = (error as { status?: number })?.status;
  if (status === 401 || status === 403 || status === 422) return true;

  const message = String((error as Error)?.message ?? '').toLowerCase();
  return (
    message.includes('invalid login credentials') ||
    message.includes('jwt') ||
    message.includes('permission denied') ||
    message.includes('row-level security')
  );
}