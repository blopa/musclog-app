'use strict';

const { DEFAULT_THEME_BY_MODE, THEME_DEFINITIONS, THEME_IDS } = require('../theme.registry');

const DEFAULT_APP_ICON_THEME = DEFAULT_THEME_BY_MODE.dark;

const ALTERNATE_APP_ICON_THEME_IDS = Object.freeze(
  THEME_IDS.filter((themeId) => themeId !== DEFAULT_APP_ICON_THEME)
);

const SUPPORTER_ICON_SUFFIX = 'Supporter';

const APP_ICON_VARIANTS = Object.freeze(
  [
    ...ALTERNATE_APP_ICON_THEME_IDS.map((themeId) => ({ themeId, badged: false })),
    ...THEME_IDS.map((themeId) => ({ themeId, badged: true })),
  ].map((variant) => Object.freeze(variant))
);

function appIconName(themeId, { badged = false } = {}) {
  const name = themeId
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

  return badged ? `${name}${SUPPORTER_ICON_SUFFIX}` : name;
}

function themeIconFileName(themeId, { badged = false } = {}) {
  return `icon-bg-${themeId}${badged ? '-supporter' : ''}.png`;
}

function themeIconSourcePath(themeId, options) {
  return `./assets/theme-icons/${themeIconFileName(themeId, options)}`;
}

function themeIconOpaqueSourcePath(themeId, options) {
  return `./assets/theme-icons/opaque/${themeIconFileName(themeId, options)}`;
}

function themeIconBackgroundColor(themeId) {
  return THEME_DEFINITIONS[themeId].palette.surfaceBase;
}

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
