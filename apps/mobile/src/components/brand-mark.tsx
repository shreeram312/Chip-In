import { Image } from 'expo-image';

import { APP_NAME } from '@/constants/app';

/** The app's logo: the bill with the rupee sign, on its mango tile. */
export function BrandMark({ size = 64 }: { size?: number }) {
  return (
    <Image
      source={require('@/assets/images/logo.png')}
      accessibilityLabel={APP_NAME}
      contentFit="contain"
      style={{ width: size, height: size }}
    />
  );
}
