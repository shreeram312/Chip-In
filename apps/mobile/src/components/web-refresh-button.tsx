import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/components/icon';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = { refreshing: boolean; onRefresh: () => void };

/**
 * On phones you pull the screen down to refresh. A browser has no such gesture,
 * so the web version gets this button instead. Renders nothing on phones.
 */
export function WebRefreshButton({ refreshing, onRefresh }: Props) {
  const theme = useTheme();
  if (process.env.EXPO_OS !== 'web') return null;
  return (
    <Pressable
      testID="refresh"
      accessibilityRole="button"
      accessibilityLabel="Refresh"
      accessibilityState={{ busy: refreshing }}
      disabled={refreshing}
      onPress={onRefresh}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.fill },
        pressed ? styles.pressed : null,
      ]}>
      {refreshing ? (
        <ActivityIndicator size="small" color={theme.text} />
      ) : (
        <Icon name="refresh" size={16} color={theme.text} />
      )}
      <Text style={[Type.smallStrong, { color: theme.text }]}>Refresh</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 36,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.7 },
});
