import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/**
 * The app's icons. Each one names its SF Symbol (iOS) and its Material Symbol
 * (Android and web), so every platform shows its own icon family.
 */
const ICONS = {
  plus: { ios: 'plus', other: 'add' },
  people: { ios: 'person.2.fill', other: 'group' },
  personAdd: { ios: 'person.badge.plus', other: 'person_add' },
  chevronRight: { ios: 'chevron.right', other: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', other: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', other: 'expand_more' },
  checkCircle: { ios: 'checkmark.circle.fill', other: 'check_circle' },
  circle: { ios: 'circle', other: 'radio_button_unchecked' },
  arrowRight: { ios: 'arrow.right', other: 'arrow_forward' },
  copy: { ios: 'doc.on.doc', other: 'content_copy' },
  paste: { ios: 'doc.on.clipboard', other: 'content_paste' },
  share: { ios: 'square.and.arrow.up', other: 'share' },
  check: { ios: 'checkmark', other: 'check' },
  trash: { ios: 'trash', other: 'delete' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', other: 'logout' },
  trip: { ios: 'suitcase.fill', other: 'luggage' },
  key: { ios: 'key.fill', other: 'key' },
  receipt: { ios: 'doc.text', other: 'receipt_long' },
  clock: { ios: 'clock', other: 'schedule' },
  alert: { ios: 'exclamationmark.circle.fill', other: 'error' },
  offline: { ios: 'wifi.slash', other: 'wifi_off' },
  refresh: { ios: 'arrow.clockwise', other: 'refresh' },
  photo: { ios: 'photo', other: 'image' },
  edit: { ios: 'pencil', other: 'edit' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color: ColorValue };

export function Icon({ name, size = 20, color }: Props) {
  const icon = ICONS[name];
  return (
    <SymbolView
      name={{ ios: icon.ios, android: icon.other, web: icon.other }}
      size={size}
      tintColor={color}
      weight="medium"
      resizeMode="scaleAspectFit"
    />
  );
}
