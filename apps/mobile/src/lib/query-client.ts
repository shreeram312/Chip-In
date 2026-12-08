import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';
import { AppState } from 'react-native';

import { ApiError } from '@/lib/api';
// Wires React Query's idea of "online" to the phone's real connection.
import '@/lib/network';

/** How long loaded data is kept, in memory and saved on the phone. */
const KEEP_FOR_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Bump this whenever the shape of what the API returns changes. Data saved on
 * the phone by an older version of the app is then thrown away instead of being
 * shown in a shape the screens no longer expect.
 */
const SAVED_DATA_VERSION = 1;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      // Saved data is only restored for queries that are still being kept, so
      // this has to last as long as the saved copy does.
      gcTime: KEEP_FOR_MS,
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

/**
 * Keeps a copy of everything loaded on the phone itself. The app then opens
 * straight onto the last trips and expenses it saw, and they can still be read
 * with no connection; fresh data replaces them as soon as it arrives.
 */
const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'chip-in-saved-data',
  // Writes are batched, so a burst of updates becomes one save.
  throttleTime: 1_000,
});

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: KEEP_FOR_MS,
  buster: `${Constants.expoConfig?.version ?? '0'}-${SAVED_DATA_VERSION}`,
  dehydrateOptions: {
    // Keep the saved copy of anything that has data, even when the latest
    // attempt to refresh it failed. By default a failed refresh would drop it,
    // which is exactly when the saved copy is needed: a bad connection.
    shouldDehydrateQuery: (query) => query.state.data !== undefined,
  },
};

/**
 * Forgets everything loaded, in memory and on the phone. Called on log out, so
 * the next person to log in on this phone never sees the previous one's trips.
 */
export async function forgetSavedData(): Promise<void> {
  queryClient.clear();
  await persister.removeClient();
}

// Re-check for friends' new expenses whenever the app comes back to the foreground.
if (process.env.EXPO_OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}
