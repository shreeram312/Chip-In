import {
  formatINR,
  paiseToRupeesInput,
  sanitizeAmountInput,
  type PaymentPlan,
  type TripMember,
} from '@repo/shared';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Group } from '@/components/group';
import { InputType, NoFocusRing, Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** The people ticked as payers, in the order they are listed on the trip. */
  payers: TripMember[];
  myId: string;
  /** What has been typed for each payer, by user id. */
  amounts: Record<string, string>;
  onChangeAmount: (userId: string, text: string) => void;
  /** The expense total, or null while it has not been entered. */
  totalPaise: number | null;
  plan: PaymentPlan;
  /** True when one of the fields holds something that is not an amount. */
  hasInvalidAmount: boolean;
};

/**
 * How much each payer put in, when several people paid for one expense.
 * One field may stay blank: that person covers whatever is left.
 */
export function PayerAmounts({
  payers,
  myId,
  amounts,
  onChangeAmount,
  totalPaise,
  plan,
  hasInvalidAmount,
}: Props) {
  const theme = useTheme();
  const status = describePlan(plan, payers, myId, totalPaise, hasInvalidAmount);
  const statusColor = {
    good: theme.positive,
    bad: theme.negative,
    neutral: theme.textSecondary,
  }[status.tone];

  // The blank field that takes the remainder shows what that comes to.
  const rest = plan.status === 'ok' && plan.restUserId ? plan.restUserId : null;
  const restPaise = rest ? plan.status === 'ok' && plan.payments.find((p) => p.userId === rest)?.amountPaise : null;

  return (
    <View style={styles.wrapper}>
      <Group dividerInset={60}>
        {payers.map((payer) => (
          <View key={payer.userId} style={styles.row}>
            <Avatar id={payer.userId} name={payer.name} size={32} />
            <Text numberOfLines={1} style={[Type.bodyStrong, styles.name, { color: theme.text }]}>
              {payer.userId === myId ? 'You' : payer.name}
            </Text>
            <View style={[styles.field, { backgroundColor: theme.fillOnSurface }]}>
              <Text style={[Type.bodyStrong, { color: theme.textSecondary }]}>₹</Text>
              <TextInput
                testID={`payer-amount-${payer.name}`}
                accessibilityLabel={`Amount ${payer.name} paid`}
                value={amounts[payer.userId] ?? ''}
                onChangeText={(text) => onChangeAmount(payer.userId, sanitizeAmountInput(text))}
                placeholder={payer.userId === rest && restPaise ? paiseToRupeesInput(restPaise) : '0'}
                placeholderTextColor={theme.textTertiary}
                keyboardType="decimal-pad"
                inputMode="decimal"
                maxLength={12}
                style={[
                  InputType.bodyStrong,
                  Numeric,
                  styles.input,
                  NoFocusRing,
                  { color: theme.text },
                ]}
              />
            </View>
          </View>
        ))}
      </Group>
      <Text testID="payer-status" style={[Type.small, Numeric, styles.status, { color: statusColor }]}>
        {status.text}
      </Text>
    </View>
  );
}

type Status = { tone: 'good' | 'bad' | 'neutral'; text: string };

/** The line under the amounts: whether they add up, and what to do if not. */
export function describePlan(
  plan: PaymentPlan,
  payers: TripMember[],
  myId: string,
  totalPaise: number | null,
  hasInvalidAmount: boolean,
): Status {
  if (hasInvalidAmount) {
    return { tone: 'bad', text: 'Enter amounts as numbers, like 600 or 600.50.' };
  }
  if (totalPaise === null) return { tone: 'neutral', text: 'Enter the total amount first.' };

  switch (plan.status) {
    case 'ok': {
      if (!plan.restUserId) return { tone: 'good', text: `Adds up to ${formatINR(totalPaise)}.` };
      const rest = plan.payments.find((p) => p.userId === plan.restUserId);
      const who = payers.find((p) => p.userId === plan.restUserId);
      const name = plan.restUserId === myId ? 'You cover' : `${who?.name ?? 'They'} covers`;
      return { tone: 'good', text: `${name} the remaining ${formatINR(rest?.amountPaise ?? 0)}.` };
    }
    case 'short':
      return {
        tone: 'neutral',
        text: `${formatINR(plan.missingPaise)} still to account for. Leave one person blank to have them cover the rest.`,
      };
    case 'over':
      return plan.extraPaise === 0
        ? { tone: 'bad', text: 'The amounts already cover the total, so nothing is left for the blank one.' }
        : { tone: 'bad', text: `That is ${formatINR(plan.extraPaise)} more than the total.` };
    case 'incomplete':
      return {
        tone: 'neutral',
        text: 'Enter what each person paid. One can stay blank to cover the rest.',
      };
    case 'none':
      return { tone: 'bad', text: 'Pick who paid.' };
  }
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 60,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  name: { flex: 1 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    width: 132,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  input: { flex: 1, minWidth: 0, paddingVertical: Spacing.sm },
  status: { paddingHorizontal: Spacing.xs },
});
