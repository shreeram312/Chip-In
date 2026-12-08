import { joinTripSchema, TRIP_CODE_LENGTH, type JoinResponse } from '@repo/shared';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/screen-state';
import { TextField } from '@/components/text-field';
import { Spacing, Type } from '@/constants/theme';
import { useCloseScreen } from '@/hooks/use-close-screen';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useJoinTrip } from '@/lib/queries';

export function JoinTripScreen() {
  const theme = useTheme();
  const close = useCloseScreen('/');
  const joinTrip = useJoinTrip();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [requested, setRequested] = useState<JoinResponse | null>(null);

  function submit() {
    const parsed = joinTripSchema.safeParse({ code });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check the code');
      return;
    }
    setProblem(null);
    joinTrip.mutate(parsed.data, {
      onSuccess: setRequested,
      onError: (error) => setProblem(errorMessage(error)),
    });
  }

  if (requested) {
    return (
      <Screen>
        <EmptyState
          icon="check"
          title="Request sent"
          hint={`“${requested.tripName}” will open up as soon as the person who created it lets you in.`}
        />
        <Button testID="done" title="Back to your trips" variant="secondary" onPress={close} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.intro}>
        <Text style={[Type.title, { color: theme.text }]}>Got a code from a friend?</Text>
        <Text style={[Type.body, { color: theme.textSecondary }]}>
          Enter the {TRIP_CODE_LENGTH} characters they sent you. They approve you, and the trip opens.
        </Text>
      </View>
      <View style={styles.form}>
        <TextField
          testID="trip-code"
          label="Trip code"
          placeholder="ABC234"
          value={code}
          onChangeText={(text) => setCode(text.toUpperCase())}
          autoFocus
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={TRIP_CODE_LENGTH}
          returnKeyType="done"
          onSubmitEditing={submit}
          style={styles.code}
        />
        {problem ? <Notice message={problem} /> : null}
      </View>
      <Button testID="submit" title="Ask to join" onPress={submit} loading={joinTrip.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: Spacing.sm },
  form: { gap: Spacing.lg },
  code: { fontSize: 24, fontWeight: '700', letterSpacing: 6 },
});
