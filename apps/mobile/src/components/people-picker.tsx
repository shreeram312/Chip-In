import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, AvatarStack } from '@/components/avatar';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type PickablePerson = {
  id: string;
  /** Their full name, for the avatar. */
  name: string;
  /** What the list calls them: "You" for the person using the app. */
  label: string;
};

type Props = {
  /** Shown above the field and as the sheet's title. */
  label: string;
  people: PickablePerson[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  /** Several people can be picked; otherwise picking one replaces the last. */
  multiple?: boolean;
  /** Names the field and its rows for tests: `${testID}-field`, `${testID}-${name}`. */
  testID: string;
};

/**
 * A field that shows who is picked, and opens a sheet listing everyone on the
 * trip to change it. With `multiple`, people are ticked and unticked and an
 * "Everyone" row picks or clears them all.
 */
export function PeoplePicker({ label, people, selectedIds, onChange, multiple = false, testID }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const picked = people.filter((person) => selectedIds.includes(person.id));
  const everyone = multiple && people.length > 1 && picked.length === people.length;

  function toggle(id: string) {
    if (!multiple) {
      onChange([id]);
      setOpen(false);
      return;
    }
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  }

  return (
    <View style={styles.wrapper}>
      <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>{label}</Text>
      <Pressable
        testID={`${testID}-field`}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${summarise(picked, everyone)}`}
        accessibilityHint="Opens the list of people"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.field,
          { backgroundColor: pressed ? theme.fillOnSurface : theme.surface, borderColor: theme.outline },
        ]}>
        {picked.length > 0 ? (
          <AvatarStack
            people={picked.map((person) => ({ id: person.id, name: person.name }))}
            size={30}
            ringColor={theme.surface}
          />
        ) : null}
        <Text
          numberOfLines={1}
          style={[
            Type.bodyStrong,
            styles.grow,
            { color: picked.length > 0 ? theme.text : theme.textTertiary },
          ]}>
          {summarise(picked, everyone)}
        </Text>
        <Icon name="chevronDown" size={20} color={theme.textSecondary} />
      </Pressable>

      <PeopleSheet
        visible={open}
        title={label}
        people={people}
        selectedIds={selectedIds}
        multiple={multiple}
        everyone={everyone}
        onToggle={toggle}
        onToggleEveryone={() => onChange(everyone ? [] : people.map((person) => person.id))}
        onClose={() => setOpen(false)}
        testID={testID}
      />
    </View>
  );
}

/** "Everyone", "You", "You and Bala", "You, Bala and 2 others". */
function summarise(picked: PickablePerson[], everyone: boolean): string {
  if (picked.length === 0) return 'Pick people';
  if (everyone) return `Everyone (${picked.length})`;
  const names = picked.map((person) => person.label);
  if (names.length === 1) return names[0]!;
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
}

type SheetProps = {
  visible: boolean;
  title: string;
  people: PickablePerson[];
  selectedIds: string[];
  multiple: boolean;
  everyone: boolean;
  onToggle: (id: string) => void;
  onToggleEveryone: () => void;
  onClose: () => void;
  testID: string;
};

/** The list that slides up from the bottom of the screen. */
function PeopleSheet({
  visible,
  title,
  people,
  selectedIds,
  multiple,
  everyone,
  onToggle,
  onToggleEveryone,
  onClose,
  testID,
}: SheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      // Android's back button closes the sheet.
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Tapping the dimmed area above the sheet closes it. */}
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, paddingBottom: Math.max(insets.bottom, Spacing.lg) },
          ]}>
          <View style={[styles.handle, { backgroundColor: theme.outline }]} />
          <Text accessibilityRole="header" style={[Type.title, styles.sheetTitle, { color: theme.text }]}>
            {title}
          </Text>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {multiple && people.length > 1 ? (
              <SheetRow
                testID={`${testID}-everyone`}
                leading={
                  <View style={[styles.everyoneIcon, { backgroundColor: theme.accentSoft }]}>
                    <Icon name="people" size={18} color={theme.text} />
                  </View>
                }
                label="Everyone"
                selected={everyone}
                multiple
                onPress={onToggleEveryone}
              />
            ) : null}
            {people.map((person) => (
              <SheetRow
                key={person.id}
                testID={`${testID}-${person.name}`}
                leading={<Avatar id={person.id} name={person.name} size={36} />}
                label={person.label}
                selected={selectedIds.includes(person.id)}
                multiple={multiple}
                onPress={() => onToggle(person.id)}
              />
            ))}
          </ScrollView>

          {multiple ? (
            <View style={styles.done}>
              <Button testID={`${testID}-done`} title="Done" onPress={onClose} />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

type RowProps = {
  leading: React.ReactNode;
  label: string;
  selected: boolean;
  multiple: boolean;
  onPress: () => void;
  testID: string;
};

function SheetRow({ leading, label, selected, multiple, onPress, testID }: RowProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: selected ? theme.accentSoft : pressed ? theme.fillOnSurface : 'transparent' },
      ]}>
      {leading}
      <Text numberOfLines={1} style={[Type.bodyStrong, styles.grow, { color: theme.text }]}>
        {label}
      </Text>
      <Icon
        name={selected ? 'checkCircle' : 'circle'}
        size={24}
        color={selected ? theme.text : theme.textTertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1.5,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  grow: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '80%',
    alignSelf: 'center',
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderTopLeftRadius: Radius.hero,
    borderTopRightRadius: Radius.hero,
    borderCurve: 'continuous',
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: Spacing.md },
  sheetTitle: { paddingHorizontal: Spacing.xs, paddingBottom: Spacing.md },
  list: { flexGrow: 0 },
  listContent: { gap: Spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  everyoneIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  done: { paddingTop: Spacing.lg },
});
