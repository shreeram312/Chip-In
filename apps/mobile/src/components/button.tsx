import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  onPress: () => void;
  /**
   * primary: the one main action on a screen (the accent colour).
   * secondary: any other action, outlined so it still clearly reads as a button.
   * ghost: text only, for the rare action that should barely show.
   * danger: a destructive action, in red. onInk: for use on the dark hero cards.
   */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'onInk';
  size?: 'large' | 'medium' | 'small';
  icon?: IconName;
  /** Shows a spinner and ignores presses while the action is running. */
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  loading = false,
  disabled = false,
  testID,
}: Props) {
  const theme = useTheme();
  const palette = {
    primary: { background: theme.accent, text: theme.onAccent, border: theme.accent },
    secondary: { background: theme.surface, text: theme.text, border: theme.outline },
    ghost: { background: 'transparent', text: theme.text, border: 'transparent' },
    danger: { background: theme.negativeSoft, text: theme.negative, border: theme.negativeOutline },
    onInk: { background: theme.inkFill, text: theme.onInk, border: 'transparent' },
  }[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[size],
        { backgroundColor: palette.background, borderColor: palette.border },
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'small' ? 16 : 20} color={palette.text} /> : null}
          <Text
            numberOfLines={1}
            style={[size === 'small' ? Type.smallStrong : Type.bodyStrong, { color: palette.text }]}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: 1.5,
    borderRadius: Radius.pill,
  },
  large: { minHeight: 56, paddingHorizontal: Spacing.edge },
  medium: { minHeight: 48, paddingHorizontal: Spacing.edge },
  small: { minHeight: 36, paddingHorizontal: Spacing.lg },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.4 },
});
