import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type GroupProps = {
  children: ReactNode;
  /** A small heading above the group. */
  title?: string;
  /** How far the dividing lines start from the left; 68 lines them up after an avatar. */
  dividerInset?: number;
};

/**
 * Related rows on one shared surface, divided by hairlines — the way lists are
 * grouped natively, instead of a box around every row.
 */
export function Group({ children, title, dividerInset = Spacing.lg }: GroupProps) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.wrapper}>
      {title ? <Text style={[Type.smallStrong, styles.title, { color: theme.textSecondary }]}>{title}</Text> : null}
      <View style={[styles.surface, { backgroundColor: theme.surface }]}>
        {rows.map((row, index) => (
          <View key={index}>
            {index > 0 ? (
              <View style={[styles.divider, { backgroundColor: theme.hairline, marginLeft: dividerInset }]} />
            ) : null}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  title: string;
  subtitle?: string;
  /** Sits before the text: an avatar or an icon tile. */
  leading?: ReactNode;
  /** Sits after the text: an amount, a badge, buttons. */
  trailing?: ReactNode;
  onPress?: () => void;
  testID?: string;
};

/** One line in a group. Pressable rows highlight while pressed. */
export function Row({ title, subtitle, leading, trailing, onPress, testID }: RowProps) {
  const theme = useTheme();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <Text numberOfLines={2} style={[Type.bodyStrong, { color: theme.text }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} style={[Type.small, { color: theme.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: theme.fillOnSurface } : null]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  title: { paddingHorizontal: Spacing.xs },
  surface: { borderRadius: Radius.group, borderCurve: 'continuous', overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  text: { flex: 1, gap: 2 },
});
