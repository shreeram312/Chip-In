import { useLocalSearchParams } from 'expo-router';

import { ExpenseScreen } from '@/screens/expense';

export default function ExpenseRoute() {
  // expenseId is only present when opening an existing expense.
  const { tripId, expenseId } = useLocalSearchParams<{ tripId: string; expenseId?: string }>();
  return <ExpenseScreen tripId={tripId} expenseId={expenseId} />;
}
