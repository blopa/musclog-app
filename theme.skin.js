'use strict';

const { contrastRatio, mixHex, readableInk } = require('./theme.color');

const SKIN_IDS = Object.freeze(['flat', 'plated', 'memphis']);

const DEFAULT_SKIN_ID = 'flat';

const FLAT_SKIN = Object.freeze({
  id: 'flat',
  outline: Object.freeze({ regular: 0, strong: 0 }),
  plateOffset: Object.freeze({ sm: 0, md: 0, lg: 0 }),
  cut: Object.freeze({ chamfer: 0, slant: 0, jitter: 0 }),
  pressTravel: 0,
  decorDensity: 0,
  displayFont: null,
});

const MEMPHIS_SWATCHES = Object.freeze({
  orange: '#ffc567',
  pink: '#fb7da8',
  red: '#fd5a46',
  purple: '#552cb7',
  green: '#00995e',
  blue: '#058cd7',
  magenta: '#fe90e8',
  lightCyan: '#c0f7fe',
  lightGreen: '#99e885',
  yellow: '#f7cb46',
  lightYellow: '#ffdc8b',
  black: '#000000',
});

const PLATED_GEOMETRY = Object.freeze({
  outline: Object.freeze({ regular: 2, strong: 3 }),
  plateOffset: Object.freeze({ sm: 4, md: 6, lg: 8 }),
  cut: Object.freeze({ chamfer: 12, slant: 8, jitter: 3 }),
  pressTravel: 1,
  decorDensity: 1,
  displayFont: Object.freeze({ family: 'Rubik_800ExtraBold_Italic' }),
});

const PLATED_SKIN = Object.freeze({ id: 'plated', ...PLATED_GEOMETRY });
const MEMPHIS_SKIN = Object.freeze({ id: 'memphis', ...PLATED_GEOMETRY });

const SKINS = Object.freeze({ flat: FLAT_SKIN, plated: PLATED_SKIN, memphis: MEMPHIS_SKIN });

function createMemphisTones() {
  const swatches = MEMPHIS_SWATCHES;
  const white = '#ffffff';
  const tone = (fill, plate) => {
    const ink = readableInk(fill, [swatches.black, white]);

    return Object.freeze({
      fill,
      plate,
      ink,
      inkSoft: mixHex(ink, fill, 0.2),
      outline: swatches.black,
    });
  };

  return Object.freeze({
    primary: tone(swatches.lightGreen, swatches.purple),
    cyan: tone(swatches.lightCyan, swatches.pink),
    pink: tone(swatches.pink, swatches.purple),
    orange: tone(swatches.orange, swatches.pink),
    yellow: tone(swatches.yellow, swatches.purple),
    lilac: tone(mixHex(swatches.purple, white, 0.62), swatches.pink),
    paper: tone(mixHex(swatches.lightYellow, white, 0.72), swatches.purple),
  });
}

const MEMPHIS_TONES = createMemphisTones();

function pickOutline(fill, preferred, fallbacks) {
  for (const candidate of [preferred, ...fallbacks]) {
    if (contrastRatio(candidate, fill) >= 3) {
      return candidate;
    }
  }

  return fallbacks[fallbacks.length - 1];
}

function makePaletteTone(fill, plate, outline, preferredInks) {
  const ink = readableInk(fill, [...preferredInks, '#000000', '#ffffff']);
  const blendedSoft = mixHex(ink, fill, 0.2);
  const inkSoft = contrastRatio(blendedSoft, fill) >= 4.5 ? blendedSoft : ink;

  return Object.freeze({
    fill,
    plate,
    ink,
    inkSoft,
    outline: pickOutline(fill, outline, ['#000000', '#ffffff']),
  });
}

/**
 * Derive plated tones strictly from a theme's neutral surfaces and brand ramp so
 * non-Retro plated themes keep their own restrained colours instead of Memphis candy hues.
 */
