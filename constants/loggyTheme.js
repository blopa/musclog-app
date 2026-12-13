'use strict';

const LOGGY_CLASSIC = Object.freeze({
  body: '#47ad92',
  deep: '#2f7e78',
  shade: '#3d9183',
});

const LOGGY_COLOR_ROLES = Object.freeze(['body', 'shade', 'deep']);

const LOGGY_COLORS_BY_THEME = Object.freeze({
  'kinetic-depth': LOGGY_CLASSIC,
  'kinetic-light': LOGGY_CLASSIC,
  'kinetic-shock': Object.freeze({ body: '#dd6d9e', deep: '#995485', shade: '#b36090' }),
  'kinetic-volt': Object.freeze({ body: '#cfac49', deep: '#8a853e', shade: '#a69648' }),
  'kinetic-blush': Object.freeze({ body: '#e86789', deep: '#a34e79', shade: '#be5b81' }),
  'kinetic-varia': Object.freeze({ body: '#e2773b', deep: '#a75443', shade: '#bd6445' }),
  'kinetic-scope': Object.freeze({ body: '#a8cd3f', deep: '#629c4d', shade: '#81b150' }),
  'kinetic-retro': Object.freeze({ body: '#7ccf6e', deep: '#3a8350', shade: '#5aaa5b' }),
  'kinetic-retro-light': LOGGY_CLASSIC,
});

const THEMED_LOGGY_CLASSES = Object.freeze({
  s1: 'body',
  s3: 'deep',
  s4: 'body',
  s7: 'shade',
});

function themedColor(role) {
  return `var(--loggy-${role}, ${LOGGY_CLASSIC[role]})`;
}

const THEMED_COLOR_PATTERN = /var\(--loggy-(body|shade|deep),\s*#[0-9a-f]{6}\)/gi;

function loggyColorsForTheme(themeId) {
  return LOGGY_COLORS_BY_THEME[themeId] ?? LOGGY_CLASSIC;
}

function loggyPaletteId(themeId) {
  const colors = loggyColorsForTheme(themeId);

  return (
    Object.keys(LOGGY_COLORS_BY_THEME).find((candidate) =>
      LOGGY_COLOR_ROLES.every((role) => LOGGY_COLORS_BY_THEME[candidate][role] === colors[role])
    ) ?? themeId
  );
}

function applyLoggyColors(svg, colors) {
  return svg.replace(THEMED_COLOR_PATTERN, (_match, role) => colors[role]);
}

const LOGGY_BACKDROP_TINTS = Object.freeze({
  wood: Object.freeze({ role: 'body', share: 0.135 }),
  grain: Object.freeze({ role: 'body', share: 0.24 }),
  ring: Object.freeze({ role: 'shade', share: 0.48 }),
});

function tintOverWhite(hex, share) {
  const channels = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16);
    return Math.round(255 - (255 - channel) * share)
      .toString(16)
      .padStart(2, '0');
  });

  return `#${channels.join('')}`;
}

function loggyBackdropColors(colors) {
  return Object.freeze({
    wood: tintOverWhite(colors[LOGGY_BACKDROP_TINTS.wood.role], LOGGY_BACKDROP_TINTS.wood.share),
    grain: tintOverWhite(colors[LOGGY_BACKDROP_TINTS.grain.role], LOGGY_BACKDROP_TINTS.grain.share),
    ring: tintOverWhite(colors[LOGGY_BACKDROP_TINTS.ring.role], LOGGY_BACKDROP_TINTS.ring.share),
  });
}

module.exports = {
  LOGGY_BACKDROP_TINTS,
  LOGGY_CLASSIC,
  LOGGY_COLORS_BY_THEME,
  LOGGY_COLOR_ROLES,
  THEMED_COLOR_PATTERN,
  THEMED_LOGGY_CLASSES,
  applyLoggyColors,
  loggyBackdropColors,
  loggyColorsForTheme,
  loggyPaletteId,
  themedColor,
};
