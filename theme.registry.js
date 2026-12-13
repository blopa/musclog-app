'use strict';

const { DEFAULT_SKIN_ID } = require('./theme.skin');

/**
 * The canonical catalogue of selectable themes.
 *
 * This file stays plain JavaScript because both the React Native bundle and
 * Tailwind's Node process consume it. A theme's identity, display mode and
 * primitive palette belong together; every downstream representation is derived
 * from this object.
 *
 * Every theme starts from the neutral base of its mode (grey surfaces, neutral
 * ink) and declares only what makes it different: its brand and status hues.
 *
 * A theme carries no component-level presentation flags. Anything a component
 * would branch on is expressed as palette values instead. The one exception is its
 * skin (`theme.skin.js`): numbers for shape, outline, plate, decoration and type,
 * zero everywhere except on a theme that opts in.
 */

const DARK_BASE = /** @type {const} */ ({
  surfaceBase: '#0a0a0a',
  surfaceCard: '#131313',
  surfaceRaised: '#1e1e1e',
  surfaceTint: '#181818',
  borderHairline: '#2a2a2a',
  textPrimary: '#efefef',
  textSecondary: '#9a9a9a',
  textTertiary: '#858585',
  inkOnAccent: '#0a0a0a',
  scrimBase: '#050505',
  surfacePlaceholder: '#efefef',
  alphas: { borderDefault: 0.3, borderLight: 0.28, borderSubtle: 0.22, hairlineFill: 0.06 },
  // How much of the brand washes into the Daily Summary card: a faint tint on dark.
  cardWash: 0.08,
});

const LIGHT_BASE = /** @type {const} */ ({
  surfaceBase: '#fcfcfc',
  surfaceCard: '#f1f1f1',
  surfaceRaised: '#e5e5e5',
  surfaceTint: '#ececec',
  borderHairline: '#cacaca',
  textPrimary: '#0a0a0a',
  textSecondary: '#4a4a4a',
  textTertiary: '#5e5e5e',
  statusError: '#c62222',
  statusWarning: '#b4530a',
  statusAmber: '#8a6100',
  statusInfo: '#1d6fd6',
  statusIndigo: '#4f46e5',
  statusPurple: '#8626d4',
  inkOnAccent: '#ffffff',
  scrimBase: '#0a0a0a',
  surfacePlaceholder: '#dadada',
  alphas: { borderDefault: 0.34, borderLight: 0.55, borderSubtle: 0.26, hairlineFill: 0.09 },
  // None on light, where a wash turns muddy.
  cardWash: 0,
  statusRose: '#c0184a',
  statusPink: '#c02a72',
});

