import { formatINR, type TripBalances } from '@repo/shared';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Group, Row } from '@/components/group';
import { Icon } from '@/components/icon';
import { Numeric, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { shortNames } from '@/utils/people';

/** Who should pay whom to settle the trip, then each person's totals. */
export function BalancesView({ data, myId }: { data: TripBalances; myId: string }) {
  const theme = useTheme();
  const names = shortNames(data.balances);
  const label = (userId: string, name: string) =>
    userId === myId ? 'You' : (names.get(userId) ?? name);

  return (
    <View style={styles.wrapper}>
      <View style={styles.section}>
        <Text style={[Type.smallStrong, styles.heading, { color: theme.textSecondary }]}>
          To settle up
        </Text>
        {data.settlements.length === 0 ? (
          <View style={[styles.settled, { backgroundColor: theme.surface }]}>
            <Text style={[Type.body, { color: theme.textSecondary }]}>Nobody owes anything.</Text>
          </View>
        ) : (
          <Group dividerInset={Spacing.lg}>
            {data.settlements.map((settlement) => {
              const from = label(settlement.fromUserId, settlement.fromName);
              const to = label(settlement.toUserId, settlement.toName);
              return (
                <View
                  key={`${settlement.fromUserId}-${settlement.toUserId}`}
                  testID="settlement"
                  style={styles.settlement}>
                  <View style={styles.pair}>
                    <Avatar id={settlement.fromUserId} name={settlement.fromName} size={32} />
                    <Icon name="arrowRight" size={16} color={theme.textTertiary} />
                    <Avatar id={settlement.toUserId} name={settlement.toName} size={32} />
                  </View>
                  <Text numberOfLines={2} style={[Type.body, styles.grow, { color: theme.text }]}>
                    <Text style={Type.bodyStrong}>{from}</Text> {from === 'You' ? 'pay' : 'pays'}{' '}
                    <Text style={Type.bodyStrong}>{to === 'You' ? 'you' : to}</Text>
                  </Text>
                  <Text selectable style={[Type.bodyStrong, Numeric, { color: theme.text }]}>
                    {formatINR(settlement.amountPaise)}
                  </Text>
                </View>
              );
            })}
          </Group>
        )}
        {data.settlements.length > 0 ? (
          <Text style={[Type.small, styles.heading, { color: theme.textTertiary }]}>
            The fewest payments that leave everyone even.
          </Text>
        ) : null}
      </View>

      <Group title="Each person" dividerInset={68}>
        {data.balances.map((balance) => {
          const net = balance.netPaise;
          const color = net > 0 ? theme.positive : net < 0 ? theme.negative : theme.textSecondary;
          return (
            <Row
              key={balance.userId}
              testID={`balance-${balance.name}`}
              leading={<Avatar id={balance.userId} name={balance.name} />}
              title={label(balance.userId, balance.name)}
              subtitle={`Paid ${formatINR(balance.paidPaise)} · share ${formatINR(balance.sharePaise)}`}
              trailing={
                <View style={styles.net}>
                  <Text selectable style={[Type.bodyStrong, Numeric, { color }]}>
                    {formatINR(Math.abs(net))}
                  </Text>
                  <Text style={[Type.small, { color }]}>
                    {net > 0 ? 'gets back' : net < 0 ? 'owes' : 'settled'}
                  </Text>
                </View>
              }
            />
          );
        })}
      </Group>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.xl },
  section: { gap: Spacing.sm },
  heading: { paddingHorizontal: Spacing.xs },
  settled: { padding: Spacing.lg, borderRadius: 20, borderCurve: 'continuous' },
  settlement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  pair: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  grow: { flex: 1 },
  net: { alignItems: 'flex-end', gap: 2 },
});
