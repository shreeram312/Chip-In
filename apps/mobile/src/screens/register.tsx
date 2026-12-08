import { registerSchema, type AvatarLook } from '@repo/shared';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useRegister } from '@/lib/queries';

export function RegisterScreen() {
  const { signIn } = useAuth();
  const register = useRegister();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarLook, setAvatarLook] = useState<AvatarLook>('man');
  const [problem, setProblem] = useState<string | null>(null);
  const theme = useTheme();

  function submit() {
    const parsed = registerSchema.safeParse({ name, email, password, avatarLook });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check your details');
      return;
    }
    setProblem(null);
    register.mutate(parsed.data, {
      onSuccess: signIn,
      onError: (error) => setProblem(errorMessage(error)),
    });
  }

  return (
    <Screen>
      <View style={styles.form}>
        <TextField
          testID="name"
          label="Your name"
          placeholder="What your friends call you"
          value={name}
          onChangeText={setName}
          autoComplete="name"
          autoCapitalize="words"
          returnKeyType="next"
        />
        <TextField
          testID="email"
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          returnKeyType="next"
        />
        <TextField
          testID="password"
          label="Password"
          placeholder="At least 6 characters"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <View style={styles.choice}>
          <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>Your avatar</Text>
          <Segmented
            value={avatarLook}
            onChange={setAvatarLook}
            options={[
              { value: 'man', label: 'Male' },
              { value: 'woman', label: 'Female' },
            ]}
          />
          <Text style={[Type.small, { color: theme.textSecondary }]}>
            You get a random face your friends will see. You can change it any time.
          </Text>
        </View>
        {problem ? <Notice message={problem} /> : null}
      </View>
      <Button testID="submit" title="Create account" onPress={submit} loading={register.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.lg },
  choice: { gap: Spacing.sm },
});
