import { formatINR, type TripSummary } from '@repo/shared';
import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/screen-state';
import { Numeric, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth';
import { useTrips } from '@/lib/queries';

export function TripsScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const trips = useTrips();

  const accountButton = (
    <Pressable
      testID="open-account"
      accessibilityRole="button"
      accessibilityLabel="Your account"
      hitSlop={8}
      onPress={() => router.push('/account')}
      style={({ pressed }) => (pressed ? styles.pressed : null)}>
      <Avatar
        id={user.id}
        name={user.name}
        seed={user.avatarSeed}
        look={user.avatarLook}
        size={32}
      />
    </Pressable>
  );

  if (trips.isError && !trips.data) {
    return <ErrorState message={errorMessage(trips.error)} onRetry={() => trips.refetch()} />;
  }
  if (!trips.data) return <LoadingState />;

  return (
    <>
      <Stack.Screen options={{ headerRight: () => accountButton }} />
      <Screen
        onReload={() => trips.refetch()}
        refreshFailed={trips.isError}
        footer={
          <>
            <View style={styles.grow}>
              <Button
                testID="join-trip"
                title="Join with code"
                variant="secondary"
                onPress={() => router.push('/join-trip')}
              />
            </View>
            <View style={styles.grow}>
              <Button testID="new-trip" title="New trip" icon="plus" onPress={() => router.push('/new-trip')} />
            </View>
          </>
        }>
        {trips.data.length === 0 ? (
          <EmptyState
            icon="trip"
            title="No trips yet"
            hint="Start one and share its code with your friends, or join theirs with the code they send you."
          />
        ) : (
          <View style={styles.list}>
            {trips.data.map((trip) => (
              <TripCard key={trip.id} trip={trip} />
            ))}
          </View>
        )}
      </Screen>
    </>
  );
}

function TripCard({ trip }: { trip: TripSummary }) {
  const theme = useTheme();
  const router = useRouter();

  // Not in yet: say where the request stands, and offer nothing to tap.
  if (trip.myStatus !== 'approved') {
    const declined = trip.myStatus === 'rejected';
    return (
      <View style={[styles.card, { backgroundColor: theme.fill }]}>
        <View style={styles.cardTop}>
          <View style={[styles.iconTile, { backgroundColor: theme.surface }]}>
            <Icon name={declined ? 'alert' : 'clock'} size={22} color={theme.textSecondary} />
          </View>
          <View style={styles.grow}>
            <Text numberOfLines={1} style={[Type.bodyStrong, { color: theme.text }]}>
              {trip.name}
            </Text>
            <Text style={[Type.small, { color: declined ? theme.negative : theme.textSecondary }]}>
              {declined
                ? `${trip.ownerName} declined your request`
                : `Waiting for ${trip.ownerName} to let you in`}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const people = trip.memberCount === 1 ? 'Just you so far' : `${trip.memberCount} people`;
  return (
    <Pressable
      testID={`trip-${trip.name}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/trips/[tripId]', params: { tripId: trip.id } })}
      style={({ pressed }) => [
        styles.card,
        trip.photoUrl ? styles.cardWithPhoto : null,
        { backgroundColor: pressed ? theme.fillOnSurface : theme.surface },
      ]}>
      {/* The trip's cover photo runs edge to edge across the top of its card. */}
      {trip.photoUrl ? (
        <Image
          source={{ uri: trip.photoUrl }}
          style={styles.cover}
          contentFit="cover"
          transition={200}
          accessibilityLabel={`${trip.name} cover photo`}
        />
      ) : null}
      <View style={styles.cardTop}>
        {trip.photoUrl ? null : (
          <View style={[styles.iconTile, { backgroundColor: theme.accentSoft }]}>
            <Icon name="trip" size={22} color={theme.text} />
          </View>
        )}
        <View style={styles.grow}>
          <Text numberOfLines={1} style={[Type.bodyStrong, { color: theme.text }]}>
            {trip.name}
          </Text>
          <Text style={[Type.small, { color: theme.textSecondary }]}>{people}</Text>
        </View>
        {trip.pendingCount > 0 ? (
          <Badge
            tone="accent"
            label={trip.pendingCount === 1 ? '1 request' : `${trip.pendingCount} requests`}
          />
        ) : (
          <Icon name="chevronRight" size={18} color={theme.textTertiary} />
        )}
      </View>
      <View style={styles.cardBottom}>
        <Text style={[Type.title, Numeric, { color: theme.text }]}>{formatINR(trip.totalPaise)}</Text>
        <Text style={[Type.small, { color: theme.textSecondary }]}>spent so far</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  card: {
    gap: Spacing.lg,
    padding: Spacing.edge,
    borderRadius: Radius.group,
    borderCurve: 'continuous',
  },
  // With a cover photo, the photo reaches the card's edges and the rest stays padded.
  cardWithPhoto: { paddingTop: 0, overflow: 'hidden' },
  cover: {
    aspectRatio: 2.6,
    marginHorizontal: -Spacing.edge,
    marginBottom: -Spacing.xs,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  cardBottom: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm },
  iconTile: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
});
