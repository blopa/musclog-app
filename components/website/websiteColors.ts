/**
 * The website's colour vocabulary, expressed as the app's theme tokens.
 *
 * Every value here resolves through a `--c-*` custom property rather than to a
 * literal, so one page paints in whichever of the seven named palettes the visitor
 * picked. `ThemeProvider` publishes the active set on `:root`, and the pre-paint
 * script in `app/+html.tsx` puts it there before the first pixel lands.
 *
 * An icon's `color` prop takes these too. `react-native-svg` forwards it to an
 * SVG presentation attribute on web, and a presentation attribute is a CSS
 * declaration like any other, so it substitutes `var()` normally.
 */

const channels = (token: string, alpha?: number) =>
  alpha === undefined ? `rgb(var(--c-${token}))` : `rgb(var(--c-${token}) / ${alpha})`;

export const ink = (alpha: number) => channels('ink-DEFAULT', alpha);

export const brand = (alpha?: number) => channels('accent-primary', alpha);

export const brandBright = (alpha?: number) => channels('accent-bright', alpha);

export const scrim = (alpha: number) => channels('scrim-base', alpha);

export const surface = (alpha?: number) => channels('bg-primary', alpha);

export const surfaceCard = (alpha?: number) => channels('bg-card', alpha);

export const hue = (
  name: 'amber' | 'error' | 'indigo' | 'info' | 'pink' | 'purple' | 'rose' | 'success' | 'warning',
  alpha?: number
) => channels(`status-${name}`, alpha);

export const BRAND_GREEN = brand();
export const BRAND_GREEN_BRIGHT = brandBright();
export const ON_BRAND = channels('text-on-accent');

export const HEADING_TEXT = channels('text-primary');
export const BODY_TEXT = channels('text-secondary');
export const BODY_TEXT_SOFT = channels('text-tertiary');
export const MUTED = channels('text-tertiary');

export const CARD_BG = ink(0.03);
export const CARD_BORDER = ink(0.1);
export const INPUT_BG = ink(0.06);
export const INPUT_BORDER = ink(0.12);
