import { formatINR, type Expense, type TripMember } from '@repo/shared';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { describePayers, describeSplit } from '@/utils/people';

type Props = {
  expense: Expense;
  members: TripMember[];
  myId: string;
  nameOf: (userId: string) => string;
  onPress: (expense: Expense) => void;
  /** Rounds the matching corners, so a day's rows read as one group. */
  first: boolean;
  last: boolean;
};

export const ExpenseRow = memo(function ExpenseRow({
  expense,
  members,
  myId,
  nameOf,
  onPress,
  first,
  last,
}: Props) {
  const theme = useTheme();
  const participantIds = expense.shares.map((share) => share.userId);
  const myShare = expense.shares.find((share) => share.userId === myId)?.sharePaise;

  return (
    <Pressable
      testID={`expense-${expense.description}`}
      accessibilityRole="button"
      onPress={() => onPress(expense)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.fillOnSurface : theme.surface },
        first ? styles.first : null,
        last ? styles.last : null,
      ]}>
      {/* Who paid leads the row: that is the question this list answers. */}
      <PayerAvatars expense={expense} members={members} ringColor={theme.surface} />
      <View style={styles.main}>
        <Text numberOfLines={1} style={[Type.bodyStrong, { color: theme.text }]}>
          {expense.description}
        </Text>
        <Text numberOfLines={2} style={[Type.small, { color: theme.textSecondary }]}>
          {describePayers(expense.payments, nameOf)} paid · for{' '}
          {describeSplit(participantIds, members, nameOf)}
        </Text>
      </View>
      <View style={styles.amounts}>
        <Text style={[Type.bodyStrong, Numeric, { color: theme.text }]}>
          {formatINR(expense.amountPaise)}
        </Text>
        <Text style={[Type.small, Numeric, { color: theme.textSecondary }]}>
          {myShare === undefined ? 'not yours' : `you ${formatINR(myShare)}`}
        </Text>
      </View>
    </Pressable>
  );
});

type PayerAvatarsProps = { expense: Expense; members: TripMember[]; ringColor: string };

/** One avatar for a single payer; two overlapping on the diagonal when several people paid. */
function PayerAvatars({ expense, members, ringColor }: PayerAvatarsProps) {
  const nameOfMember = (userId: string) => members.find((m) => m.userId === userId)?.name ?? '?';
  const [first, second] = expense.payments;
  if (!first) return <View style={styles.payers} />;
  if (!second) return <Avatar id={first.userId} name={nameOfMember(first.userId)} />;
  return (
    <View style={styles.payers}>
      <View style={styles.payerBack}>
        <Avatar id={second.userId} name={nameOfMember(second.userId)} size={28} ringColor={ringColor} />
      </View>
      <View style={styles.payerFront}>
        <Avatar id={first.userId} name={nameOfMember(first.userId)} size={28} ringColor={ringColor} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  payers: { width: 40, height: 40 },
  payerFront: { position: 'absolute', top: 0, left: 0 },
  payerBack: { position: 'absolute', bottom: 0, right: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 68,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  first: { borderTopLeftRadius: Radius.group, borderTopRightRadius: Radius.group },
  last: { borderBottomLeftRadius: Radius.group, borderBottomRightRadius: Radius.group },
  main: { flex: 1, gap: 2 },
  amounts: { alignItems: 'flex-end', gap: 2 },
});
