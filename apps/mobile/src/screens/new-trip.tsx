import { createTripSchema } from '@repo/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useCreateTrip } from '@/lib/queries';

export function NewTripScreen() {
  const theme = useTheme();
  const router = useRouter();
  const createTrip = useCreateTrip();
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const parsed = createTripSchema.safeParse({ name });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check the name');
      return;
    }
    setProblem(null);
    createTrip.mutate(parsed.data, {
      // Replace this form with the new trip, so Back returns to the list.
      onSuccess: (trip) =>
        router.replace({ pathname: '/trips/[tripId]', params: { tripId: trip.id } }),
      onError: (error) => setProblem(errorMessage(error)),
    });
  }

  return (
    <Screen>
      <View style={styles.intro}>
        <Text style={[Type.title, { color: theme.text }]}>Where are you all going?</Text>
        <Text style={[Type.body, { color: theme.textSecondary }]}>
          You will get a code to share. Friends join with it, and you let each one in.
        </Text>
      </View>
      <View style={styles.form}>
        <TextField
          testID="trip-name"
          label="Trip name"
          placeholder="Konkan, December"
          value={name}
          onChangeText={setName}
          autoFocus
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        {problem ? <Notice message={problem} /> : null}
      </View>
      <Button testID="submit" title="Create trip" onPress={submit} loading={createTrip.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: Spacing.sm },
  form: { gap: Spacing.lg },
});
