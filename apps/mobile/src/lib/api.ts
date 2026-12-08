import Constants from 'expo-constants';

import { isOffline } from '@/lib/network';

/**
 * Where the API lives.
 * Set EXPO_PUBLIC_API_URL to point at a deployed server. Without it the app
 * assumes the API runs on port 4100 of the computer serving the app, which is
 * what you get in development (Expo Go on the same Wi-Fi, or the web build).
 */
function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/+$/, '');
  if (process.env.EXPO_OS === 'web') return `http://${window.location.hostname}:4100`;
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${devHost ?? 'localhost'}:4100`;
}

export const API_URL = resolveApiUrl();

/** An error whose message is safe to show to the person using the app. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Called when the server says the login is no longer valid. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown };

export async function api<T>(path: string, { method = 'GET', body }: Options = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      isOffline()
        ? 'You are offline. Connect to the internet and try again'
        : "Can't reach the server. Check your internet and try again",
      0,
    );
  }

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON (a proxy error page, for example); handled by the status check below.
  }

  if (!response.ok) {
    // A 401 while logged in means the saved login has expired.
    if (response.status === 401 && authToken) onUnauthorized?.();
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Something went wrong. Please try again';
    throw new ApiError(message, response.status);
  }
  return data as T;
}

/** The message to show for any thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again';
}