const THEME_DEFINITIONS = /** @type {const} */ ({
  'kinetic-depth': {
    mode: 'dark',
    palette: {
      ...DARK_BASE,
      surfaceAccent: '#10261d',
      brandPrimary: '#34d399',
      brandBright: '#6ee7b7',
      brandPale: '#a7f3d0',
      brandDeep: '#0f766e',
      brandSurface: '#064e3b',
      statusError: '#ef4444',
      statusRose: '#da2552',
      statusWarning: '#f97316',
      statusAmber: '#fbbf24',
      statusInfo: '#3b82f6',
      statusIndigo: '#6366f1',
      statusPurple: '#a855f7',
      statusPink: '#ec4899',
    },
  },
  'kinetic-light': {
    mode: 'light',
    palette: {
      ...LIGHT_BASE,
      surfaceAccent: '#d1eee0',
      brandPrimary: '#047857',
      brandBright: '#0f8f63',
      brandPale: '#0b7d57',
      brandDeep: '#0b6b64',
      brandSurface: '#075038',
    },
  },
  'kinetic-shock': {
    mode: 'dark',
    palette: {
      ...DARK_BASE,
      surfaceAccent: '#2b1220',
      brandPrimary: '#f472b6',
      brandBright: '#f9a8d4',
      brandPale: '#fbcfe8',
      brandDeep: '#db2777',
      brandSurface: '#831843',
      statusError: '#f87171',
      statusRose: '#fb7185',
      statusWarning: '#fb923c',
      statusAmber: '#fbbf24',
      statusInfo: '#60a5fa',
      statusIndigo: '#818cf8',
      statusPurple: '#c084fc',
      // Fuchsia, not pink: the brand IS pink here, and the carbs and fiber macros share a legend.
      statusPink: '#e879f9',
    },
  },
  'kinetic-volt': {
    mode: 'dark',
    palette: {
      ...DARK_BASE,
      surfaceAccent: '#292208',
      brandPrimary: '#facc15',
      brandBright: '#fde047',
      brandPale: '#fef08a',
      brandDeep: '#ca8a04',
      brandSurface: '#713f12',
      statusError: '#f87171',
      statusRose: '#fb7185',
      statusWarning: '#fb923c',
      statusAmber: '#fde047',
      statusInfo: '#60a5fa',
      statusIndigo: '#818cf8',
      statusPurple: '#c084fc',
      statusPink: '#f472b6',
    },
  },
  'kinetic-blush': {
    mode: 'light',
    palette: {
      ...LIGHT_BASE,
      surfaceAccent: '#f6d5e3',
      brandPrimary: '#c2185b',
      brandBright: '#d81b60',
      brandPale: '#b81a5c',
      brandDeep: '#96114b',
      brandSurface: '#7a0c3d',
      statusRose: '#b3123f',
      // Magenta, not pink: the brand IS pink here, and the carbs and fiber macros share a legend.
      statusPink: '#b5179e',
    },
  },
  'kinetic-varia': {
    mode: 'dark',
    palette: {
      ...DARK_BASE,
      surfaceAccent: '#2b1a0c',
      brandPrimary: '#fb923c',
      brandBright: '#fdba74',
      brandPale: '#fed7aa',
      brandDeep: '#ea580c',
      brandSurface: '#7c2d12',
      statusError: '#f43f5e',
      statusRose: '#fb7185',
      statusWarning: '#facc15',
      statusAmber: '#fde047',
      statusInfo: '#38bdf8',
      statusIndigo: '#818cf8',
      statusPurple: '#c084fc',
      statusPink: '#f472b6',
    },
  },
  'kinetic-scope': {
    mode: 'dark',
    palette: {
      ...DARK_BASE,
      surfaceAccent: '#1f260f',
      brandPrimary: '#c8f736',
      brandBright: '#d6fa5e',
      brandPale: '#e6fc9b',
      brandDeep: '#8fb41f',
      brandSurface: '#2c3a0a',
      statusError: '#e8674f',
      statusRose: '#e5557a',
      statusWarning: '#e8a33d',
      statusAmber: '#f0c15a',
      statusInfo: '#5aa7e8',
      statusIndigo: '#8b8ff0',
      statusPurple: '#b48aea',
      statusPink: '#e06fb0',
    },
  },
  'kinetic-retro': {
    mode: 'dark',
    skin: 'memphis',
    palette: {
      ...DARK_BASE,
      inkOnAccent: '#000000',
      surfaceAccent: '#21143f',
      brandPrimary: '#99e885',
      brandBright: '#bdf0b0',
      brandPale: '#d6f6ce',
      brandDeep: '#00995e',
      brandSurface: '#073222',
      statusError: '#fd5a46',
      statusRose: '#fb7da8',
      statusWarning: '#ffc567',
      statusAmber: '#f7cb46',
      statusInfo: '#058cd7',
      statusIndigo: '#7b6cf0',
      statusPurple: '#a470ff',
      statusPink: '#fe90e8',
      // The Daily Summary card is a solid bright fill here, so it carries black ink.
      cardWash: 1,
      cardInk: '#000000',
      cardInkSecondary: '#1f1f1f',
    },
  },
  'kinetic-retro-light': {
    mode: 'light',
    skin: 'memphis',
    palette: {
      ...LIGHT_BASE,
      surfaceAccent: '#e9dffb',
      brandPrimary: '#086747',
      brandBright: '#137b55',
      brandPale: '#0a7051',
      brandDeep: '#07553d',
      brandSurface: '#07452f',
    },
  },
});

const THEME_IDS = Object.freeze(Object.keys(THEME_DEFINITIONS));

/** The skin a theme is drawn with: `flat` unless the theme declares another. */
function skinIdOf(themeId) {
  return THEME_DEFINITIONS[themeId].skin ?? DEFAULT_SKIN_ID;
}

/**
 * Which named theme a display mode falls back to.
 *
 * This is the answer to "the system says light, now what?", and it is also what
 * `darkTheme`/`lightTheme`, `darkColors`/`lightColors` and the Tailwind base
 * variables mean. One definition so those cannot drift apart.
 */
const DEFAULT_THEME_BY_MODE = Object.freeze({
  dark: 'kinetic-depth',
  light: 'kinetic-light',
});

module.exports = { DEFAULT_THEME_BY_MODE, skinIdOf, THEME_DEFINITIONS, THEME_IDS };
