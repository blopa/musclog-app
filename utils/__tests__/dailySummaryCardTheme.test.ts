import chroma from 'chroma-js';

import { contrast, MIN_SEAM } from '@/theme.audit';
import { THEMES } from '@/theme';
import { THEME_DEFINITIONS, THEME_IDS } from '@/theme.registry';

const themeEntries = THEME_IDS.map(
  (id) =>
    [
      id,
      THEMES[id as keyof typeof THEMES],
      THEME_DEFINITIONS[id as keyof typeof THEME_DEFINITIONS].mode,
    ] as const
);

/**
 * The Daily Summary card is the ordinary card surface, washed with a little of the brand on the
 * dark themes. Its ink is the ordinary text ink; the rule that it stays readable on that fill lives
 * in `theme.audit.js` and is asserted for every theme at once.
 */
describe('Daily Summary card theme', () => {
  it.each(themeEntries)(
    '%s washes the card with its own brand hue, if at all',
    (_id, theme, mode) => {
      const { background } = theme.colors.colorfulCard;

      if (mode === 'light') {
        expect(background).toBe(theme.colors.background.card);
        return;
      }

      const hue = (hex: string) => chroma(hex).hsl()[0];
      const delta = Math.abs(hue(background) - hue(theme.colors.accent.primary));
      expect(background).not.toBe(theme.colors.background.card);
      expect(Math.min(delta, 360 - delta)).toBeLessThanOrEqual(25);
    }
  );
});

/**
 * The inset panel behind the card's weekly-average stat strip. It is the one translucent surface
 * that sits ON the card, so it must show as an inset without making the ink above it harder to read.
 */
describe('Daily Summary card panel', () => {
  /** Composite the panel's rgba wash over the opaque card. */
  const flatten = (wash: string, fill: string) => {
    const washed = chroma(wash);

    return chroma.mix(chroma(fill), washed.alpha(1), washed.alpha(), 'rgb').hex();
  };

  it.each(themeEntries)('%s washes away from its ink', (_id, theme) => {
    const { background, panel } = theme.colors.colorfulCard;
    const onPanel = flatten(panel, background);

    for (const ink of [theme.colors.text.primary, theme.colors.text.secondary]) {
      expect(contrast(onPanel, ink)).toBeGreaterThanOrEqual(contrast(background, ink));
    }
  });

  it.each(themeEntries)('%s keeps the panel visible against the card', (_id, theme) => {
    const { background, panel } = theme.colors.colorfulCard;

    expect(contrast(flatten(panel, background), background)).toBeGreaterThanOrEqual(MIN_SEAM);
  });
});
