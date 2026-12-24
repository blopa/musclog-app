import type { ViewStyle } from 'react-native';

import { mixHex } from '@/theme.color';
import type { ToneName } from '@/utils/skin';

export const SKIN_BOX_TONES = {
  neutral: 'dark',
  info: 'cyan',
  success: 'primary',
  warning: 'orange',
  error: 'pink',
  primary: 'primary',
  highlight: 'yellow',
  feature: 'lilac',
} as const satisfies Record<string, ToneName>;

export type SkinBoxTone = keyof typeof SKIN_BOX_TONES;

const SURFACE_CLASS = /^-?(bg-|border($|-)|rounded($|-)|shadow($|-)|overflow-|elevation-)/;
const OUTER_CLASS =
  /^-?(m[trblxyse]?-|absolute$|relative$|top-|bottom-|left-|right-|inset-|z-|flex-(1|auto|none|grow|shrink|\[)|grow($|-)|shrink($|-)|basis-|self-|[wh]-(full$|\d+\/|\[\d+%)|min-w-|max-w-)/;
const INTERACTION_VARIANT = /^(active|hover|focus|pressed):/;

export function splitSkinClasses(className = ''): { outer: string; inner: string } {
  const outer: string[] = [];
  const inner: string[] = [];

  for (const token of className.split(/\s+/)) {
    if (!token || INTERACTION_VARIANT.test(token)) {
      continue;
    }

    const utility = token.slice(token.lastIndexOf(':') + 1);
    if (SURFACE_CLASS.test(utility)) {
      continue;
    }

    (OUTER_CLASS.test(utility) ? outer : inner).push(token);
  }

  return { outer: outer.join(' '), inner: inner.join(' ') };
}

const SURFACE_STYLE = /^(background|border|shadow|elevation|boxShadow|overflow)/;
const SIDE_ACCENT_STYLE = /^border(Top|Right|Bottom|Left)(Width|Color)$/;
const OUTER_STYLE =
  /^(margin|position$|top$|bottom$|left$|right$|zIndex$|flex$|flexGrow$|flexShrink$|flexBasis$|alignSelf$|opacity$|transform$|maxWidth$|minWidth$)/;

export function splitSkinStyle(style: ViewStyle | undefined): {
  outer: ViewStyle;
  inner: ViewStyle;
} {
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(style ?? {})) {
    if (value === undefined || (SURFACE_STYLE.test(key) && !SIDE_ACCENT_STYLE.test(key))) {
      continue;
    }

    const relativeSize =
      (key === 'width' || key === 'height') && typeof value === 'string' && value.endsWith('%');
    (OUTER_STYLE.test(key) || relativeSize ? outer : inner)[key] = value;
  }

  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

const CHANNELS = /^\d+ \d+ \d+$/;
const INK_TOKENS = /^--c-(text|status|accent|ink|border)-/;
const FILL_TOKENS = /^--c-(bg-|text-on-accent$)/;
const TINT_TOKENS = /^--c-tint-/;
const TINT_ON_TONE = 0.1;
const STRONG_TINT_ON_TONE = 0.2;

function channelsOf(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

// Text classes resolve to CSS variables, so re-pointing them inside a bright box makes every
// `text-*` child take the box's ink instead of a colour picked for a dark surface.
export function skinBoxVariables(
  template: Record<string, string>,
  {
    ink,
    fill,
    web,
    isAccentSurface = false,
  }: { ink: string; fill: string; web: boolean; isAccentSurface?: boolean }
): Record<`--${string}`, string | number[]> {
  const variables: Record<`--${string}`, string | number[]> = {};

  for (const [name, value] of Object.entries(template)) {
    let color: string | null = null;
    if (isAccentSurface && name === '--c-text-on-accent') {
      color = ink;
    } else if (TINT_TOKENS.test(name)) {
      color = mixHex(fill, ink, name.endsWith('-strong') ? STRONG_TINT_ON_TONE : TINT_ON_TONE);
    } else if (FILL_TOKENS.test(name)) {
      color = fill;
    } else if (INK_TOKENS.test(name)) {
      color = ink;
    }

    if (!color) {
      continue;
    }

    if (!CHANNELS.test(value)) {
      variables[name as `--${string}`] = color;
      continue;
    }

    const channels = channelsOf(color);
    variables[name as `--${string}`] = web ? channels.join(' ') : channels;
  }

  return variables;
}
