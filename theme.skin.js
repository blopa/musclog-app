'use strict';

const { mixHex, readableInk } = require('./theme.color');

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

const MEMPHIS_BACKGROUND_STRENGTH = Object.freeze({
  light: 0.45,
  dark: 0.6,
});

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
  MEMPHIS_BACKGROUND_STRENGTH,
  MEMPHIS_SKIN,
  MEMPHIS_SWATCHES,
  MEMPHIS_TONES,
  SKIN_IDS,
  SKINS,
};
