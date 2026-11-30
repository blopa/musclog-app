'use strict';

/**
 * The single answer to "which launcher icon belongs to which theme?"
 *
 * Plain CommonJS for the same reason as `theme.registry.js`: the config plugin
 * (`plugins/withThemeAppIcons.js`) runs in Node during prebuild and must derive
 * the native icon set from exactly the rules the app uses at runtime.
 *
 * The default icon is the one `app.json` configures, and it belongs to the
 * default dark theme. Every other theme ships as an alternate icon, named by
 * the PascalCase form of its theme id (`kinetic-light` -> `KineticLight`).
 * The `system` preference deliberately keeps the default theme's icon: the OS
 * can flip light/dark while the app is not running, so the icon could never
 * follow it.
 *
 * Supporters may carry a badge on the icon, so every theme, the default one
 * included, also ships a badged alternate (`KineticLightSupporter`).
 */
const { DEFAULT_THEME_BY_MODE, THEME_DEFINITIONS, THEME_IDS } = require('../theme.registry');

const DEFAULT_APP_ICON_THEME = DEFAULT_THEME_BY_MODE.dark;

const ALTERNATE_APP_ICON_THEME_IDS = Object.freeze(
  THEME_IDS.filter((themeId) => themeId !== DEFAULT_APP_ICON_THEME)
);

const SUPPORTER_ICON_SUFFIX = 'Supporter';

/** Every icon compiled beside the default one: each other theme, then each theme with the badge. */
const APP_ICON_VARIANTS = Object.freeze(
  [
    ...ALTERNATE_APP_ICON_THEME_IDS.map((themeId) => ({ themeId, badged: false })),
    ...THEME_IDS.map((themeId) => ({ themeId, badged: true })),
  ].map((variant) => Object.freeze(variant))
);

/** `kinetic-light` -> `KineticLight`; the name both native platforms key the icon by. */
function appIconName(themeId, { badged = false } = {}) {
  const name = themeId
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

  return badged ? `${name}${SUPPORTER_ICON_SUFFIX}` : name;
}

/** The artwork's file name, shared by the generator that writes it and the paths below. */
function themeIconFileName(themeId, { badged = false } = {}) {
  return `icon-bg-${themeId}${badged ? '-supporter' : ''}.png`;
}

/** Transparent artwork: the Android adaptive-icon foreground. */
function themeIconSourcePath(themeId, options) {
  return `./assets/theme-icons/${themeIconFileName(themeId, options)}`;
}

/** The same artwork flattened onto the theme's surface: iOS icons may not be transparent. */
function themeIconOpaqueSourcePath(themeId, options) {
  return `./assets/theme-icons/opaque/${themeIconFileName(themeId, options)}`;
}

/** The fill behind the artwork, on both the opaque iOS icon and the Android adaptive icon. */
function themeIconBackgroundColor(themeId) {
  return THEME_DEFINITIONS[themeId].palette.surfaceBase;
}

/**
 * The alternate icon a theme preference should show, or `null` for the default
 * icon. `system` and unknown values mean the default theme rather than throwing,
 * because the preference is read from storage written by other app versions.
 */
function appIconNameForPreference(preference, { badged = false } = {}) {
  const themeId = THEME_IDS.includes(preference) ? preference : DEFAULT_APP_ICON_THEME;

  if (!badged && themeId === DEFAULT_APP_ICON_THEME) {
    return null;
  }

  return appIconName(themeId, { badged });
}

module.exports = {
  ALTERNATE_APP_ICON_THEME_IDS,
  APP_ICON_VARIANTS,
  DEFAULT_APP_ICON_THEME,
  appIconName,
  appIconNameForPreference,
  themeIconBackgroundColor,
  themeIconFileName,
  themeIconOpaqueSourcePath,
  themeIconSourcePath,
};
