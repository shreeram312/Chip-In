// Each person's avatar, drawn by DiceBear (https://www.dicebear.com) in the
// "Lorelei" style by Lisa Wischofsky, which is released under CC0 1.0.
//
// The picture is worked out from the person's avatar seed, which the server
// stores. It needs no network to draw, is the same on every friend's phone, and
// changes only when the person shuffles to a new seed.
//
// The "lite" build skips checking the style definition, which is fine here: the
// definition is the official one shipped in the app, not something loaded at runtime.
import { Avatar, Style } from '@dicebear/core/lite';
import type { AvatarLook } from '@repo/shared';
import lorelei from '@dicebear/styles/lorelei.json';

const style = new Style(lorelei);

/**
 * DiceBear has no "gender" switch; it describes what is drawn. So each look is
 * a filter on the style's own tags: which hair lengths are allowed, and whether
 * facial hair, earrings and hair accessories may appear. Naming `hairLength`
 * by itself also drops the few hairstyles that have no length tag.
 */
const LOOKS: Record<AvatarLook, string[]> = {
  man: ['hairLength', 'hairLength:short', 'hairLength:bald', '!accessory', '!headwear'],
  woman: ['hairLength', 'hairLength:long', 'hairLength:medium', '!facialHair'],
};

/** What a person is drawn as when their choice is not known yet. */
export const DEFAULT_AVATAR_LOOK: AvatarLook = 'man';

// Drawing an avatar takes a moment and the same faces appear all over a screen,
// so each one is drawn once and reused.
const drawn = new Map<string, string | null>();

/** The avatar for a seed and look as SVG markup, or null if it could not be drawn. */
export function avatarSvg(seed: string, look: AvatarLook): string | null {
  const key = `${look}:${seed}`;
  const cached = drawn.get(key);
  if (cached !== undefined) return cached;
  let svg: string | null;
  try {
    // idRandomization keeps the ids inside one avatar's markup from clashing
    // with another avatar's when several are on the same web page.
    svg = new Avatar(style, { seed, tags: LOOKS[look], idRandomization: true })
      .toString()
      // The renderer does not understand these two kinds of attribute and
      // complains about them. Neither affects the picture: the avatar's label
      // for screen readers is set on the view around it instead.
      .replace(/ (?:aria-hidden|data-[a-z-]+)="[^"]*"/g, '');
  } catch {
    svg = null;
  }
  drawn.set(key, svg);
  return svg;
}

/** A fresh seed, for shuffling to a different avatar. */
export function randomAvatarSeed(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
