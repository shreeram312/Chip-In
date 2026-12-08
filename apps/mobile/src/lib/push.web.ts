// The web version of the app does not receive push notifications.
import type { PushData } from '@repo/shared';

type Handlers = { onReceived: (data: PushData) => void; onTapped: (data: PushData) => void };

export async function registerForPush(): Promise<void> {}

export async function unregisterFromPush(): Promise<void> {}

export function listenForPushes(_handlers: Handlers): () => void {
  return () => {};
}
