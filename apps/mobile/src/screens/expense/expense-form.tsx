import {
  expenseInputSchema,
  formatINR,
  paiseToRupeesInput,
  parseRupeesToPaise,
  planPayments,
  splitEqually,
  type Expense,
  type TripMember,
} from '@repo/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { PersonChip } from '@/components/person-chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { NoFocusRing, Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useCloseScreen } from '@/hooks/use-close-screen';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useDeleteExpense, useSaveExpense } from '@/lib/queries';
import { describePlan, PayerAmounts } from '@/screens/expense/payer-amounts';
import { formatDay, shiftDays, todayIso } from '@/utils/dates';

type Props = {
  tripId: string;
  members: TripMember[];
  myId: string;
  /** The expense being changed; missing when adding a new one. */
  existing?: Expense;
};

export function ExpenseForm({ tripId, members, myId, existing }: Props) {
  const theme = useTheme();
  const close = useCloseScreen({ pathname: '/trips/[tripId]', params: { tripId } });
  const save = useSaveExpense(tripId, existing?.id);
  const remove = useDeleteExpense(tripId);

  const [description, setDescription] = useState(existing?.description ?? '');
  const [amount, setAmount] = useState(existing ? paiseToRupeesInput(existing.amountPaise) : '');
  // Usually one person pays. "Several people paid" turns the payer chips into
  // tick boxes and asks how much each put in.
  const [payerIds, setPayerIds] = useState<string[]>(
    existing ? existing.payments.map((payment) => payment.userId) : [myId],
  );
  const [severalPaid, setSeveralPaid] = useState((existing?.payments.length ?? 1) > 1);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    existing && existing.payments.length > 1
      ? Object.fromEntries(
          existing.payments.map((p) => [p.userId, paiseToRupeesInput(p.amountPaise)]),
        )
      : {},
  );
  // A new expense starts split between everyone: the common case.
  const [participantIds, setParticipantIds] = useState<string[]>(
    existing ? existing.shares.map((share) => share.userId) : members.map((m) => m.userId),
  );
  const [spentOn, setSpentOn] = useState(existing?.spentOn ?? todayIso());
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const amountPaise = parseRupeesToPaise(amount);
  const everyoneIn = participantIds.length === members.length;

  // Who paid what, worked out from the chips and the amount fields.
  const payers = members.filter((member) => payerIds.includes(member.userId));
  const askAmounts = severalPaid && payers.length > 1;
  const typedAmount = (userId: string) => (payerAmounts[userId] ?? '').trim();
  const hasInvalidAmount =
    askAmounts &&
    payers.some((p) => typedAmount(p.userId) !== '' && parseRupeesToPaise(typedAmount(p.userId)) === null);
  const plan = planPayments(
    amountPaise ?? 0,
    payers.map((p) => ({
      userId: p.userId,
      amountPaise: askAmounts ? parseRupeesToPaise(typedAmount(p.userId)) : null,
    })),
  );
  const busy = save.isPending || remove.isPending;
  const isToday = spentOn >= todayIso();

  function pressPayer(userId: string) {
    if (!severalPaid) {
      setPayerIds([userId]);
      return;
    }
    setPayerIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }

  function toggleSeveralPaid() {
    if (severalPaid) {
      // Back to one payer: keep the first one ticked and forget the amounts.
      setPayerIds(payers[0] ? [payers[0].userId] : [myId]);
      setPayerAmounts({});
    }
    setSeveralPaid(!severalPaid);
  }

  function toggleParticipant(userId: string) {
    setParticipantIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }

  function submit() {
    if (amountPaise === null) {
      setProblem('Enter the amount, like 1200 or 1200.50');
      return;
    }
    if (severalPaid && payers.length < 2) {
      setProblem('Tick everyone who paid, or switch back to one person.');
      return;
    }
    if (hasInvalidAmount || plan.status !== 'ok') {
      setProblem(describePlan(plan, payers, myId, amountPaise, hasInvalidAmount).text);
      return;
    }
    const parsed = expenseInputSchema.safeParse({
      description,
      amountPaise,
      payments: plan.payments,
      participantIds,
      spentOn,
    });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check the details');
      return;
    }
    setProblem(null);
    // The form stays open until the save succeeds, so nothing typed is lost on failure.
    save.mutate(parsed.data, {
      onSuccess: close,
      onError: (error) => setProblem(errorMessage(error)),
    });
  }

  function deleteExpense() {
    if (!existing) return;
    setProblem(null);
    remove.mutate(existing.id, {
      onSuccess: close,
      onError: (error) => {
        setConfirmingDelete(false);
        setProblem(errorMessage(error));
      },
    });
  }

  return (
    <Screen>
      {/* The amount is the point of the screen, so it is the biggest thing on it. */}
      <View style={[styles.amountCard, { backgroundColor: theme.surface }]}>
        <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>Amount</Text>
        <View style={styles.amountRow}>
          <Text style={[Type.display, { color: amount ? theme.text : theme.textTertiary }]}>₹</Text>
          <TextInput
            testID="amount"
            accessibilityLabel="Amount"
            value={amount}
            onChangeText={setAmount}
            placeholder="0"
            placeholderTextColor={theme.textTertiary}
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoFocus={!existing}
            maxLength={12}
            style={[
              Type.display,
              Numeric,
              styles.amountInput,
              NoFocusRing,
              { color: theme.text, lineHeight: undefined },
            ]}
          />
        </View>
      </View>

      <TextField
        testID="description"
        label="What was it for?"
        placeholder="Dinner at the beach shack"
        value={description}
        onChangeText={setDescription}
        autoCapitalize="sentences"
        returnKeyType="done"
        maxLength={100}
      />

      <View style={styles.group}>
        <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>
          {severalPaid ? 'Who paid? Tick everyone who did' : 'Who paid?'}
        </Text>
        <View style={styles.chips}>
          {members.map((member) => (
            <PersonChip
              key={member.userId}
              testID={`paid-by-${member.name}`}
              id={member.userId}
              name={member.name}
              label={member.userId === myId ? 'You' : member.name}
              selected={payerIds.includes(member.userId)}
              onPress={() => pressPayer(member.userId)}
            />
          ))}
        </View>
        {askAmounts ? (
          <PayerAmounts
            payers={payers}
            myId={myId}
            amounts={payerAmounts}
            onChangeAmount={(userId, text) =>
              setPayerAmounts((current) => ({ ...current, [userId]: text }))
            }
            totalPaise={amountPaise}
            plan={plan}
            hasInvalidAmount={hasInvalidAmount}
          />
        ) : null}
        {members.length > 1 ? (
          <View style={styles.inlineAction}>
            <Button
              testID="toggle-several-paid"
              title={severalPaid ? 'Only one person paid' : 'More than one person paid?'}
              variant="secondary"
              size="small"
              onPress={toggleSeveralPaid}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.group}>
        <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>Split between</Text>
        <View style={styles.chips}>
          {members.map((member) => (
            <PersonChip
              key={member.userId}
              testID={`split-${member.name}`}
              id={member.userId}
              name={member.name}
              label={member.userId === myId ? 'You' : member.name}
              selected={participantIds.includes(member.userId)}
              onPress={() => toggleParticipant(member.userId)}
            />
          ))}
        </View>
        <Text
          testID="split-summary"
          style={[
            Type.small,
            Numeric,
            { color: participantIds.length === 0 ? theme.negative : theme.textSecondary },
          ]}>
          {splitSummary(amountPaise, participantIds, everyoneIn)}
        </Text>
      </View>

      <View style={styles.group}>
        <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>When?</Text>
        <View style={[styles.date, { backgroundColor: theme.surface }]}>
          <DayStep
            testID="date-earlier"
            label="Earlier day"
            icon="chevronLeft"
            onPress={() => setSpentOn(shiftDays(spentOn, -1))}
          />
          <Text testID="date" style={[Type.bodyStrong, styles.dateLabel, { color: theme.text }]}>
            {formatDay(spentOn)}
          </Text>
          <DayStep
            testID="date-later"
            label="Later day"
            icon="chevronRight"
            disabled={isToday}
            onPress={() => setSpentOn(shiftDays(spentOn, 1))}
          />
        </View>
      </View>

      {problem ? <Notice message={problem} /> : null}

      <View style={styles.actions}>
        <Button
          testID="save"
          title={existing ? 'Save changes' : 'Add expense'}
          onPress={submit}
          loading={save.isPending}
          disabled={busy}
        />
        {existing && !confirmingDelete ? (
          <Button
            testID="delete"
            title="Delete this expense"
            icon="trash"
            variant="ghost"
            disabled={busy}
            onPress={() => setConfirmingDelete(true)}
          />
        ) : null}
      </View>

      {existing && confirmingDelete ? (
        <View style={styles.group}>
          <Notice message="Delete this expense for everyone on the trip? This cannot be undone." />
          <View style={styles.confirm}>
            <View style={styles.grow}>
              <Button
                testID="delete-cancel"
                title="Keep it"
                variant="secondary"
                disabled={busy}
                onPress={() => setConfirmingDelete(false)}
              />
            </View>
            <View style={styles.grow}>
              <Button
                testID="delete-confirm"
                title="Delete"
                icon="trash"
                variant="danger"
                loading={remove.isPending}
                onPress={deleteExpense}
              />
            </View>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

type DayStepProps = {
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID: string;
};

/** One of the two arrows that move the expense's date a day back or forward. */
function DayStep({ icon, label, onPress, disabled = false, testID }: DayStepProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dayStep,
        { backgroundColor: theme.fillOnSurface },
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}>
      <Icon name={icon} size={18} color={theme.text} />
    </Pressable>
  );
}

/** One line under the chips saying what each person will be charged. */
function splitSummary(amountPaise: number | null, participantIds: string[], everyoneIn: boolean) {
  if (participantIds.length === 0) return 'Pick at least one person.';
  if (participantIds.length === 1) return 'One person takes the whole amount.';
  const who = everyoneIn ? `Everyone, ${participantIds.length} people` : `${participantIds.length} people`;
  if (amountPaise === null) return `${who}, equal shares.`;
  const shares = splitEqually(amountPaise, participantIds).map((share) => share.sharePaise);
  const lowest = Math.min(...shares);
  const even = shares.every((share) => share === lowest);
  return `${who} · ${even ? '' : 'about '}${formatINR(lowest)} each`;
}

const styles = StyleSheet.create({
  amountCard: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.edge,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  amountInput: { flex: 1, minWidth: 0, paddingVertical: Spacing.xs },
  group: { gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  inlineAction: { alignSelf: 'flex-start' },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    borderRadius: Radius.pill,
  },
  dateLabel: { flex: 1, textAlign: 'center' },
  dayStep: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  actions: { gap: Spacing.sm },
  confirm: { flexDirection: 'row', gap: Spacing.md },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.35 },
});
