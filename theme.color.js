'use strict';

// Plain JS so the registry, the token builder, the palette audit and the app all read one copy.

function addOpacityToHex(hexColor, opacity) {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Blend two palette colours into an opaque hex value.
 *
 * Tinted surfaces (a decorative blob, a notification card) need to stay opaque —
 * they sit over arbitrary content, so an rgba wash would pick up whatever is
 * behind it. `mixHex` derives them from two primaries instead of introducing a
 * new one, which is how the palette stays at 23 colours.
 *
 * @param {string} baseHex surface to start from
 * @param {string} tintHex colour to pull towards
 * @param {number} ratio 0 = base, 1 = tint
 */
function mixHex(baseHex, tintHex, ratio) {
  const parse = (hex) => {
    const h = hex.replace('#', '');
    return [
      parseInt(h.substring(0, 2), 16),
      parseInt(h.substring(2, 4), 16),
      parseInt(h.substring(4, 6), 16),
    ];
  };

  const [r1, g1, b1] = parse(baseHex);
  const [r2, g2, b2] = parse(tintHex);
  const channel = (a, b) =>
    Math.round(a + (b - a) * ratio)
      .toString(16)
      .padStart(2, '0');

  return `#${channel(r1, r2)}${channel(g1, g2)}${channel(b1, b2)}`;
}

/** WCAG relative luminance of an opaque hex colour. */
function relativeLuminance(hexColor) {
  const hex = hexColor.replace('#', '');
  const channel = (offset) => {
    const value = parseInt(hex.substring(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** WCAG contrast ratio between two opaque hex colours. */
function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function legibleOn(accentHex, groundHex, inkHex) {
  for (let step = 0; step <= 20; step += 1) {
    const candidate = mixHex(accentHex, inkHex, step / 20);
    if (contrastRatio(candidate, groundHex) >= 4.5) {
      return candidate;
    }
  }

  return inkHex;
}

/** Keep a thin decorative rule visible on both sides without changing the surface or adequate colors. */
function contrastLineOn(accentHex, surface, surrounding = surface) {
  const wash = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(surface);
  const opaqueHex = /^#[\da-f]{6}$/i;
  if (!opaqueHex.test(surrounding) || (!wash && !opaqueHex.test(surface))) {
    return accentHex;
  }

  const paintedSurface = wash
    ? mixHex(
        surrounding,
        `#${wash
          .slice(1, 4)
          .map((channel) => Number(channel).toString(16).padStart(2, '0'))
          .join('')}`,
        Number(wash[4])
      )
    : surface;
  const contrast = (color) =>
    Math.min(contrastRatio(color, paintedSurface), contrastRatio(color, surrounding));
  const minimum = 3;
  if (contrast(accentHex) >= minimum) {
    return accentHex;
  }

  const tint = contrast('#ffffff') >= contrast('#000000') ? '#ffffff' : '#000000';
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixHex(accentHex, tint, step / 20);
    if (contrast(candidate) >= minimum) {
      return candidate;
    }
  }

  return tint;
}

/**
 * The first of `inks` that reads on `fillHex` at AA, else whichever reads best.
 * Pass the preferred ink first: a solid fill takes black or white, whichever is legible.
 *
 * @param {string} fillHex opaque fill the text sits on
 * @param {readonly string[]} inks candidates, in order of preference
 */
function readableInk(fillHex, inks) {
  let best = inks[0];
  let bestRatio = 0;

  for (const ink of inks) {
    const ratio = contrastRatio(ink, fillHex);
    if (ratio >= 4.5) {
      return ink;
    }

    if (ratio > bestRatio) {
      best = ink;
      bestRatio = ratio;
    }
  }

  return best;
}

module.exports = {
  addOpacityToHex,
  contrastLineOn,
  contrastRatio,
  legibleOn,
  mixHex,
  readableInk,
  relativeLuminance,
};
