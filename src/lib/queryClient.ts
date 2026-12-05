import { AppState } from 'react-native';
import { focusManager, QueryClient } from '@tanstack/react-query';

/**
 * React Query client.
 *
 * A single shared instance so data (e.g. monuments) fetched on one screen is
 * reused on another without a second request. `staleTime` controls how long
 * cached data is considered fresh.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered stale after 30 seconds so places added in Supabase
      // show up soon after you switch tabs or reopen the app.
      staleTime: 30 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 1,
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
