import type { Expense } from '@repo/shared';
import { Stack } from 'expo-router';
import { useState } from 'react';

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

  // Once an expense has been opened it stays on screen, even if it then drops
  // out of the trip's list. That happens the moment you delete it, just before
  // this screen closes; without this the form would be swapped for "this
  // expense is gone" and the screen would never close.
  const [opened, setOpened] = useState<Expense | undefined>(undefined);
  const listed = expenseId ? expenses.data?.find((e) => e.id === expenseId) : undefined;
  if (listed && listed !== opened) setOpened(listed);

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

  const existing = listed ?? opened;
  // Opened from a notification, the expense can be newer than the cached list.
  // Wait for the list to refresh before deciding that it does not exist.
  if (expenseId && !existing && expenses.isFetching) return <LoadingState />;
  // It was already gone when this screen opened (someone else removed it).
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
    <AvatarPalette people={trip.data.members}>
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
        <ExpenseDetails
          expense={existing!}
          members={trip.data.members}
          myId={me.id}
          onReload={() => Promise.all([trip.refetch(), expenses.refetch()])}
        />
      )}
    </AvatarPalette>
  );
}
