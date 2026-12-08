import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { ApiError } from '@/lib/api';
// Wires React Query's idea of "online" to the phone's real connection.
import '@/lib/network';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      // Retry dropped connections once; a "not found" or "not allowed" will not change.
      retry: (failures, error) =>
        failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
    // Loading waits quietly while offline, but saving does not: a save attempted
    // with no connection fails straight away with a clear message, instead of
    // sitting on a spinner until the connection returns.
    mutations: { networkMode: 'always' },
  },
});

// Re-check for friends' new expenses whenever the app comes back to the foreground.
if (process.env.EXPO_OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}
