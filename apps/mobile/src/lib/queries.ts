// Every call the app makes to the API, as React Query hooks.
import type {
  AuthResponse,
  CreateTripInput,
  Expense,
  ExpenseInput,
  JoinResponse,
  JoinTripInput,
  LoginInput,
  MemberDecisionInput,
  RegisterInput,
  TripBalances,
  TripDetail,
  TripSummary,
} from '@repo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

// Friends add expenses from their own phones, so open screens re-check regularly.
const LIVE_REFRESH_MS = 15_000;

const keys = {
  trips: ['trips'] as const,
  trip: (tripId: string) => ['trips', tripId] as const,
  expenses: (tripId: string) => ['trips', tripId, 'expenses'] as const,
  balances: (tripId: string) => ['trips', tripId, 'balances'] as const,
};

export function useLogin() {
  return useMutation({
    mutationFn: (body: LoginInput) => api<AuthResponse>('/auth/login', { method: 'POST', body }),
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (body: RegisterInput) =>
      api<AuthResponse>('/auth/register', { method: 'POST', body }),
  });
}

export function useTrips() {
  return useQuery({
    queryKey: keys.trips,
    queryFn: () => api<TripSummary[]>('/trips'),
    refetchInterval: LIVE_REFRESH_MS,
  });
}

export function useTrip(tripId: string) {
  return useQuery({
    queryKey: keys.trip(tripId),
    queryFn: () => api<TripDetail>(`/trips/${tripId}`),
    refetchInterval: LIVE_REFRESH_MS,
  });
}

export function useExpenses(tripId: string) {
  return useQuery({
    queryKey: keys.expenses(tripId),
    queryFn: () => api<Expense[]>(`/trips/${tripId}/expenses`),
    refetchInterval: LIVE_REFRESH_MS,
  });
}

export function useBalances(tripId: string) {
  return useQuery({
    queryKey: keys.balances(tripId),
    queryFn: () => api<TripBalances>(`/trips/${tripId}/balances`),
    refetchInterval: LIVE_REFRESH_MS,
  });
}

/** After any change, everything under "trips" is re-fetched so totals never go stale. */
function useRefreshTrips() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.trips });
}

export function useCreateTrip() {
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (body: CreateTripInput) => api<TripDetail>('/trips', { method: 'POST', body }),
    onSuccess: refresh,
  });
}

export function useJoinTrip() {
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (body: JoinTripInput) => api<JoinResponse>('/trips/join', { method: 'POST', body }),
    onSuccess: refresh,
  });
}

export function useDecideMember(tripId: string) {
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: ({ userId, action }: MemberDecisionInput & { userId: string }) =>
      api<TripDetail>(`/trips/${tripId}/members/${userId}`, { method: 'POST', body: { action } }),
    onSuccess: refresh,
  });
}

/** Adds a new expense, or changes the given one. */
export function useSaveExpense(tripId: string, expenseId?: string) {
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (body: ExpenseInput) =>
      expenseId
        ? api<Expense>(`/trips/${tripId}/expenses/${expenseId}`, { method: 'PUT', body })
        : api<Expense>(`/trips/${tripId}/expenses`, { method: 'POST', body }),
    onSuccess: refresh,
  });
}

export function useDeleteExpense(tripId: string) {
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (expenseId: string) =>
      api<null>(`/trips/${tripId}/expenses/${expenseId}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}
