import { formatINR, type Expense, type TripMember } from '@repo/shared';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Group, Row } from '@/components/group';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDay } from '@/utils/dates';
import { describePayers, nameResolver } from '@/utils/people';

type Props = {
  expense: Expense;
  members: TripMember[];
  myId: string;
  /** Re-reads the expense, in case someone changed it. */
  onReload: () => Promise<unknown>;
};

/** What someone sees when they open an expense they are not allowed to change. */
export function ExpenseDetails({ expense, members, myId, onReload }: Props) {
  const theme = useTheme();
  const nameOf = nameResolver(members, myId);
  const memberName = (userId: string) => members.find((m) => m.userId === userId)?.name ?? 'Someone';

  return (
    <Screen onReload={onReload}>
      <View style={[styles.hero, { backgroundColor: theme.ink }]}>
        <Text selectable style={[Type.smallStrong, { color: theme.onInkMuted }]}>
          {expense.description}
        </Text>
        <Text selectable style={[Type.display, Numeric, { color: theme.onInk }]}>
          {formatINR(expense.amountPaise)}
        </Text>
        <Text style={[Type.small, { color: theme.onInkMuted }]}>
          {describePayers(expense.payments, nameOf)} paid · {formatDay(expense.spentOn)} · added by{' '}
          {nameOf(expense.createdById) === 'You' ? 'you' : nameOf(expense.createdById)}
        </Text>
      </View>

      {expense.payments.length > 1 ? (
        <Group title="Paid by" dividerInset={68}>
          {expense.payments.map((payment) => (
            <Row
              key={payment.userId}
              leading={<Avatar id={payment.userId} name={memberName(payment.userId)} />}
              title={nameOf(payment.userId)}
              trailing={
                <Text selectable style={[Type.bodyStrong, Numeric, { color: theme.text }]}>
                  {formatINR(payment.amountPaise)}
                </Text>
              }
            />
          ))}
        </Group>
      ) : null}

      <Group title="Split between" dividerInset={68}>
        {expense.shares.map((share) => (
          <Row
            key={share.userId}
            leading={<Avatar id={share.userId} name={memberName(share.userId)} />}
            title={nameOf(share.userId)}
            trailing={
              <Text selectable style={[Type.bodyStrong, Numeric, { color: theme.text }]}>
                {formatINR(share.sharePaise)}
              </Text>
            }
          />
        ))}
      </Group>

      <Notice
        tone="info"
        message="Only the people who added or paid for this, or whoever created the trip, can change it."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.xl, gap: Spacing.sm, borderRadius: Radius.hero, borderCurve: 'continuous' },
});
