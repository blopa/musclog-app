'use strict';

const { mixHex, readableInk } = require('./theme.color');

/**
 * A theme is a palette (colour) plus a skin (shape, outline, plate, decoration, type, motion).
 *
 * Plain JavaScript like `theme.shape.js`, because the registry, the palette audit and Node tooling
 * read it. Every number is pixels. A skin never names a component: components read these numbers
 * through `useTheme().skin` and draw nothing extra when they are zero.
 *
 * `flat` is the app as it has always looked and is the default for every theme; its zeros are what
 * turns the plate, the outline, the cut and the decoration off. `memphis` is Retro: thick outlines,
 * hard coloured offset "plates" instead of soft shadows, angular cut surfaces, playful decoration.
 */
const SKIN_IDS = Object.freeze(['flat', 'memphis']);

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

/**
 * The Memphi palette this skin is built around, named after what the colour is, not the role it
 * plays. A theme maps them onto its brand and status roles in `theme.registry.js`.
 */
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

const MEMPHIS_SKIN = Object.freeze({
  id: 'memphis',
  outline: Object.freeze({ regular: 2, strong: 3 }),
  plateOffset: Object.freeze({ sm: 4, md: 6, lg: 8 }),
  cut: Object.freeze({ chamfer: 12, slant: 8, jitter: 3 }),
  pressTravel: 1,
  decorDensity: 1,
  displayFont: Object.freeze({ family: 'Rubik_800ExtraBold_Italic' }),
});

const SKINS = Object.freeze({ flat: FLAT_SKIN, memphis: MEMPHIS_SKIN });

/**
 * The bright surfaces of the memphis skin: a fill, the ink printed on it, the outline round it and
 * the plate behind it. Ink is black on every swatch that carries it at AA and white where black
 * would not (the deep purple); `inkSoft` is the same ink pulled a fifth of the way towards the fill,
 * for secondary text.
 */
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

module.exports = {
  DEFAULT_SKIN_ID,
  FLAT_SKIN,
  MEMPHIS_SKIN,
  MEMPHIS_SWATCHES,
  MEMPHIS_TONES,
  SKIN_IDS,
  SKINS,
};
