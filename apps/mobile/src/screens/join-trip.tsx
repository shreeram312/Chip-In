import { extractTripCode, joinTripSchema, TRIP_CODE_LENGTH, type JoinResponse } from '@repo/shared';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/screen-state';
import { TextField } from '@/components/text-field';
import { Spacing, Type } from '@/constants/theme';
import { useCloseScreen } from '@/hooks/use-close-screen';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { showError } from '@/lib/notify';
import { useJoinTrip } from '@/lib/queries';

export function JoinTripScreen() {
  const theme = useTheme();
  const close = useCloseScreen('/');
  const joinTrip = useJoinTrip();
  const [code, setCode] = useState('');
  const [requested, setRequested] = useState<JoinResponse | null>(null);

  /** Pasting the whole invitation message keeps just the code from it. */
  function changeCode(text: string) {
    if (text.length > TRIP_CODE_LENGTH) {
      setCode(extractTripCode(text) ?? text.toUpperCase().slice(0, TRIP_CODE_LENGTH));
    } else {
      setCode(text.toUpperCase());
    }
  }

  async function pasteCode() {
    const copied = await Clipboard.getStringAsync().catch(() => '');
    const found = extractTripCode(copied);
    if (found) setCode(found);
    else showError("There's no trip code on your clipboard. Copy it from your friend's message first");
  }

  function submit() {
    const parsed = joinTripSchema.safeParse({ code });
    if (!parsed.success) {
      showError(parsed.error.issues[0]?.message ?? 'Check the code');
      return;
    }
    joinTrip.mutate(parsed.data, {
      onSuccess: setRequested,
      onError: (error) => showError(errorMessage(error)),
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
          Paste or type the {TRIP_CODE_LENGTH}-character code they sent you. They approve you, and the
          trip opens.
        </Text>
      </View>
      <View style={styles.form}>
        <TextField
          testID="trip-code"
          label="Trip code"
          placeholder="ABC234"
          value={code}
          onChangeText={changeCode}
          autoFocus
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          style={styles.code}
        />
        <View style={styles.paste}>
          <Button
            testID="paste-code"
            title="Paste code"
            icon="paste"
            variant="secondary"
            size="small"
            onPress={() => void pasteCode()}
          />
        </View>
      </View>
      <Button testID="submit" title="Ask to join" onPress={submit} loading={joinTrip.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: Spacing.sm },
  form: { gap: Spacing.md },
  paste: { alignSelf: 'flex-start' },
  code: { fontSize: 24, fontWeight: '700', letterSpacing: 6 },
});
