import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useIsOffline } from '@/lib/network';

type Props = {
  /** True when the screen is showing saved data because its last refresh failed. */
  refreshFailed?: boolean;
};

/**
 * A strip at the top of a screen that is showing saved data rather than fresh
 * data: either there is no connection, or the server could not be reached.
 * Renders nothing when everything is up to date.
 */
export function OfflineBanner({ refreshFailed = false }: Props) {
  const theme = useTheme();
  const offline = useIsOffline();
  if (!offline && !refreshFailed) return null;
  return (
    <View
      testID="offline-banner"
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: theme.ink }]}>
      <Icon name="offline" size={18} color={theme.onInk} />
      <Text style={[Type.smallStrong, styles.text, { color: theme.onInk }]}>
        {offline
          ? 'You are offline. This may be out of date.'
          : "Can't reach the server. This may be out of date."}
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
