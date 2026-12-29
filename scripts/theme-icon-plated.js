'use strict';

const { Buffer } = require('node:buffer');
const fontkit = require('fontkit');
const sharp = require('sharp');

const { THEME_DEFINITIONS } = require('../theme.registry');
const { createPaletteTones } = require('platework/theme/skin');

const CANVAS = 1024;
const CENTRE = CANVAS / 2;
const FONT_PATH = require.resolve('platework/assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf');

// Android's mask crops adaptive icons, so keep its art within the round mask.
// Opaque layouts are larger for badge clearance; Play applies its own corner mask,
// with transparent margin around the art.
const SURFACE_LAYOUT = Object.freeze({
  adaptive: 1.0,
  opaque: 1.66,
  play: 1.7,
});

const OUTLINE_COLOR = '#0a0a0a';
const OUTLINE = 12;
const CHIP_OUTLINE = 10;
const PLATE_OFFSET = 30;
const CHIP_PLATE_OFFSET = 12;
const BADGE_PLATE_OFFSET = 14;
const BADGE_RING = 4;

const SLAB_BOUNDS = Object.freeze({ x: 244, y: 274, width: 516, height: 456, chamfer: 54 });
const ART_CENTRE_X = (SLAB_BOUNDS.x * 2 + SLAB_BOUNDS.width + PLATE_OFFSET) / 2;
const ART_CENTRE_Y = (SLAB_BOUNDS.y * 2 + SLAB_BOUNDS.height + PLATE_OFFSET) / 2;
const WORDMARK = Object.freeze({ text: 'Musclog', width: 446, baseline: 502, centre: 502 });
const TAGLINE = Object.freeze({
  text: 'LIFT, LOG, REPEAT',
  width: 364,
  baseline: 590,
  centre: 502,
  chamfer: 12,
  padding: Object.freeze({ x: 24, y: 16 }),
});

let cachedFont;

function font() {
  cachedFont ??= fontkit.openSync(FONT_PATH);

  return cachedFont;
}

function textPath({ text, width, centre, baseline }) {
  const run = font().layout(text);
  const scale = width / run.advanceWidth;
  let cursor = centre - width / 2;

  const d = run.glyphs
    .map((glyph, index) => {
      const placed = glyph.path.scale(scale, -scale).translate(cursor, baseline).toSVG();
      cursor += run.positions[index].xAdvance * scale;

      return placed;
    })
    .join('');

  return { d, capHeight: font().capHeight * scale };
}

function chamferedRect(x, y, width, height, chamfer) {
  return [
    [x + chamfer, y],
    [x + width - chamfer, y],
    [x + width, y + chamfer],
    [x + width, y + height - chamfer],
    [x + width - chamfer, y + height],
    [x + chamfer, y + height],
    [x, y + height - chamfer],
    [x, y + chamfer],
  ];
}

const SLAB = chamferedRect(
  SLAB_BOUNDS.x,
  SLAB_BOUNDS.y,
  SLAB_BOUNDS.width,
  SLAB_BOUNDS.height,
  SLAB_BOUNDS.chamfer
);

function points(list) {
  return list.map((point) => point.join(',')).join(' ');
}

function polygon(
  list,
  fill,
  { dx = 0, dy = 0, stroke = OUTLINE_COLOR, strokeWidth = OUTLINE } = {}
) {
  return `<polygon points="${points(list)}" transform="translate(${dx} ${dy})" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>`;
}

function stickerText(d, { fill, plate, outline = OUTLINE_COLOR, stroke, depth }) {
  const copy = (color, offset) =>
    `<path d="${d}" transform="translate(${offset} ${offset})" fill="${color}" stroke="${color}" stroke-width="${stroke * 2}" stroke-linejoin="round"/>`;
  const extrusion = Array.from({ length: depth }, (_, step) => copy(plate, depth - step)).join('');

  return `${extrusion}${copy(outline, 0)}<path d="${d}" fill="${fill}"/>`;
}

