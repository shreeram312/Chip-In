import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme as useSystemColorScheme } from 'react-native';

/** What the person chose in Account → Appearance. */
export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'chip-in-theme';

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** False until the saved choice has been read from the phone. */
  loaded: boolean;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

/**
 * Tells the phone which theme the app wants, so its own parts (status bar,
 * dialogs, keyboard) match the app. The web version has no such switch; there
 * only the app's own colours follow the choice.
 */
function applyToPhone(preference: ThemePreference) {
  if (process.env.EXPO_OS === 'web') return;
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}

/**
 * Holds the light/dark choice for this phone. It is a setting of the device,
 * not of the account, so it stays the same when someone else logs in.
 */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') {
          applyToPhone(saved);
          setPreferenceState(saved);
        }
      })
      .catch(() => {
        // Unreadable storage just means following the phone's setting.
      })
      .finally(() => setLoaded(true));
  }, []);

  function setPreference(next: ThemePreference) {
    applyToPhone(next);
    setPreferenceState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }

  return (
    <ThemePreferenceContext value={{ preference, setPreference, loaded }}>
      {children}
    </ThemePreferenceContext>
  );
}

export function useThemePreference(): ThemePreferenceValue {
  const value = use(ThemePreferenceContext);
  if (!value) throw new Error('useThemePreference must be used inside <ThemePreferenceProvider>');
  return value;
}

/** The theme the app is showing: the person's choice, or the phone's when they chose System. */
export function useColorScheme(): 'light' | 'dark' {
  const system = useSystemColorScheme();
  const preference = use(ThemePreferenceContext)?.preference ?? 'system';
  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}
