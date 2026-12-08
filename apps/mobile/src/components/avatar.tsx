import { createContext, use, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AvatarColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const PaletteContext = createContext<Map<string, string> | null>(null);

/**
 * Gives the people listed here one colour each, in order, so nobody on a trip
 * shares a colour with someone else (until there are more people than colours).
 */
export function AvatarPalette({ ids, children }: { ids: string[]; children: ReactNode }) {
  const colors = new Map(ids.map((id, index) => [id, AvatarColors[index % AvatarColors.length]!]));
  return <PaletteContext value={colors}>{children}</PaletteContext>;
}

/** Outside a palette, a person's colour is worked out from their id, so it never changes. */
function fallbackColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AvatarColors[hash % AvatarColors.length]!;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '?';
  const second = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + second).toUpperCase();
}

type AvatarProps = {
  id: string;
  name: string;
  size?: number;
  /** A ring in this colour separates overlapping avatars from each other. */
  ringColor?: string;
};

/** A person, shown as their initials on their own colour. */
export function Avatar({ id, name, size = 40, ringColor }: AvatarProps) {
  const color = use(PaletteContext)?.get(id) ?? fallbackColor(id);
  // Two letters do not fit a small circle.
  const initials = size < 32 ? initialsOf(name).slice(0, 1) : initialsOf(name);
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, backgroundColor: color },
        ringColor ? { borderWidth: 2, borderColor: ringColor } : null,
      ]}>
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.38) }]}>{initials}</Text>
    </View>
  );
}

type StackProps = {
  people: { id: string; name: string }[];
  size?: number;
  /** The colour of whatever the stack sits on. */
  ringColor: string;
  /** How many faces to show before collapsing the rest into "+3". */
  max?: number;
};

/** A row of overlapping avatars: who is in a trip, or who shares an expense. */
export function AvatarStack({ people, size = 28, ringColor, max = 4 }: StackProps) {
  const theme = useTheme();
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  const hidden = people.length - shown.length;
  const overlap = -Math.round(size * 0.3);

  return (
    <View style={styles.stack} accessibilityLabel={people.map((p) => p.name).join(', ')}>
      {shown.map((person, index) => (
        <View key={person.id} style={index > 0 ? { marginLeft: overlap } : null}>
          <Avatar id={person.id} name={person.name} size={size} ringColor={ringColor} />
        </View>
      ))}
      {hidden > 0 ? (
        <View
          style={[
            styles.avatar,
            {
              width: size,
              height: size,
              marginLeft: overlap,
              backgroundColor: theme.fill,
              borderWidth: 2,
              borderColor: ringColor,
            },
          ]}>
          <Text style={[styles.more, { color: theme.text, fontSize: Math.round(size * 0.36) }]}>
            +{hidden}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  initials: { color: '#FFFFFF', fontWeight: '700' },
  more: { fontWeight: '700' },
  stack: { flexDirection: 'row', alignItems: 'center' },
});
