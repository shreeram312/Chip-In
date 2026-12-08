import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { NoFocusRing, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = TextInputProps & {
  label: string;
  /** Shown under the field in the error colour. */
  error?: string | null;
};

export function TextField({ label, error, style, onFocus, onBlur, ...inputProps }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? theme.negative : focused ? theme.text : 'transparent';

  return (
    <View style={styles.wrapper}>
      <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>{label}</Text>
      <View style={[styles.box, { backgroundColor: theme.surface, borderColor }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={theme.textTertiary}
          style={[styles.input, NoFocusRing, Type.body, { color: theme.text, lineHeight: undefined }, style]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
        />
      </View>
      {error ? (
        <Text selectable style={[Type.small, { color: theme.negative }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  box: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderWidth: 1.5,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  input: { paddingVertical: Spacing.md },
});
