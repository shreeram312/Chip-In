// The browser has no secure keystore, so the web build keeps the login in localStorage.
const KEY = 'session';

export async function loadSession(): Promise<string | null> {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export async function saveSession(value: string): Promise<void> {
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Private browsing can refuse storage; the login then lasts until the tab closes.
  }
}

export async function clearSession(): Promise<void> {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
