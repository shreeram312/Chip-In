import { loginSchema } from '@repo/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { APP_NAME } from '@/constants/app';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLogin } from '@/lib/queries';

export function LoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { signIn } = useAuth();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check your details');
      return;
    }
    setProblem(null);
    login.mutate(parsed.data, {
      onSuccess: signIn,
      onError: (error) => setProblem(errorMessage(error)),
    });
  }

  return (
    <Screen headerless>
      <View style={styles.brand}>
        <BrandMark />
        <View style={styles.words}>
          <Text accessibilityRole="header" style={[Type.display, { color: theme.text }]}>
            {APP_NAME}
          </Text>
          <Text style={[Type.body, { color: theme.textSecondary }]}>
            Everyone adds what they paid. At the end you all know exactly who owes whom.
          </Text>
        </View>
      </View>

      <View style={styles.form}>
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
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        {problem ? <Notice message={problem} /> : null}
      </View>

      <View style={styles.actions}>
        <Button testID="submit" title="Log in" onPress={submit} loading={login.isPending} />
        <Button
          testID="go-register"
          title="New here? Create an account"
          variant="secondary"
          onPress={() => router.push('/register')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { gap: Spacing.xl, paddingTop: Spacing.xxl },
  words: { gap: Spacing.sm },
  form: { gap: Spacing.lg },
  actions: { gap: Spacing.sm },
});
