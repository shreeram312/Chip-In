import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useIsOffline } from '@/lib/network';

/**
 * A strip at the top of a screen while there is no connection, so it is clear
 * that what is shown may be out of date. Renders nothing when online.
 */
export function OfflineBanner() {
  const theme = useTheme();
  const offline = useIsOffline();
  if (!offline) return null;
  return (
    <View
      testID="offline-banner"
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: theme.ink }]}>
      <Icon name="offline" size={18} color={theme.onInk} />
      <Text style={[Type.smallStrong, styles.text, { color: theme.onInk }]}>
        You are offline. This may be out of date.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  text: { flex: 1 },
});
