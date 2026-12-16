import { THEME_IDS } from '@/constants/settings';
import { THEMES } from '@/theme';
import { contrastRatio } from '@/theme.color';
import { skinIdOf, THEME_DEFINITIONS } from '@/theme.registry';
import {
  createPaletteTones,
  FLAT_SKIN,
  MEMPHIS_SKIN,
  MEMPHIS_SWATCHES,
  PLATED_SKIN,
  SKIN_IDS,
} from '@/theme.skin';
import { isPlated, plateOffsetFor, resolveSkin } from '@/utils/skin';

const MEMPHIS_THEMES = THEME_IDS.filter((themeId) => skinIdOf(themeId) === 'memphis');
const PALETTE_PLATED_THEMES = THEME_IDS.filter((themeId) => skinIdOf(themeId) === 'plated');
const FLAT_THEMES = THEME_IDS.filter((themeId) => skinIdOf(themeId) === 'flat');
const PLATED_THEMES = THEME_IDS.filter((themeId) => isPlated(THEMES[themeId].skin));

describe('theme skins', () => {
  it('gives every theme a known skin, opts Scope into plated, and keeps both Retro themes on memphis', () => {
    for (const themeId of THEME_IDS) {
      expect(SKIN_IDS).toContain(skinIdOf(themeId));
    }

    expect(PALETTE_PLATED_THEMES).toEqual(['kinetic-scope']);
    expect(MEMPHIS_THEMES).toEqual(['kinetic-retro', 'kinetic-retro-light']);
    expect(PLATED_THEMES).toEqual(['kinetic-scope', 'kinetic-retro', 'kinetic-retro-light']);
  });

  it.each(FLAT_THEMES)('%s draws nothing extra: every skin number is zero', (themeId) => {
    const { skin } = THEMES[themeId];

    expect(skin).toEqual({
      ...FLAT_SKIN,
      hasBackground: false,
      backgroundStrength: expect.any(Number),
      background: expect.any(Object),
      outlineColor: 'transparent',
      swatches: null,
      tones: null,
    });
    expect(isPlated(skin)).toBe(false);
    expect(skin.decorDensity).toBe(0);
    expect(skin.displayFont).toBeNull();
  });

  it.each(PLATED_THEMES)('%s switches the plate, outline, cut and decoration on', (themeId) => {
    const { skin } = THEMES[themeId];

    expect(isPlated(skin)).toBe(true);
    expect(plateOffsetFor(skin, 'sm')).toBeLessThan(plateOffsetFor(skin, 'md'));
    expect(plateOffsetFor(skin, 'md')).toBeLessThan(plateOffsetFor(skin, 'lg'));
    expect(skin.outline.regular).toBeGreaterThan(0);
    expect(skin.outline.strong).toBeGreaterThanOrEqual(skin.outline.regular);
    expect(skin.cut.chamfer).toBeGreaterThan(0);
    expect(skin.decorDensity).toBeGreaterThan(0);
    expect(skin.displayFont?.family).toBe(PLATED_SKIN.displayFont.family);
    expect(skin.displayFont?.family).toBe(MEMPHIS_SKIN.displayFont.family);
  });

  it.each(MEMPHIS_THEMES)('%s uses the Memphis black outline and candy swatches', (themeId) => {
    const { skin } = THEMES[themeId];

    expect(skin.id).toBe('memphis');
    expect(skin.outlineColor).toBe(MEMPHIS_SWATCHES.black);
    expect(skin.swatches).toBe(MEMPHIS_SWATCHES);
  });

  it.each(PALETTE_PLATED_THEMES)(
    '%s uses the palette-derived plated skin without Retro candy colours',
    (themeId) => {
      const { skin } = THEMES[themeId];
      const retroCandyHexes = [
        MEMPHIS_SWATCHES.pink,
        MEMPHIS_SWATCHES.yellow,
        MEMPHIS_SWATCHES.lightCyan,
      ];

      expect(skin.id).toBe('plated');
      expect(skin.swatches).toBeNull();
      expect(skin.tones?.primary.fill).toBe(THEME_DEFINITIONS[themeId].palette.brandPrimary);

      for (const tone of Object.values(skin.tones!)) {
        expect(retroCandyHexes).not.toContain(tone.fill);
      }

      for (const stroke of [
        skin.background.grainInk,
        skin.background.grainTint,
        skin.background.line,
        skin.background.outline,
        skin.background.curve,
        skin.background.dots,
      ]) {
        expect(retroCandyHexes).not.toContain(stroke);
      }
    }
  );

  it.each(PLATED_THEMES)('%s carries AA ink on every tone', (themeId) => {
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

  it('derives AA-compliant palette tones and outlines on light mode', () => {
    const lightPalette = THEME_DEFINITIONS['kinetic-light'].palette;
    const directTones = createPaletteTones(lightPalette, 'light');
    const skin = resolveSkin({
      isPlated: true,
      hasBackground: true,
      backgroundStrength: 0.5,
      skinPalette: 'theme',
      mode: 'light',
      palette: lightPalette,
    });

    expect(skin.id).toBe('plated');
    expect(skin.swatches).toBeNull();
    expect(skin.outlineColor).toBe(lightPalette.textPrimary);
    expect(skin.tones).toEqual(directTones);

    for (const [name, tone] of Object.entries(skin.tones!)) {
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

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])('resolveSkin carries hasBackground for isPlated %s and hasBackground %s', (plated, bg) => {
    const skin = resolveSkin(
      { isPlated: plated, hasBackground: bg, backgroundStrength: 0.4 },
      { card: '#111111', ink: '#eeeeee', inkSecondary: '#999999' }
    );

    expect(skin.hasBackground).toBe(bg);
    expect(skin.backgroundStrength).toBe(0.4);
    expect(isPlated(skin)).toBe(plated);
  });

  it.each(THEME_IDS)('%s has a background strength between 0 and 1', (themeId) => {
    const { backgroundStrength } = THEMES[themeId].skin;

    expect(backgroundStrength).toBeGreaterThanOrEqual(0);
    expect(backgroundStrength).toBeLessThanOrEqual(1);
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
