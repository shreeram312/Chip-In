import { useLocalSearchParams } from 'expo-router';

import { TripScreen } from '@/screens/trip';

export default function TripRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <TripScreen tripId={tripId} />;
}
