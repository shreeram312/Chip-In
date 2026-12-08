import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  id: string;
  /** Used for the avatar's initials. */
  name: string;
  /** What the chip says; "You" for the person using the app. */
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
};

/** A person you can pick: used to choose who paid and who shares an expense. */
export function PersonChip({ id, name, label, selected, onPress, testID }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? theme.text : theme.surface },
        pressed ? styles.pressed : null,
      ]}>
      <View style={selected ? null : styles.dimmed}>
        <Avatar id={id} name={name} size={32} />
      </View>
      <Text
        numberOfLines={1}
        style={[Type.smallStrong, { color: selected ? theme.canvas : theme.textSecondary }]}>
        {label}
      </Text>
      {selected ? <Icon name="check" size={16} color={theme.canvas} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 44,
    paddingLeft: 6,
    paddingRight: Spacing.lg,
    borderRadius: Radius.pill,
  },
  dimmed: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
});
