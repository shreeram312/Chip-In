import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = { label: string; tone?: 'neutral' | 'accent' | 'negative' };

/** A small status label, such as "Organiser" or "2 requests". */
export function Badge({ label, tone = 'neutral' }: Props) {
  const theme = useTheme();
  const palette = {
    neutral: { background: theme.fillOnSurface, text: theme.textSecondary },
    accent: { background: theme.accent, text: theme.onAccent },
    negative: { background: theme.negativeSoft, text: theme.negative },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      <Text style={[Type.caption, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md - 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
});