function createPaletteTones(palette, mode) {
  const isDark = mode === 'dark';
  const darkOutline = isDark
    ? mixHex(palette.textSecondary, palette.surfaceCard, 0.12)
    : mixHex(palette.textSecondary, palette.textPrimary, 0.3);
  const brightOutline = isDark ? palette.surfaceBase : palette.textPrimary;
  const subtlePlate = isDark
    ? mixHex(palette.surfaceRaised, palette.brandDeep, 0.3)
    : mixHex(palette.borderHairline, palette.brandPrimary, 0.22);
  const deepBrandPlate = isDark
    ? mixHex(palette.brandSurface, palette.brandDeep, 0.35)
    : mixHex(palette.brandPrimary, palette.textPrimary, 0.35);
  const neutralPlate = isDark
    ? mixHex(palette.surfaceRaised, palette.textSecondary, 0.25)
    : mixHex(palette.borderHairline, palette.textSecondary, 0.35);
  const darkInks = [palette.textPrimary];
  const accentInks = [palette.inkOnAccent, palette.textPrimary];
  const darkTone = Object.freeze({
    fill: palette.surfaceCard,
    plate: subtlePlate,
    ink: palette.textPrimary,
    inkSoft: palette.textSecondary,
    outline: pickOutline(palette.surfaceCard, darkOutline, ['#000000', '#ffffff']),
  });

  if (isDark) {
    const highlightFill = mixHex(palette.textPrimary, palette.brandPale, 0.18);
    const accentBandFill = mixHex(palette.brandSurface, palette.brandDeep, 0.22);
    const warmSurface = mixHex(palette.surfaceRaised, palette.surfaceAccent, 0.5);
    const mutedBrandOutline = mixHex(palette.brandDeep, palette.textSecondary, 0.45);
    const brightBrandOutline = mixHex(palette.brandPrimary, palette.textPrimary, 0.35);

    return Object.freeze({
      dark: darkTone,
      primary: makePaletteTone(palette.brandPrimary, deepBrandPlate, brightOutline, accentInks),
      yellow: makePaletteTone(highlightFill, palette.brandDeep, brightOutline, accentInks),
      paper: makePaletteTone(palette.surfaceRaised, subtlePlate, darkOutline, darkInks),
      cyan: makePaletteTone(palette.surfaceAccent, deepBrandPlate, mutedBrandOutline, darkInks),
      pink: makePaletteTone(accentBandFill, neutralPlate, brightBrandOutline, darkInks),
      orange: makePaletteTone(warmSurface, subtlePlate, darkOutline, darkInks),
      lilac: makePaletteTone(palette.brandSurface, neutralPlate, mutedBrandOutline, darkInks),
    });
  }

  const highlightFill = mixHex(palette.surfaceCard, palette.brandPrimary, 0.08);
  const accentBandFill = mixHex(palette.surfaceAccent, palette.brandPrimary, 0.2);
  const softBrandFill = mixHex(palette.surfaceCard, palette.brandPrimary, 0.14);

  return Object.freeze({
    dark: darkTone,
    primary: makePaletteTone(palette.brandPrimary, deepBrandPlate, brightOutline, accentInks),
    yellow: makePaletteTone(highlightFill, palette.brandPrimary, brightOutline, darkInks),
    paper: makePaletteTone(palette.surfaceRaised, subtlePlate, darkOutline, darkInks),
    cyan: makePaletteTone(palette.surfaceAccent, subtlePlate, darkOutline, darkInks),
    pink: makePaletteTone(accentBandFill, neutralPlate, darkOutline, darkInks),
    orange: makePaletteTone(palette.surfaceRaised, subtlePlate, darkOutline, darkInks),
    lilac: makePaletteTone(softBrandFill, neutralPlate, darkOutline, darkInks),
  });
}

function createBackgroundPalette(skinPalette, palette, mode) {
  const isDark = mode === 'dark';

  if (skinPalette === 'memphis') {
    return Object.freeze(
      isDark
        ? {
            grainInk: palette.textPrimary,
            grainInkOpacity: 0.1,
            grainTint: MEMPHIS_TONES.lilac.fill,
            grainTintOpacity: 0.15,
            line: MEMPHIS_SWATCHES.pink,
            lineOpacity: 0.24,
            outline: MEMPHIS_SWATCHES.yellow,
            outlineOpacity: 0.2,
            curve: MEMPHIS_SWATCHES.lightCyan,
            curveOpacity: 0.15,
            dots: MEMPHIS_SWATCHES.yellow,
            dotsOpacity: 0.23,
          }
        : {
            grainInk: palette.textPrimary,
            grainInkOpacity: 0.08,
            grainTint: MEMPHIS_SWATCHES.purple,
            grainTintOpacity: 0.12,
            line: MEMPHIS_SWATCHES.pink,
            lineOpacity: 0.42,
            outline: MEMPHIS_SWATCHES.yellow,
            outlineOpacity: 0.55,
            curve: MEMPHIS_SWATCHES.blue,
            curveOpacity: 0.22,
            dots: MEMPHIS_SWATCHES.yellow,
            dotsOpacity: 0.6,
          }
    );
  }

  return Object.freeze(
    isDark
      ? {
          grainInk: palette.textPrimary,
          grainInkOpacity: 0.09,
          grainTint: palette.brandPrimary,
          grainTintOpacity: 0.1,
          line: palette.brandPrimary,
          lineOpacity: 0.2,
          outline: palette.textSecondary,
          outlineOpacity: 0.2,
          curve: palette.brandDeep,
          curveOpacity: 0.18,
          dots: palette.brandBright,
          dotsOpacity: 0.2,
        }
      : {
          grainInk: palette.textPrimary,
          grainInkOpacity: 0.07,
          grainTint: palette.brandPrimary,
          grainTintOpacity: 0.1,
          line: palette.brandPrimary,
          lineOpacity: 0.26,
          outline: palette.textSecondary,
          outlineOpacity: 0.25,
          curve: palette.brandDeep,
          curveOpacity: 0.18,
          dots: palette.brandPrimary,
          dotsOpacity: 0.28,
        }
  );
}

module.exports = {
  createBackgroundPalette,
  createPaletteTones,
  DEFAULT_SKIN_ID,
  FLAT_SKIN,
  MEMPHIS_SKIN,
  MEMPHIS_SWATCHES,
  MEMPHIS_TONES,
  PLATED_SKIN,
  SKIN_IDS,
  SKINS,
};
