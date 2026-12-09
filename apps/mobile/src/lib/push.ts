// Push notifications: registering this phone to receive them, and reacting when
// one arrives or is tapped. The web version (push.web.ts) does nothing.
import type { PushData } from '@repo/shared';
import Constants, { ExecutionEnvironment } from 'expo-constants';

import { api } from '@/lib/api';

type Notifications = typeof import('expo-notifications');

// Expo Go on Android cannot receive push notifications, and just loading the
// notifications module there logs an error. So the module is loaded only where
// push can work: a real build of the app, or Expo Go on an iPhone.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const pushSupported = !(process.env.EXPO_OS === 'android' && inExpoGo);

let loading: Promise<Notifications> | null = null;

function loadNotifications(): Promise<Notifications> {
  loading ??= import('expo-notifications').then((Notifications) => {
    // Show the notification even while the app is open on screen.
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    return Notifications;
  });
  return loading;
}

/** The token this phone is registered under, so it can be removed on log out. */
let registeredToken: string | null = null;

/**
 * Asks for permission (the first time) and tells the server to send this
 * person's notifications to this phone. Quietly does nothing where push is not
 * possible: permission refused, Expo Go on Android, or the app's push project
 * not being set up yet.
 */
export async function registerForPush(): Promise<void> {
  if (!pushSupported) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;

  try {
    const Notifications = await loadNotifications();
    if (process.env.EXPO_OS === 'android') {
      // Android shows this name in the phone's notification settings.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'New expenses',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api('/push-tokens', { method: 'POST', body: { token } });
    registeredToken = token;
  } catch (error) {
    // Notifications are a bonus; the app works without them.
    if (__DEV__) console.warn('Push notifications are not available:', error);
  }
}

/** Stops this phone receiving the logged-in person's notifications. Call before logging out. */
export async function unregisterFromPush(): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  if (!token) return;
  await api('/push-tokens', { method: 'DELETE', body: { token } }).catch(() => {
    // If this fails the server finds out the next time it tries the token.
  });
}

const ID = /^[0-9a-f-]{36}$/i;

/** Checks that a notification carries what we expect before acting on it. */
function readPushData(data: unknown): PushData | null {
  if (typeof data !== 'object' || data === null) return null;
  const { type, tripId, expenseId } = data as Record<string, unknown>;
  if (typeof tripId !== 'string' || !ID.test(tripId)) return null;
  if (type === 'join-request' || type === 'join-approved') return { type, tripId };
  if (type !== 'expense-added') return null;
  if (typeof expenseId !== 'string' || !ID.test(expenseId)) return null;
  return { type, tripId, expenseId };
}

type Handlers = {
  /** A notification arrived while the app was open. */
  onReceived: (data: PushData) => void;
  /** A notification was tapped, including the one that opened the app. */
  onTapped: (data: PushData) => void;
};

/** Starts listening for notifications. Returns a function that stops listening. */
export function listenForPushes({ onReceived, onTapped }: Handlers): () => void {
  if (!pushSupported) return () => {};
  let stopped = false;
  const subscriptions: { remove: () => void }[] = [];

  loadNotifications()
    .then((Notifications) => {
      if (stopped) return;

      // The app may have been opened by tapping a notification.
      const launchedBy = Notifications.getLastNotificationResponse();
      if (launchedBy) {
        const data = readPushData(launchedBy.notification.request.content.data);
        Notifications.clearLastNotificationResponse();
        if (data) onTapped(data);
      }

      subscriptions.push(
        Notifications.addNotificationResponseReceivedListener((response) => {
          const data = readPushData(response.notification.request.content.data);
          if (data) onTapped(data);
        }),
        Notifications.addNotificationReceivedListener((notification) => {
          const data = readPushData(notification.request.content.data);
          if (data) onReceived(data);
        }),
      );
    })
    .catch(() => {
      // Nothing to listen to on this device.
    });

  return () => {
    stopped = true;
    for (const subscription of subscriptions) subscription.remove();
  };
}
