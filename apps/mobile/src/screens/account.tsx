import type { AvatarLook, User } from '@repo/shared';
import Constants from 'expo-constants';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Spacing, Type } from '@/constants/theme';
import { describeAppVersion } from '@/hooks/use-app-updates';
import { useTheme } from '@/hooks/use-theme';
import { api, errorMessage } from '@/lib/api';
import { showError } from '@/lib/notify';
import { useAuth, useCurrentUser } from '@/lib/auth';
import { DEFAULT_AVATAR_LOOK, randomAvatarSeed } from '@/lib/avatar-art';
import { useChangeAvatar } from '@/lib/queries';
import { useThemePreference } from '@/lib/theme-preference';

type AvatarChoice = { avatarSeed: string; avatarLook: AvatarLook };

export function AccountScreen() {
  const theme = useTheme();
  const user = useCurrentUser();
  const { signOut, updateUser } = useAuth();
  const changeAvatar = useChangeAvatar();
  const { preference, setPreference } = useThemePreference();
  // A change shows the moment it is made, while it is being saved.
  const [preview, setPreview] = useState<AvatarChoice | null>(null);

  const saved: AvatarChoice = {
    avatarSeed: user.avatarSeed,
    avatarLook: user.avatarLook ?? DEFAULT_AVATAR_LOOK,
  };
  const shown = preview ?? saved;

  function change(next: AvatarChoice) {
    setPreview(next);
    changeAvatar.mutate(next, {
      onSuccess: updateUser,
      // Saving failed, so go back to the avatar everyone else still sees.
      onError: (error) => showError(errorMessage(error)),
      onSettled: () => setPreview(null),
    });
  }

  return (
    // Pulling down picks up changes made on another phone, such as a new avatar.
    <Screen onReload={() => api<User>('/auth/me').then(updateUser)}>
      <View style={styles.identity}>
        <Avatar
          id={user.id}
          name={user.name}
          seed={shown.avatarSeed}
          look={shown.avatarLook}
          size={120}
        />
        <View style={styles.names}>
          <Text selectable style={[Type.title, styles.center, { color: theme.text }]}>
            {user.name}
          </Text>
          <Text selectable style={[Type.body, styles.center, { color: theme.textSecondary }]}>
            {user.email}
          </Text>
        </View>
      </View>

      <View style={styles.avatarControls}>
        <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>Your avatar</Text>
        <Segmented
          value={shown.avatarLook}
          onChange={(avatarLook) => change({ ...shown, avatarLook })}
          options={[
            { value: 'man', label: 'Male' },
            { value: 'woman', label: 'Female' },
          ]}
        />
        <Button
          testID="shuffle-avatar"
          title="Shuffle for a new face"
          variant="secondary"
          size="medium"
          loading={changeAvatar.isPending}
          onPress={() => change({ ...shown, avatarSeed: randomAvatarSeed() })}
        />
      </View>

      <View style={styles.avatarControls}>
        <Text style={[Type.smallStrong, { color: theme.textSecondary }]}>Appearance</Text>
        <Segmented
          value={preference}
          onChange={setPreference}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <Text style={[Type.small, { color: theme.textSecondary }]}>
          System follows your phone&apos;s light or dark setting.
        </Text>
      </View>

      <Button testID="log-out" title="Log out" icon="logout" variant="secondary" onPress={signOut} />

      {/* Which version this phone runs, so it is easy to tell whether an update arrived. */}
      <Text testID="app-version" selectable style={[Type.small, styles.center, { color: theme.textTertiary }]}>
        {describeAppVersion(Constants.expoConfig?.version)}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', gap: Spacing.lg, paddingTop: Spacing.xl },
  names: { gap: Spacing.xs },
  center: { textAlign: 'center' },
  avatarControls: { gap: Spacing.md },
});
