import type { AvatarLook } from '@repo/shared';
import { createContext, use, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AvatarColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { avatarSvg, DEFAULT_AVATAR_LOOK } from '@/lib/avatar-art';

type Look = { color: string; seed: string; look: AvatarLook };
type Person = { userId: string; avatarSeed: string; avatarLook: AvatarLook };

const PaletteContext = createContext<Map<string, Look> | null>(null);

/**
 * Tells every avatar inside it how to draw the people listed: each one's own
 * face (from their avatar seed), on a colour nobody else on the trip has
 * (until there are more people than colours).
 */
export function AvatarPalette({ people, children }: { people: Person[]; children: ReactNode }) {
  const looks = new Map(
    people.map((person, index) => [
      person.userId,
      {
        color: AvatarColors[index % AvatarColors.length]!,
        seed: person.avatarSeed,
        look: person.avatarLook,
      },
    ]),
  );
  return <PaletteContext value={looks}>{children}</PaletteContext>;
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
  /**
   * Which face to draw, and whether as a man or a woman. Only needed outside
   * a trip (inside one, the trip's people are already known).
   */
  seed?: string;
  look?: AvatarLook;
};

/**
 * A person: their own drawn face on their own colour. If the face cannot be
 * drawn, their initials stand in.
 */
export function Avatar({ id, name, size = 40, ringColor, seed, look }: AvatarProps) {
  const known = use(PaletteContext)?.get(id);
  const color = known?.color ?? fallbackColor(id);
  const art = avatarSvg(seed ?? known?.seed ?? id, look ?? known?.look ?? DEFAULT_AVATAR_LOOK);
  const ring = ringColor ? 2 : 0;
  // Two letters do not fit a small circle.
  const initials = size < 32 ? initialsOf(name).slice(0, 1) : initialsOf(name);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={[
        styles.avatar,
        { width: size, height: size, backgroundColor: color },
        ringColor ? { borderWidth: ring, borderColor: ringColor } : null,
      ]}>
      {art ? (
        <SvgXml xml={art} width={size - ring * 2} height={size - ring * 2} />
      ) : (
        <Text style={[styles.initials, { fontSize: Math.round(size * 0.38) }]}>{initials}</Text>
      )}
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
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    overflow: 'hidden',
  },
  // Ink on a soft tint, whichever theme is active.
  initials: { color: '#10211F', fontWeight: '700' },
  more: { fontWeight: '700' },
  stack: { flexDirection: 'row', alignItems: 'center' },
});
