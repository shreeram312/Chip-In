import { useLocalSearchParams } from 'expo-router';

import { MembersScreen } from '@/screens/members';

export default function MembersRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <MembersScreen tripId={tripId} />;
}
