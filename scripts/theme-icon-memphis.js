'use strict';

const { Buffer } = require('node:buffer');
const fontkit = require('fontkit');
const sharp = require('sharp');

const { MEMPHIS_SWATCHES, MEMPHIS_TONES } = require('../theme.skin');

const CANVAS = 1024;
const CENTRE = CANVAS / 2;
const FONT_PATH = require.resolve('../assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf');

/**
 * How the drawing sits in a 1024 canvas. The adaptive art has to survive a round launcher mask,
 * while the iOS icon shows its whole square.
 */
const SURFACE_LAYOUT = Object.freeze({
  adaptive: Object.freeze({ scale: 0.96, drop: 0 }),
  opaque: Object.freeze({ scale: 1.24, drop: 14 }),
});

const OUTLINE = 12;
const PLATE_OFFSET = 34;
const BADGE_PLATE_OFFSET = 14;
/** The badge art is drawn this much inside its placement, so the black ring shows round it. */
const BADGE_RING = 4;

const SLAB = [
  [306, 300],
  [756, 286],
  [782, 318],
  [760, 662],
  [684, 728],
  [262, 742],
  [236, 710],
  [250, 366],
];

const WORDMARK = Object.freeze({ text: 'Musclog', width: 468, baseline: 516, centre: 510 });
const TAGLINE = Object.freeze({
  text: 'LIFT, LOG, REPEAT',
  width: 392,
  baseline: 607,
  centre: 506,
  tilt: -4,
  padding: Object.freeze({ x: 22, y: 18 }),
});

let cachedFont;

function font() {
  cachedFont ??= fontkit.openSync(FONT_PATH);

  return cachedFont;
}

/** A line of text as one outline path, `width` wide and centred on `centre`. */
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

function points(list) {
  return list.map((point) => point.join(',')).join(' ');
}

function polygon(list, fill, { dx = 0, dy = 0, stroke = MEMPHIS_SWATCHES.black } = {}) {
  return `<polygon points="${points(list)}" transform="translate(${dx} ${dy})" fill="${fill}" stroke="${stroke}" stroke-width="${OUTLINE}" stroke-linejoin="round"/>`;
}

function outlinedLine(d, color, thickness) {
  const line = (stroke, width) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

  return line(MEMPHIS_SWATCHES.black, thickness + OUTLINE * 1.4) + line(color, thickness);
}

/** Text with a black outline and a hard extrusion, as the app's `StickerText` draws it. */
function stickerText(d, { fill, plate, stroke, depth }) {
  const copy = (color, offset) =>
    `<path d="${d}" transform="translate(${offset} ${offset})" fill="${color}" stroke="${color}" stroke-width="${stroke * 2}" stroke-linejoin="round"/>`;
  const extrusion = Array.from({ length: depth }, (_, step) => copy(plate, depth - step)).join('');

  return `${extrusion}${copy(MEMPHIS_SWATCHES.black, 0)}<path d="${d}" fill="${fill}"/>`;
}

function squiggle({ x, y, width, amplitude, periods }) {
  const segments = 48;
  const d = Array.from({ length: segments + 1 }, (_, index) => {
    const px = x + (width * index) / segments;
    const py = y - amplitude * Math.sin((2 * Math.PI * periods * index) / segments);

    return `${index === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join('');

  return outlinedLine(d, MEMPHIS_SWATCHES.lightCyan, 18);
}

function halftone({ x, y, columns, rows, gap }) {
  const dots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const fade = 1 - (column / columns + row / rows) / 2;
      dots.push(
        `<circle cx="${x + column * gap}" cy="${y + row * gap}" r="${(3 + 5 * fade).toFixed(1)}" fill="${MEMPHIS_SWATCHES.purple}"/>`
      );
    }
  }

  return dots.join('');
}

function taglineChip(lift) {
  const { d, capHeight } = textPath({ ...TAGLINE, baseline: TAGLINE.baseline - lift });
  const tone = MEMPHIS_TONES.yellow;
  const left = TAGLINE.centre - TAGLINE.width / 2 - TAGLINE.padding.x;
  const right = TAGLINE.centre + TAGLINE.width / 2 + TAGLINE.padding.x;
  const top = TAGLINE.baseline - lift - capHeight - TAGLINE.padding.y;
  const bottom = TAGLINE.baseline - lift + TAGLINE.padding.y;
  const corners = [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ];
  const middle = (top + bottom) / 2;

  return `<g transform="rotate(${TAGLINE.tilt} ${TAGLINE.centre} ${middle})">${polygon(corners, tone.plate, { dx: 14, dy: 14 })}${polygon(corners, tone.fill)}<path d="${d}" fill="${tone.ink}"/></g>`;
}

function drawing(lift, light) {
  const { primary, pink } = MEMPHIS_TONES;
  const wordmark = textPath({ ...WORDMARK, baseline: WORDMARK.baseline - lift });

  return [
    polygon(SLAB, pink.fill, { dx: PLATE_OFFSET, dy: PLATE_OFFSET }),
    polygon(SLAB, light ? MEMPHIS_TONES.paper.fill : primary.fill),
    halftone({ x: 288, y: 660, columns: 5, rows: 3, gap: 25 }),
    stickerText(wordmark.d, {
      fill: light ? primary.fill : MEMPHIS_TONES.paper.fill,
      plate: primary.plate,
      stroke: 9,
      depth: 12,
    }),
    taglineChip(lift),
    squiggle({ x: 532, y: 290, width: 210, amplitude: 20, periods: 3 }),
    outlinedLine('M286 322 L258 301 M314 296 L304 264', MEMPHIS_SWATCHES.yellow, 18),
    polygon(
      [
        [512, 190],
        [556, 254],
        [468, 254],
      ],
      pink.fill
    ),
  ].join('');
}

function badgeBase({ cx, cy, radius }) {
  const disc = (x, y, fill) =>
    `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${MEMPHIS_SWATCHES.black}" stroke-width="${OUTLINE}"/>`;

  return (
    disc(cx + BADGE_PLATE_OFFSET, cy + BADGE_PLATE_OFFSET, MEMPHIS_TONES.primary.plate) +
    disc(cx, cy, MEMPHIS_SWATCHES.black)
  );
}

/**
 * The Retro icon: the skin's cut slab on a hard plate, with its sticker lettering and decoration,
 * drawn from shapes so it shares no art with the glossy tile. `badge` is a `BADGE_PLACEMENT` entry.
 */
async function renderMemphisIcon({
  width,
  height,
  surface,
  badge,
  badgePath,
  badgeArtRadius,
  light = false,
}) {
  const { scale, drop } = SURFACE_LAYOUT[surface];
  const lift = badge?.textLift ?? 0;
  const offset = CENTRE * (1 - scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${CANVAS} ${CANVAS}"><g transform="translate(${offset} ${offset + drop}) scale(${scale})">${drawing(lift, light)}</g>${badge ? badgeBase(badge) : ''}</svg>`;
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

/** The lowest point of the lettering's chip, in the 1024 canvas, for placing the badge under it. */
function memphisLetteringBottom(surface, lift = 0) {
  const { scale, drop } = SURFACE_LAYOUT[surface];
  const halfWidth = TAGLINE.width / 2 + TAGLINE.padding.x;
  const tiltDrop = halfWidth * Math.sin((Math.abs(TAGLINE.tilt) * Math.PI) / 180);
  const bottom = TAGLINE.baseline - lift + TAGLINE.padding.y + tiltDrop;

  return CENTRE + (bottom - CENTRE) * scale + drop;
}

module.exports = {
  memphisLetteringBottom,
  renderMemphisIcon,
};
