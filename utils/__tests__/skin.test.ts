import { THEME_IDS } from '@/constants/settings';
import { THEMES } from '@/theme';
import { contrastRatio } from '@/theme.color';
import { skinIdOf } from '@/theme.registry';
import { FLAT_SKIN, MEMPHIS_SKIN, MEMPHIS_SWATCHES, SKIN_IDS } from '@/theme.skin';
import { isPlated, plateOffsetFor } from '@/utils/skin';

const MEMPHIS_THEMES = THEME_IDS.filter((themeId) => skinIdOf(themeId) === 'memphis');
const FLAT_THEMES = THEME_IDS.filter((themeId) => skinIdOf(themeId) === 'flat');

describe('theme skins', () => {
  it('gives every theme a known skin and opts both Retro themes into memphis', () => {
    for (const themeId of THEME_IDS) {
      expect(SKIN_IDS).toContain(skinIdOf(themeId));
    }

    expect(MEMPHIS_THEMES).toEqual(['kinetic-retro', 'kinetic-retro-light']);
  });

  it.each(FLAT_THEMES)('%s draws nothing extra: every skin number is zero', (themeId) => {
    const { skin } = THEMES[themeId];

    expect(skin).toEqual({
      ...FLAT_SKIN,
      outlineColor: 'transparent',
      swatches: null,
      tones: null,
    });
    expect(isPlated(skin)).toBe(false);
    expect(skin.decorDensity).toBe(0);
    expect(skin.displayFont).toBeNull();
  });

  it.each(MEMPHIS_THEMES)('%s switches the plate, outline, cut and decoration on', (themeId) => {
    const { skin } = THEMES[themeId];

    expect(isPlated(skin)).toBe(true);
    expect(plateOffsetFor(skin, 'sm')).toBeLessThan(plateOffsetFor(skin, 'md'));
    expect(plateOffsetFor(skin, 'md')).toBeLessThan(plateOffsetFor(skin, 'lg'));
    expect(skin.outline.regular).toBeGreaterThan(0);
    expect(skin.outline.strong).toBeGreaterThanOrEqual(skin.outline.regular);
    expect(skin.cut.chamfer).toBeGreaterThan(0);
    expect(skin.decorDensity).toBeGreaterThan(0);
    expect(skin.outlineColor).toBe(MEMPHIS_SWATCHES.black);
    expect(skin.displayFont?.family).toBe(MEMPHIS_SKIN.displayFont.family);
  });

  it.each(MEMPHIS_THEMES)('%s carries AA ink on every tone', (themeId) => {
    const tones = THEMES[themeId].skin.tones!;

    for (const [name, tone] of Object.entries(tones)) {
      expect({ name, ratio: contrastRatio(tone.ink, tone.fill) >= 4.5 }).toEqual({
        name,
        ratio: true,
      });
      expect({ name, ratio: contrastRatio(tone.inkSoft, tone.fill) >= 4.5 }).toEqual({
        name,
        ratio: true,
      });
      expect(tone.plate).not.toBe(tone.fill);
      expect(contrastRatio(tone.outline, tone.fill)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps the twelve Memphi colours exactly as the brief gave them', () => {
    expect(Object.values(MEMPHIS_SWATCHES).sort()).toEqual(
      [
        '#ffc567',
        '#fb7da8',
        '#fd5a46',
        '#552cb7',
        '#00995e',
        '#058cd7',
        '#fe90e8',
        '#c0f7fe',
        '#99e885',
        '#f7cb46',
        '#ffdc8b',
        '#000000',
      ].sort()
    );
  });
});
