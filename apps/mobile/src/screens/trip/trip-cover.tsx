import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Icon } from '@/components/icon';
import { MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { showError, showSuccess } from '@/lib/notify';
import { pickCoverPhoto } from '@/lib/pick-photo';
import { useSetTripPhoto } from '@/lib/queries';

type Props = {
  tripId: string;
  photoUrl: string | null;
  /** Only the person who created the trip can change its photo. */
  canEdit: boolean;
};

/** A cover photo is this many times wider than it is tall. */
const COVER_RATIO = 2.2;

/** "#F5F2EC" -> "rgba(245, 242, 236, 0)": the same colour, fully see-through. */
function transparentOf(hex: string): string {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, 0)`;
}

/**
 * The trip's cover photo: a short banner across the full width of the screen
 * that fades into the page, with the trip's summary card drawn over its lower
 * edge. The trip's creator can add, change or remove it.
 */
export function TripCover({ tripId, photoUrl, canEdit }: Props) {
  const theme = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // Edge to edge on a phone; on a wide screen, no wider than the page plus its margins.
  const coverWidth = Math.min(screenWidth, MaxContentWidth + Spacing.edge * 2);
  const setPhoto = useSetTripPhoto(tripId);
  // The picked photo shows straight away, while it uploads.
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? photoUrl;
  const busy = setPhoto.isPending;

  async function choosePhoto() {
    let picked;
    try {
      picked = await pickCoverPhoto();
    } catch {
      showError('That photo could not be opened. Try another one');
      return;
    }
    if (!picked) return;
    setPreview(picked.uri);
    setPhoto.mutate(picked.base64, {
      onSuccess: () => showSuccess('Cover photo updated'),
      onError: (error) => showError(errorMessage(error)),
      onSettled: () => setPreview(null),
    });
  }

  function removePhoto() {
    setPhoto.mutate(null, {
      onSuccess: () => showSuccess('Cover photo removed'),
      onError: (error) => showError(errorMessage(error)),
    });
  }

  function edit() {
    // The web version has no native menu; there, editing just picks a new photo.
    if (process.env.EXPO_OS === 'web') {
      void choosePhoto();
      return;
    }
    Alert.alert('Cover photo', undefined, [
      { text: 'Change photo', onPress: () => void choosePhoto() },
      { text: 'Remove photo', style: 'destructive', onPress: removePhoto },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  if (!shown) {
    if (!canEdit) return null;
    return (
      <Pressable
        testID="add-cover-photo"
        accessibilityRole="button"
        accessibilityLabel="Add a cover photo"
        disabled={busy}
        onPress={() => void choosePhoto()}
        style={({ pressed }) => [
          styles.empty,
          { borderColor: theme.outline, backgroundColor: pressed ? theme.fill : 'transparent' },
        ]}>
        <Icon name="photo" size={22} color={theme.textSecondary} />
        <Text style={[Type.bodyStrong, { color: theme.textSecondary }]}>Add a cover photo</Text>
      </Pressable>
    );
  }

  return (
    <View
      testID="trip-cover"
      style={[
        styles.cover,
        { width: coverWidth, height: coverWidth / COVER_RATIO, backgroundColor: theme.fill },
      ]}>
      <Image
        source={{ uri: shown }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={200}
        accessibilityLabel="Trip cover photo"
      />
      {/* The bottom of the photo fades into the page, under the summary card. */}
      <View
        pointerEvents="none"
        style={[
          styles.fade,
          {
            experimental_backgroundImage: `linear-gradient(to bottom, ${transparentOf(theme.canvas)} 0%, ${theme.canvas} 100%)`,
          },
        ]}
      />
      {busy ? (
        <View style={styles.uploading}>
          <ActivityIndicator color="#FFFFFF" />
        </View>
      ) : null}
      {canEdit && !busy ? (
        <Pressable
          testID="edit-cover-photo"
          accessibilityRole="button"
          accessibilityLabel="Change cover photo"
          onPress={edit}
          hitSlop={8}
          style={({ pressed }) => [styles.editPill, pressed ? styles.pressed : null]}>
          <Icon name="edit" size={16} color="#FFFFFF" />
          <Text style={[Type.smallStrong, styles.editText]}>Edit</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wider than the page's padded column, centred on it, so it runs past the
  // side padding to the screen's edges, and up to the navigation bar.
  cover: {
    alignSelf: 'center',
    marginTop: -Spacing.lg,
    overflow: 'hidden',
  },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: 72,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: Radius.group,
    borderCurve: 'continuous',
  },
  uploading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  // Top corner, in line with the page's content: the bottom of the photo is
  // under the summary card.
  editPill: {
    position: 'absolute',
    right: Spacing.edge,
    top: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 2,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  editText: { color: '#FFFFFF' },
  pressed: { opacity: 0.7 },
});
