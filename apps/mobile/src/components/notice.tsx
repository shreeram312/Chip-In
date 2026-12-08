import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = { message: string; tone?: 'error' | 'info' };

/** A message inside a form: what went wrong, or what happens next. */
export function Notice({ message, tone = 'error' }: Props) {
  const theme = useTheme();
  const error = tone === 'error';
  return (
    <View
      accessibilityRole={error ? 'alert' : undefined}
      style={[styles.box, { backgroundColor: error ? theme.negativeSoft : theme.fill }]}>
      {error ? <Icon name="alert" size={18} color={theme.negative} /> : null}
      <Text selectable style={[Type.small, styles.text, { color: error ? theme.negative : theme.textSecondary }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  text: { flex: 1 },
});
