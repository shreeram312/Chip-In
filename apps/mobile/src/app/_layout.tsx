import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Toaster } from 'sonner-native';

import { LaunchScreen } from '@/components/launch-screen';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAppUpdates } from '@/hooks/use-app-updates';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { useTheme } from '@/hooks/use-theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { persistOptions, queryClient } from '@/lib/query-client';
import { ThemePreferenceProvider, useThemePreference } from '@/lib/theme-preference';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // The toasts need a gesture root so they can be swiped away.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemePreferenceProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </PersistQueryClientProvider>
      </ThemePreferenceProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const theme = useTheme();
  const scheme = useColorScheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  // True for the moment it takes to read back the data saved on the phone.
  const restoring = useIsRestoring();
  // The launch screen stays up until the saved light/dark choice is known, so
  // the app never flashes the wrong theme when it opens.
  const { loaded: themeLoaded } = useThemePreference();
  const [launching, setLaunching] = useState(true);
  const finishLaunch = useCallback(() => setLaunching(false), []);
  usePushNotifications(user?.id ?? null, !isLoading && !restoring);
  useAppUpdates();

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: theme.text,
          background: theme.canvas,
          card: theme.canvas,
          text: theme.text,
          border: theme.hairline,
        },
      }}>
      {/* Nothing is drawn behind the launch screen until we know whether someone is logged in. */}
      {isLoading ? null : (
      <Stack
        screenOptions={{
          headerBackButtonDisplayMode: 'minimal',
          headerTintColor: theme.text,
          headerTitleStyle: { color: theme.text },
          // The bar blends into the page instead of sitting on it as a separate strip.
          headerStyle: { backgroundColor: theme.canvas },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.canvas },
        }}>
        <Stack.Protected guard={user !== null}>
          <Stack.Screen name="index" options={{ title: 'Trips' }} />
          <Stack.Screen name="account" options={{ title: 'Account' }} />
          <Stack.Screen name="new-trip" options={{ title: 'New trip' }} />
          <Stack.Screen name="join-trip" options={{ title: 'Join a trip' }} />
          <Stack.Screen name="trips/[tripId]/index" options={{ title: '' }} />
          <Stack.Screen name="trips/[tripId]/members" options={{ title: 'People' }} />
          <Stack.Screen name="trips/[tripId]/expense" options={{ title: 'Expense' }} />
        </Stack.Protected>
        <Stack.Protected guard={user === null}>
          {/* The first screen has no bar: nothing to go back to, and the brand leads. */}
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ title: 'Create account' }} />
        </Stack.Protected>
      </Stack>
      )}
      {launching ? <LaunchScreen ready={!isLoading && !restoring && themeLoaded} onDone={finishLaunch} /> : null}
      <StatusBar style="auto" />
      {/* Errors and confirmations slide in at the top of the screen, where they are seen. */}
      <Toaster
        position="top-center"
        theme={scheme}
        richColors
        duration={4000}
        swipeToDismissDirection="up"
        visibleToasts={3}
      />
    </ThemeProvider>
  );
}