function taglineChip(lift, { fill, plate, ink }) {
  const { d, capHeight } = textPath({ ...TAGLINE, baseline: TAGLINE.baseline - lift });
  const left = TAGLINE.centre - TAGLINE.width / 2 - TAGLINE.padding.x;
  const right = TAGLINE.centre + TAGLINE.width / 2 + TAGLINE.padding.x;
  const top = TAGLINE.baseline - lift - capHeight - TAGLINE.padding.y;
  const bottom = TAGLINE.baseline - lift + TAGLINE.padding.y;
  const corners = chamferedRect(left, top, right - left, bottom - top, TAGLINE.chamfer);

  return (
    polygon(corners, plate, {
      dx: CHIP_PLATE_OFFSET,
      dy: CHIP_PLATE_OFFSET,
      strokeWidth: CHIP_OUTLINE,
    }) +
    polygon(corners, fill, { strokeWidth: CHIP_OUTLINE }) +
    `<path d="${d}" fill="${ink}"/>`
  );
}

function drawing(themeId, lift) {
  const { mode, palette } = THEME_DEFINITIONS[themeId];
  const tones = createPaletteTones(palette, mode);
  const wordmark = textPath({ ...WORDMARK, baseline: WORDMARK.baseline - lift });
  const chipFill = mode === 'light' ? '#ffffff' : tones.yellow.fill;

  return [
    polygon(SLAB, tones.primary.plate, { dx: PLATE_OFFSET, dy: PLATE_OFFSET }),
    polygon(SLAB, tones.primary.fill),
    stickerText(wordmark.d, {
      fill: '#ffffff',
      plate: tones.primary.plate,
      stroke: 8,
      depth: 9,
    }),
    taglineChip(lift, {
      fill: chipFill,
      plate: tones.primary.plate,
      ink: OUTLINE_COLOR,
    }),
  ].join('');
}

function badgeBase(themeId, { cx, cy, radius }) {
  const { mode, palette } = THEME_DEFINITIONS[themeId];
  const tones = createPaletteTones(palette, mode);
  const disc = (x, y, fill) =>
    `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${OUTLINE_COLOR}" stroke-width="${OUTLINE}"/>`;

  return (
    disc(cx + BADGE_PLATE_OFFSET, cy + BADGE_PLATE_OFFSET, tones.primary.plate) +
    disc(cx, cy, OUTLINE_COLOR)
  );
}

async function renderPlatedIcon({
  themeId,
  width,
  height,
  surface,
  badge,
  badgePath,
  badgeArtRadius,
}) {
  const scale = SURFACE_LAYOUT[surface];
  const lift = badge?.textLift ?? 0;
  const offsetX = CENTRE - ART_CENTRE_X * scale;
  const offsetY = CENTRE - ART_CENTRE_Y * scale;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${CANVAS} ${CANVAS}"><g transform="translate(${offsetX} ${offsetY}) scale(${scale})">${drawing(themeId, lift)}</g>${badge ? badgeBase(themeId, badge) : ''}</svg>`;
  const art = sharp(Buffer.from(svg));

  if (!badge) {
    return art.png().toBuffer();
  }

  const unit = Math.min(width, height) / CANVAS;
  const size = Math.max(1, Math.round(((badge.radius - BADGE_RING) / badgeArtRadius) * unit));
  const badgeImage = await sharp(badgePath).resize(size, size).png().toBuffer();

  return art
    .composite([
      {
        input: badgeImage,
        left: Math.round((width - CANVAS * unit) / 2 + badge.cx * unit - size / 2),
        top: Math.round((height - CANVAS * unit) / 2 + badge.cy * unit - size / 2),
      },
    ])
    .png()
    .toBuffer();
}

function platedLetteringBottom(surface, lift = 0) {
  const scale = SURFACE_LAYOUT[surface];
  const bottom = TAGLINE.baseline - lift + TAGLINE.padding.y + CHIP_PLATE_OFFSET;

  return CENTRE + (bottom - ART_CENTRE_Y) * scale;
}

module.exports = {
  platedLetteringBottom,
  renderPlatedIcon,
};
