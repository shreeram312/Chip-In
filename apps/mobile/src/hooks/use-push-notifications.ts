import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { listenForPushes, registerForPush } from '@/lib/push';

/**
 * Hooks the logged-in person up to push notifications: registers this phone,
 * refreshes what is on screen when a notification arrives, and opens the
 * expense when one is tapped.
 *
 * @param userId The logged-in person, or null when logged out.
 * @param ready  True once the app's screens are showing and can be navigated.
 */
export function usePushNotifications(userId: string | null, ready: boolean) {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (userId) void registerForPush();
  }, [userId]);

  useEffect(() => {
    if (!userId || !ready) return;
    // A notification means the trip changed, so what is cached is out of date.
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['trips'] });

    return listenForPushes({
      onReceived: () => void refresh(),
      onTapped: ({ tripId, expenseId }) => {
        void refresh();
        // The trip goes underneath, so Back from the expense lands on the trip.
        router.push({ pathname: '/trips/[tripId]', params: { tripId } });
        router.push({ pathname: '/trips/[tripId]/expense', params: { tripId, expenseId } });
      },
    });
  }, [userId, ready, router, queryClient]);
}
