import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

import { monumentKeys } from '@/data/monumentsApi';
import { queryClient } from '@/lib/queryClient';

/**
 * Refetches monument data every time a tab comes back into focus.
 *
 * Tab screens stay mounted when you switch tabs, so React Query alone never
 * re-fetches them. The first focus is skipped because the screen's own query
 * already loads data on mount.
 */
export function useRefreshOnFocus() {
  const isFirstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      // Prefix match: refreshes the list AND any cached detail screens.
      void queryClient.invalidateQueries({ queryKey: monumentKeys.all });
    }, []),
  );
}
