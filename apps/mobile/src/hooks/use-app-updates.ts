import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { toast } from 'sonner-native';

/**
 * Checks for a newer version of the app's code whenever the app is opened or
 * brought back, downloads it, and offers a one-tap restart to switch to it.
 *
 * Without this a phone only switches on its next cold start after the download,
 * so a new version could take two full restarts to show up.
 * Does nothing in development, where updates are not used.
 */
export function useAppUpdates() {
  const offered = useRef(false);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    async function check() {
      if (offered.current) return;
      try {
        const { isAvailable } = await Updates.checkForUpdateAsync();
        if (!isAvailable) return;
        const { isNew } = await Updates.fetchUpdateAsync();
        if (!isNew || offered.current) return;
        offered.current = true;
        toast.success('A new version of the app is ready', {
          description: 'Restart to start using it.',
          duration: 30_000,
          action: { label: 'Restart', onClick: () => void Updates.reloadAsync() },
        });
      } catch {
        // No connection, or the update server is unreachable: try again next time.
      }
    }

    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => subscription.remove();
  }, []);
}

/** "Version 1.0.1 · update 32c311ca (9 Dec)" — which code this phone is running. */
export function describeAppVersion(version: string | undefined): string {
  const base = `Version ${version ?? '?'}`;
  if (__DEV__ || !Updates.isEnabled) return `${base} · development`;
  if (Updates.isEmbeddedLaunch || !Updates.updateId) return `${base} · as installed`;
  const date = Updates.createdAt
    ? ` (${Updates.createdAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })})`
    : '';
  return `${base} · update ${Updates.updateId.slice(0, 8)}${date}`;
}
