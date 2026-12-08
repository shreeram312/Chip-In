import { formatINR, type Balance, type TripMember } from '@repo/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AvatarStack } from '@/components/avatar';
import { Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  totalPaise: number;
  /** The balance of the person using the app. */
  mine: Balance | undefined;
  members: TripMember[];
  onPressPeople: () => void;
};

/** The first thing on a trip: what it has cost, and where you stand. */
export function TripHero({ totalPaise, mine, members, onPressPeople }: Props) {
  const theme = useTheme();
  const net = mine?.netPaise ?? 0;
  const standing =
    net > 0
      ? { text: `You get back ${formatINR(net)}`, color: theme.onInkPositive }
      : net < 0
        ? { text: `You owe ${formatINR(-net)}`, color: theme.onInkNegative }
        : { text: 'You are all settled', color: theme.onInk };

  return (
    <View style={[styles.hero, { backgroundColor: theme.ink }]}>
      <View style={styles.top}>
        <Text style={[Type.smallStrong, { color: theme.onInkMuted }]}>Total spent</Text>
        <Pressable
          testID="hero-people"
          accessibilityRole="button"
          accessibilityLabel="People on this trip"
          hitSlop={8}
          onPress={onPressPeople}
          style={({ pressed }) => (pressed ? styles.pressed : null)}>
          <AvatarStack
            people={members.map((m) => ({ id: m.userId, name: m.name }))}
            ringColor={theme.ink}
          />
        </Pressable>
      </View>

      <Text testID="trip-total" selectable style={[Type.display, Numeric, { color: theme.onInk }]}>
        {formatINR(totalPaise)}
      </Text>

      <View style={[styles.standing, { backgroundColor: theme.inkFill }]}>
        <Text testID="my-position" style={[Type.smallStrong, Numeric, { color: standing.color }]}>
          {standing.text}
        </Text>
      </View>

      <View style={[styles.split, { borderTopColor: theme.inkFill }]}>
        <View style={styles.cell}>
          <Text style={[Type.caption, { color: theme.onInkMuted }]}>You paid</Text>
          <Text style={[Type.bodyStrong, Numeric, { color: theme.onInk }]}>
            {formatINR(mine?.paidPaise ?? 0)}
          </Text>
        </View>
        <View style={styles.cell}>
          <Text style={[Type.caption, { color: theme.onInkMuted }]}>Your share</Text>
          <Text style={[Type.bodyStrong, Numeric, { color: theme.onInk }]}>
            {formatINR(mine?.sharePaise ?? 0)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.xl, gap: Spacing.sm, borderRadius: Radius.hero, borderCurve: 'continuous' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  standing: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 2,
    borderRadius: Radius.pill,
  },
  split: {
    flexDirection: 'row',
    marginTop: Spacing.md,
    paddingTop: Spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cell: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
});
