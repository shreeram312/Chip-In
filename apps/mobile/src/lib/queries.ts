// Every call the app makes to the API, as React Query hooks.
import type {
  AuthResponse,
  AvatarInput,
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
  User,
} from '@repo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

// How data is kept fresh:
// - Everything read from the server is cached, so going back to a screen shows
//   it at once and re-checks in the background.
// - Every write invalidates the cached trip data, so nothing stale survives a change.
// - Open screens also re-check on a timer, because friends add expenses from
//   their own phones.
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

/** Saves a new avatar. Trips are re-fetched so friends lists show the new face too. */
export function useChangeAvatar() {
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (body: AvatarInput) => api<User>('/auth/me/avatar', { method: 'PUT', body }),
    onSuccess: refresh,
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
  const queryClient = useQueryClient();
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (body: CreateTripInput) => api<TripDetail>('/trips', { method: 'POST', body }),
    onSuccess: (trip) => {
      // The server already sent the new trip back, so its screen opens without a wait.
      queryClient.setQueryData(keys.trip(trip.id), trip);
      return refresh();
    },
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
  const queryClient = useQueryClient();
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: ({ userId, action }: MemberDecisionInput & { userId: string }) =>
      api<TripDetail>(`/trips/${tripId}/members/${userId}`, { method: 'POST', body: { action } }),
    onSuccess: (trip) => {
      // The reply is the updated trip, so the people list changes at once.
      queryClient.setQueryData(keys.trip(tripId), trip);
      return refresh();
    },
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

/** Sets the trip's cover photo, or removes it when given null. */
export function useSetTripPhoto(tripId: string) {
  const queryClient = useQueryClient();
  const refresh = useRefreshTrips();
  return useMutation({
    mutationFn: (imageBase64: string | null) =>
      imageBase64
        ? api<TripDetail>(`/trips/${tripId}/photo`, { method: 'PUT', body: { imageBase64 } })
        : api<TripDetail>(`/trips/${tripId}/photo`, { method: 'DELETE' }),
    onSuccess: (trip) => {
      queryClient.setQueryData(keys.trip(tripId), trip);
      return refresh();
    },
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
