'use strict';

const {
  DEFAULT_THEME_BY_MODE,
  defaultPlatedFor,
  THEME_DEFINITIONS,
  THEME_IDS,
} = require('../theme.registry');

const DEFAULT_APP_ICON_THEME = DEFAULT_THEME_BY_MODE.dark;

const ALTERNATE_APP_ICON_THEME_IDS = Object.freeze(
  THEME_IDS.filter((themeId) => themeId !== DEFAULT_APP_ICON_THEME)
);

const SUPPORTER_ICON_SUFFIX = 'Supporter';
const PLATED_ICON_SUFFIX = 'Plated';
const FLAT_ICON_SUFFIX = 'Flat';

function isDefaultAppIcon(themeId, { badged = false, plated = defaultPlatedFor(themeId) } = {}) {
  return !badged && !plated && themeId === DEFAULT_APP_ICON_THEME;
}

function styleSuffix(themeId, plated) {
  const defaultPlated = defaultPlatedFor(themeId);
  if (plated === defaultPlated) {
    return '';
  }

  return plated ? PLATED_ICON_SUFFIX : FLAT_ICON_SUFFIX;
}

const APP_ICON_VARIANTS = Object.freeze(
  THEME_IDS.flatMap((themeId) =>
    [false, true].flatMap((plated) =>
      [false, true]
        .filter((badged) => !isDefaultAppIcon(themeId, { badged, plated }))
        .map((badged) => Object.freeze({ themeId, plated, badged }))
    )
  )
);

function appIconName(themeId, { badged = false, plated = defaultPlatedFor(themeId) } = {}) {
  const base = themeId
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  const style = styleSuffix(themeId, plated);

  return `${base}${style}${badged ? SUPPORTER_ICON_SUFFIX : ''}`;
}

function themeIconFileName(themeId, { badged = false, plated = defaultPlatedFor(themeId) } = {}) {
  const style = styleSuffix(themeId, plated).toLowerCase();
  const stylePart = style ? `-${style}` : '';

  return `icon-bg-${themeId}${stylePart}${badged ? '-supporter' : ''}.png`;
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

/**
 * @param {string} preference
 * @param {{ badged?: boolean; plated?: boolean | null }} [options]
 */
function appIconNameForPreference(preference, { badged = false, plated = null } = {}) {
  const themeId = THEME_IDS.includes(preference) ? preference : DEFAULT_APP_ICON_THEME;
  const effectivePlated = plated ?? defaultPlatedFor(themeId);

  if (isDefaultAppIcon(themeId, { badged, plated: effectivePlated })) {
    return null;
  }

  return appIconName(themeId, { badged, plated: effectivePlated });
}

module.exports = {
  ALTERNATE_APP_ICON_THEME_IDS,
  APP_ICON_VARIANTS,
  DEFAULT_APP_ICON_THEME,
  appIconName,
  appIconNameForPreference,
  styleSuffix,
  themeIconBackgroundColor,
  themeIconFileName,
  themeIconOpaqueSourcePath,
  themeIconSourcePath,
};
