import { CardVariant, resolveCardSurface } from 'platework/src/components/cardSurface';
import { sheetSurfaceColor } from 'platework/src/components/sheetSurfaceColor';
import { contrast } from 'platework/theme/audit';

import { THEME_IDS } from '@/constants/settings';
import { THEMES } from '@/theme';

const MIN_SEAM = 1.09;

describe('resolveCardSurface', () => {
  it.each(THEME_IDS)('gives flat and raised distinct, on-brand surfaces on %s', (themeId) => {
    const theme = THEMES[themeId];

    const flat = resolveCardSurface('flat', theme);
    expect(flat.backgroundColor).toBe(theme.colors.background.card);
    expect(flat.borderColor).toBe(theme.colors.background.ink5);
    expect(flat).not.toHaveProperty('shadow');

    const raised = resolveCardSurface('raised', theme);
    expect(raised.backgroundColor).toBe(theme.colors.background.cardElevated);
    expect(raised.borderColor).toBe(theme.colors.background.ink5);
    expect(raised).not.toHaveProperty('shadow');

    expect(flat.borderRadius).toBe(theme.borderRadius.card);
    expect(raised.borderRadius).toBe(theme.borderRadius.card);
  });

  it.each(THEME_IDS)('never gives raised the same fill as a BottomPopUp sheet on %s', (themeId) => {
    const theme = THEMES[themeId];
    const raised = resolveCardSurface('raised', theme);

    expect(raised.backgroundColor).toBe(sheetSurfaceColor(theme));
  });

  it.each(THEME_IDS)(
    'gives every card a visible edge — either fill contrast or a real border — on %s',
    (themeId) => {
      const theme = THEMES[themeId];
      const base = theme.colors.background.primary;

      for (const variant of ['flat', 'raised'] as CardVariant[]) {
        const surface = resolveCardSurface(variant, theme);
        const fillContrast = contrast(base, surface.backgroundColor);

        if (fillContrast < MIN_SEAM) {
          expect(surface.borderWidth).toBeGreaterThan(0);
        }
      }
    }
  );

  it.each(THEME_IDS)('fills the hero with the summary card colour on %s', (themeId) => {
    const theme = THEMES[themeId];

    expect(resolveCardSurface('hero', theme).backgroundColor).toBe(
      theme.colors.colorfulCard.background
    );
  });
});
