import { Stack } from 'expo-router';

import { AvatarPalette } from '@/components/avatar';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/screen-state';
import { useCloseScreen } from '@/hooks/use-close-screen';
import { errorMessage } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth';
import { useExpenses, useTrip } from '@/lib/queries';
import { ExpenseDetails } from '@/screens/expense/expense-details';
import { ExpenseForm } from '@/screens/expense/expense-form';

type Props = {
  tripId: string;
  /** Set when opening an existing expense; missing when adding a new one. */
  expenseId?: string;
};

export function ExpenseScreen({ tripId, expenseId }: Props) {
  const close = useCloseScreen({ pathname: '/trips/[tripId]', params: { tripId } });
  const me = useCurrentUser();
  const trip = useTrip(tripId);
  const expenses = useExpenses(tripId);

  const failed = [trip, expenses].find((query) => query.isError && !query.data);
  if (failed) {
    return (
      <ErrorState
        message={errorMessage(failed.error)}
        onRetry={() => {
          void trip.refetch();
          void expenses.refetch();
        }}
      />
    );
  }
  if (!trip.data || !expenses.data) return <LoadingState />;

  const existing = expenseId ? expenses.data.find((e) => e.id === expenseId) : undefined;
  if (expenseId && !existing) {
    return (
      <Screen>
        <EmptyState icon="receipt" title="This expense is gone" hint="Someone removed it from the trip." />
        <Button title="Back to the trip" variant="secondary" onPress={close} />
      </Screen>
    );
  }

  // Whoever added it, anyone who paid towards it, and the trip owner may change an expense.
  const canEdit =
    !existing ||
    trip.data.myRole === 'owner' ||
    existing.createdById === me.id ||
    existing.payments.some((payment) => payment.userId === me.id);

  return (
    <AvatarPalette ids={trip.data.members.map((m) => m.userId)}>
      <Stack.Screen
        options={{ title: !existing ? 'Add expense' : canEdit ? 'Edit expense' : 'Expense' }}
      />
      {canEdit ? (
        <ExpenseForm
          key={existing?.id ?? 'new'}
          tripId={tripId}
          members={trip.data.members}
          myId={me.id}
          existing={existing}
        />
      ) : (
        <ExpenseDetails expense={existing!} members={trip.data.members} myId={me.id} />
      )}
    </AvatarPalette>
  );
}
