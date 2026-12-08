/**
 * The design system: every colour, size and radius the app uses is defined here.
 *
 * The look: a warm sand canvas with white surfaces (60%), deep sea-green ink for
 * text and the hero cards (30%), and one mango-yellow accent kept for the main
 * action on each screen (10%). Screens read colours through `useTheme()`.
 */
export const Colors = {
  light: {
    canvas: '#F5F2EC',
    surface: '#FFFFFF',
    /** A quiet filled background on the canvas: secondary buttons, tracks. */
    fill: '#E9E4DA',
    /** The same idea on a white surface: pressed rows, unselected chips. */
    fillOnSurface: '#F3F0EA',
    text: '#10211F',
    textSecondary: '#5A6764',
    textTertiary: '#8B9592',
    hairline: 'rgba(16, 33, 31, 0.09)',
    /** The edge of a button that is not filled with the accent. */
    outline: 'rgba(16, 33, 31, 0.22)',
    accent: '#FFB627',
    onAccent: '#10211F',
    accentSoft: '#FFF0CC',
    /** The dark hero surface and what sits on it. */
    ink: '#10211F',
    onInk: '#FFFFFF',
    onInkMuted: 'rgba(255, 255, 255, 0.66)',
    inkFill: 'rgba(255, 255, 255, 0.11)',
    onInkPositive: '#7BE3B5',
    onInkNegative: '#FFA982',
    /** Money coming back to you / money you owe. */
    positive: '#0B7A50',
    positiveSoft: '#DCF2E7',
    negative: '#C9400D',
    negativeSoft: '#FBE4D8',
    negativeOutline: 'rgba(201, 64, 13, 0.45)',
  },
  dark: {
    canvas: '#0B100F',
    surface: '#161D1C',
    fill: '#1F2826',
    fillOnSurface: '#222C2A',
    text: '#F2F5F4',
    textSecondary: '#A4AFAC',
    textTertiary: '#727D7A',
    hairline: 'rgba(255, 255, 255, 0.10)',
    outline: 'rgba(255, 255, 255, 0.24)',
    accent: '#FFB627',
    onAccent: '#10211F',
    accentSoft: '#3B2F0F',
    ink: '#1C2927',
    onInk: '#FFFFFF',
    onInkMuted: 'rgba(255, 255, 255, 0.66)',
    inkFill: 'rgba(255, 255, 255, 0.11)',
    onInkPositive: '#7BE3B5',
    onInkNegative: '#FFA982',
    positive: '#4FD39B',
    positiveSoft: '#10362A',
    negative: '#FF8A5B',
    negativeSoft: '#43200F',
    negativeOutline: 'rgba(255, 138, 91, 0.5)',
  },
} as const;

export type Theme = Record<keyof typeof Colors.light, string>;

/**
 * The circle behind each person's avatar. Soft tints, so the ink line drawing
 * on top stays crisp. Each person on a trip gets a different one.
 */
export const AvatarColors = [
  '#F6D5C9',
  '#CDE7E1',
  '#D3DFEA',
  '#F3E2C2',
  '#E1D8EC',
  '#D5E7D2',
  '#F0D3DD',
] as const;

/** 4-point grid. Rows sit closer than groups, groups closer than sections. */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  /** Screen edge padding. */
  edge: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radius = {
  /** Text fields. */
  field: 16,
  /** Grouped lists and cards. */
  group: 20,
  /** Hero cards. */
  hero: 28,
  pill: 999,
} as const;

/** Five sizes, three weights. Money uses `Type.display` or a strong weight. */
export const Type = {
  display: { fontSize: 40, lineHeight: 46, fontWeight: '700', letterSpacing: -0.8 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 19, fontWeight: '400' },
  smallStrong: { fontSize: 14, lineHeight: 19, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.2 },
} as const;

/**
 * The same text styles for typing into. They leave out `lineHeight`: on Android
 * a text field with a line height set (or one reset to `undefined`) can squash
 * what is typed to nothing, so the text is entered but cannot be seen.
 */
function withoutLineHeight<T extends { lineHeight: number }>({ lineHeight: _, ...rest }: T) {
  return rest;
}
export const InputType = {
  display: withoutLineHeight(Type.display),
  body: withoutLineHeight(Type.body),
  bodyStrong: withoutLineHeight(Type.bodyStrong),
} as const;

/** Digits line up in columns, so amounts are easy to compare. */
export const Numeric = { fontVariant: ['tabular-nums'] } as const;

/**
 * Text inputs draw their own focus state (a border on the box around them), so
 * the browser's focus ring is switched off on the web. Native has none.
 */
export const NoFocusRing = process.env.EXPO_OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/** Content never stretches wider than this, so tablets and the web stay readable. */
export const MaxContentWidth = 560;
