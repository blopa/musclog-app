'use strict';

/**
 * Musclog's view of the theme catalogue. The palettes and their definitions live in
 * `platework` (one JSON file per theme there); this file adds the rules that are
 * Musclog's own: which themes are plated when the user has not chosen, and what a new
 * install looks like. Plain JavaScript, because Tailwind's Node process reads it too.
 */
// A relative path on purpose: the widget bundler replaces every package import with an empty module.
const {
  DEFAULT_THEME_BY_MODE,
  THEME_DEFINITIONS,
  THEME_IDS,
} = require('./node_modules/platework/theme/registry');

/** Default plated state when the user has not explicitly toggled `theme_plated`. */
function defaultPlatedFor(themeId) {
  return THEME_DEFINITIONS[themeId].skinPalette === 'memphis';
}

/** Default patterned background state when the user has not explicitly toggled `theme_background`. */
function defaultBackgroundFor(themeId) {
  return THEME_DEFINITIONS[themeId].skinPalette === 'memphis';
}

/** The skin a theme is drawn with: `memphis` or `plated` when plated, else `flat`. */
function skinIdOf(themeId, isPlated = defaultPlatedFor(themeId)) {
  if (!isPlated) {
    return 'flat';
  }

  return THEME_DEFINITIONS[themeId].skinPalette === 'memphis' ? 'memphis' : 'plated';
}

const NEW_INSTALL_LOOK = Object.freeze({
  themeId: 'kinetic-scope',
  isPlated: true,
  hasBackground: true,
});

module.exports = {
  DEFAULT_THEME_BY_MODE,
  defaultBackgroundFor,
  defaultPlatedFor,
  NEW_INSTALL_LOOK,
  skinIdOf,
  THEME_DEFINITIONS,
  THEME_IDS,
};
