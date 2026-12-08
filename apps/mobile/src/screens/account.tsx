import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth, useCurrentUser } from '@/lib/auth';

export function AccountScreen() {
  const theme = useTheme();
  const user = useCurrentUser();
  const { signOut } = useAuth();

  return (
    <Screen>
      <View style={styles.identity}>
        <Avatar id={user.id} name={user.name} size={88} />
        <View style={styles.names}>
          <Text selectable style={[Type.title, styles.center, { color: theme.text }]}>
            {user.name}
          </Text>
          <Text selectable style={[Type.body, styles.center, { color: theme.textSecondary }]}>
            {user.email}
          </Text>
        </View>
      </View>
      <Button testID="log-out" title="Log out" icon="logout" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', gap: Spacing.lg, paddingVertical: Spacing.xl },
  names: { gap: Spacing.xs },
  center: { textAlign: 'center' },
});
