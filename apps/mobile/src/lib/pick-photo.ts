import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** A photo the person picked, ready to upload. */
export type PickedPhoto = {
  /** A local address for showing it straight away, before it is uploaded. */
  uri: string;
  /** The photo as a JPEG, base64-encoded. */
  base64: string;
};

/** Cover photos are wide, like a banner. */
const ASPECT: [number, number] = [2, 1];
/** Wide enough to look sharp on any phone, small enough to upload quickly. */
const WIDTH = 1600;

/**
 * Lets the person pick a photo from their phone and crop it to a banner, then
 * shrinks it for upload. Resolves null if they cancel.
 */
export async function pickCoverPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: ASPECT,
    quality: 1,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  const rendered = await ImageManipulator.manipulate(asset.uri)
    .resize({ width: Math.min(WIDTH, asset.width || WIDTH), height: null })
    .renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  if (!saved.base64) throw new Error('The photo could not be prepared');
  return { uri: saved.uri, base64: saved.base64 };
}
