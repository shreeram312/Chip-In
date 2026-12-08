import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { APP_NAME } from '@/constants/app';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Long enough to register as the app opening, short enough not to feel like waiting. */
const MINIMUM_MS = 700;
const FADE_MS = 220;

type Props = {
  /** True once the app behind this screen has what it needs to show itself. */
  ready: boolean;
  /** Called when the screen has faded away and can be removed. */
  onDone: () => void;
};

/**
 * The first thing shown when the app opens. It picks up exactly where the
 * system splash screen leaves off (same logo, same place, same background),
 * adds the app's name, then fades out to reveal the app.
 */
export function LaunchScreen({ ready, onDone }: Props) {
  const theme = useTheme();
  const [opacity] = useState(() => new Animated.Value(1));
  const [minimumPassed, setMinimumPassed] = useState(false);

  useEffect(() => {
    // This view is now on screen, so the system splash can go.
    SplashScreen.hide();
    const timer = setTimeout(() => setMinimumPassed(true), MINIMUM_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || !minimumPassed) return;
    Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: process.env.EXPO_OS !== 'web',
    }).start(onDone);
  }, [ready, minimumPassed, opacity, onDone]);

  return (
    <Animated.View
      testID="launch-screen"
      accessibilityLabel={`${APP_NAME} is opening`}
      style={[styles.overlay, { backgroundColor: theme.canvas, opacity }]}>
      <BrandMark size={120} />
      {/* Positioned under the logo without moving it off centre. */}
      <Text style={[Type.title, styles.name, { color: theme.text }]}>{APP_NAME}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { position: 'absolute', top: '50%', marginTop: 60 + Spacing.lg },
});
