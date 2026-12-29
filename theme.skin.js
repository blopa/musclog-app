'use strict';

/**
 * The library ships the plated skins (`platework/theme/skin`). `flat`, the look
 * without outlines or plates, is Musclog's own.
 */
const library = require('./node_modules/platework/theme/skin');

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

const SKINS = Object.freeze({ flat: FLAT_SKIN, ...library.SKINS });

module.exports = {
  ...library,
  DEFAULT_SKIN_ID,
  FLAT_SKIN,
  SKIN_IDS,
  SKINS,
};
