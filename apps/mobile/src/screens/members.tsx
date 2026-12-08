import type { TripMember } from '@repo/shared';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Avatar, AvatarPalette } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Group, Row } from '@/components/group';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/screen-state';
import { APP_NAME } from '@/constants/app';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { showError, showSuccess } from '@/lib/notify';
import { useCurrentUser } from '@/lib/auth';
import { useDecideMember, useTrip } from '@/lib/queries';

export function MembersScreen({ tripId }: { tripId: string }) {
  const theme = useTheme();
  const me = useCurrentUser();
  const trip = useTrip(tripId);
  const decide = useDecideMember(tripId);
  const [copied, setCopied] = useState(false);

  if (trip.isError && !trip.data) {
    return <ErrorState message={errorMessage(trip.error)} onRetry={() => trip.refetch()} />;
  }
  if (!trip.data) return <LoadingState />;

  const { code, name, members, pendingRequests, myRole } = trip.data;

  async function copyCode() {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    showSuccess(`Code ${code} copied`);
    setTimeout(() => setCopied(false), 2000);
  }

  function shareCode() {
    // The code sits on a line of its own, so a friend can long-press it in
    // WhatsApp or Messages and copy exactly the code. The app's Paste button
    // also finds it if they copy the whole message.
    const message = [
      `Join my trip “${name}” on ${APP_NAME}.`,
      '',
      'Trip code:',
      code,
      '',
      `Open ${APP_NAME}, tap “Join with code” and paste it.`,
    ].join('\n');
    // Dismissing the share sheet is not an error worth reporting.
    Share.share({ message }).catch(() => {});
  }

  function respond(member: TripMember, action: 'approve' | 'reject') {
    decide.mutate(
      { userId: member.userId, action },
      {
        onSuccess: () =>
          showSuccess(
            action === 'approve' ? `${member.name} joined the trip` : `${member.name} was declined`,
          ),
        onError: (error) => showError(errorMessage(error)),
      },
    );
  }

  return (
    <AvatarPalette people={[...members, ...pendingRequests]}>
    <Screen onReload={() => trip.refetch()} refreshFailed={trip.isError}>
      <View style={[styles.hero, { backgroundColor: theme.ink }]}>
        <Text style={[Type.smallStrong, { color: theme.onInkMuted }]}>Trip code</Text>
        {/* Tapping the code copies it. */}
        <Pressable
          testID="trip-code"
          accessibilityRole="button"
          accessibilityLabel={`Trip code ${code.split('').join(' ')}. Tap to copy`}
          onPress={() => void copyCode()}
          style={({ pressed }) => [styles.codeRow, pressed ? styles.pressed : null]}>
          <Text selectable style={[styles.code, { color: theme.accent }]}>
            {code}
          </Text>
          <Icon name={copied ? 'check' : 'copy'} size={22} color={theme.onInkMuted} />
        </Pressable>
        <Text style={[Type.small, { color: theme.onInkMuted }]}>
          Friends tap “Join with code” and enter this.{' '}
          {myRole === 'owner'
            ? 'Each request lands here for you to approve.'
            : 'The person who created the trip lets each one in.'}
        </Text>
        <View style={styles.buttons}>
          <View style={styles.grow}>
            <Button
              testID="copy-code"
              title={copied ? 'Copied' : 'Copy'}
              icon={copied ? 'check' : 'copy'}
              variant="onInk"
              size="medium"
              onPress={copyCode}
            />
          </View>
          {process.env.EXPO_OS !== 'web' ? (
            <View style={styles.grow}>
              <Button
                testID="share-code"
                title="Share"
                icon="share"
                size="medium"
                onPress={shareCode}
              />
            </View>
          ) : null}
        </View>
      </View>

      {pendingRequests.length > 0 ? (
        <View style={styles.section}>
          <Group title="Waiting to join" dividerInset={68}>
            {pendingRequests.map((member) => {
              const busy = decide.isPending && decide.variables?.userId === member.userId;
              return (
                <Row
                  key={member.userId}
                  testID={`request-${member.name}`}
                  leading={<Avatar id={member.userId} name={member.name} />}
                  title={member.name}
                  trailing={
                    <View style={styles.decision}>
                      <Button
                        testID={`reject-${member.name}`}
                        title="Decline"
                        variant="secondary"
                        size="small"
                        disabled={busy}
                        onPress={() => respond(member, 'reject')}
                      />
                      <Button
                        testID={`approve-${member.name}`}
                        title="Approve"
                        size="small"
                        loading={busy && decide.variables?.action === 'approve'}
                        disabled={busy}
                        onPress={() => respond(member, 'approve')}
                      />
                    </View>
                  }
                />
              );
            })}
          </Group>
        </View>
      ) : null}

      <Group
        title={members.length === 1 ? '1 person on this trip' : `${members.length} people on this trip`}
        dividerInset={68}>
        {members.map((member) => (
          <Row
            key={member.userId}
            testID={`member-${member.name}`}
            leading={<Avatar id={member.userId} name={member.name} />}
            title={member.userId === me.id ? `${member.name} (you)` : member.name}
            trailing={member.role === 'owner' ? <Badge label="Organiser" /> : undefined}
          />
        ))}
      </Group>
    </Screen>
    </AvatarPalette>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.xl, gap: Spacing.sm, borderRadius: Radius.hero, borderCurve: 'continuous' },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, alignSelf: 'flex-start' },
  code: { fontSize: 40, lineHeight: 48, fontWeight: '700', letterSpacing: 8 },
  pressed: { opacity: 0.7 },
  buttons: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.md },
  grow: { flex: 1 },
  section: { gap: Spacing.md },
  decision: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
});
