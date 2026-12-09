import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { listenForPushes, registerForPush } from '@/lib/push';

/**
 * Hooks the logged-in person up to push notifications: registers this phone,
 * refreshes what is on screen when a notification arrives, and opens the
 * trip when one is tapped.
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
      onTapped: (data) => {
        void refresh();
        // A new expense or being let in: open the trip.
        router.push({ pathname: '/trips/[tripId]', params: { tripId: data.tripId } });
        // A join request: go on to the People screen, where it can be approved.
        if (data.type === 'join-request') {
          router.push({ pathname: '/trips/[tripId]/members', params: { tripId: data.tripId } });
        }
      },
    });
  }, [userId, ready, router, queryClient]);
}
