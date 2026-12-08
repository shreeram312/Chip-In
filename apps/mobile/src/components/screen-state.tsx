import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useIsOffline } from '@/lib/network';

/**
 * Shown instead of a screen that has nothing to show because there is no
 * connection. Loading resumes by itself when the connection returns.
 */
export function OfflineState({ onRetry }: { onRetry?: () => void }) {
  const theme = useTheme();
  return (
    <View testID="offline-state" style={[styles.center, { backgroundColor: theme.canvas }]}>
      <View style={[styles.iconTile, { backgroundColor: theme.fill }]}>
        <Icon name="offline" size={28} color={theme.text} />
      </View>
      <Text style={[Type.title, styles.text, { color: theme.text }]}>You are offline</Text>
      <Text style={[Type.body, styles.text, styles.hint, { color: theme.textSecondary }]}>
        Turn on mobile data or Wi-Fi. This will load by itself as soon as you are back online.
      </Text>
      {onRetry ? <Button title="Try again" variant="secondary" size="medium" onPress={onRetry} /> : null}
    </View>
  );
}

/** Shown while a screen's first load is in flight. */
export function LoadingState() {
  const theme = useTheme();
  const offline = useIsOffline();
  // With no connection the load is not in flight, it is waiting: say so.
  if (offline) return <OfflineState />;
  return (
    <View style={[styles.center, { backgroundColor: theme.canvas }]}>
      <ActivityIndicator size="large" color={theme.text} />
    </View>
  );
}

/** Shown when a screen could not load, with a way to try again. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const theme = useTheme();
  const offline = useIsOffline();
  if (offline) return <OfflineState onRetry={onRetry} />;
  return (
    <View style={[styles.center, { backgroundColor: theme.canvas }]}>
      <Icon name="alert" size={32} color={theme.textTertiary} />
      <Text selectable style={[Type.body, styles.text, { color: theme.text }]}>
        {message}
      </Text>
      <Button title="Try again" variant="secondary" size="medium" onPress={onRetry} />
    </View>
  );
}

/** Shown in place of a list that has nothing in it yet: what it is for, and what to do. */
export function EmptyState({ icon, title, hint }: { icon: IconName; title: string; hint: string }) {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.iconTile, { backgroundColor: theme.accentSoft }]}>
        <Icon name={icon} size={28} color={theme.text} />
      </View>
      <Text style={[Type.title, styles.text, { color: theme.text }]}>{title}</Text>
      <Text style={[Type.body, styles.text, styles.hint, { color: theme.textSecondary }]}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    padding: Spacing.xl,
  },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxxl },
  iconTile: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderCurve: 'continuous',
    marginBottom: Spacing.sm,
  },
  text: { textAlign: 'center' },
  hint: { maxWidth: 300 },
});
