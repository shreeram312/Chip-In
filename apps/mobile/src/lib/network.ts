import { onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';

/**
 * Connects React Query to the phone's connection. While there is no network,
 * loading waits instead of failing, and everything refreshes by itself the
 * moment the connection returns.
 *
 * "Offline" means no network at all (airplane mode, no signal, Wi-Fi off). A
 * network that is connected but cannot reach our server still counts as online
 * here; that case shows up as an ordinary "can't reach the server" error.
 */
onlineManager.setEventListener((setOnline) => {
  const update = (state: Network.NetworkState) => setOnline(state.isConnected !== false);
  Network.getNetworkStateAsync()
    .then(update)
    .catch(() => {
      // If the state cannot be read, assume online and let requests speak for themselves.
    });
  const subscription = Network.addNetworkStateListener(update);
  return () => subscription.remove();
});

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const isOnline = () => onlineManager.isOnline();

/** True while the phone has no network connection. */
export function useIsOffline(): boolean {
  return !useSyncExternalStore(subscribe, isOnline, isOnline);
}

/** The same check for code outside React. */
export function isOffline(): boolean {
  return !onlineManager.isOnline();
}
