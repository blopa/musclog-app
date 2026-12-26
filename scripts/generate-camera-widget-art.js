'use strict';

const { Buffer } = require('node:buffer');
const { mkdirSync } = require('node:fs');
const { dirname, join } = require('node:path');
const fontkit = require('fontkit');
const sharp = require('sharp');

const OUTPUT_DIRECTORY = join(
  dirname(require.resolve('../package.json')),
  'assets',
  'camera-widget-layers'
);
const FONT_PATH = require.resolve('../assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf');

// The canvas is the whole tile, offset plate included; the face stops PLATE_OFFSET short of it.
const CANVAS = 512;
const OUTPUT_SIZE = 256;
const PLATE_OFFSET = 32;
const FACE = CANVAS - PLATE_OFFSET;
const OUTLINE = 16;
const CHAMFER = 56;
const MARK_OUTLINE = 10;
const SHADOW_DEPTH = 14;
const BRACKET_WIDTH = 28;

const BRACKETS =
  'M136 126V100Q136 74 162 74H188 M292 74H318Q344 74 344 100V126 M344 226V252Q344 278 318 278H292 M188 278H162Q136 278 136 252V226';
const BARS = [
  [176, 16],
  [222, 36],
  [288, 16],
].map(([x, width]) => `M${x} 130h${width}v92h-${width}z`);
const WORDMARK = Object.freeze({ text: 'Musclog', width: 348, centre: 236, baseline: 404 });

function wordmarkPath({ text, width, centre, baseline }) {
  const font = fontkit.openSync(FONT_PATH);
  const run = font.layout(text);
  const scale = width / run.advanceWidth;
  let cursor = centre - width / 2;

  return run.glyphs
    .map((glyph, index) => {
      const placed = glyph.path.scale(scale, -scale).translate(cursor, baseline).toSVG();
      cursor += run.positions[index].xAdvance * scale;

      return placed;
    })
    .join('');
}

function chamferedSquare(origin, side, chamfer) {
  const near = origin + chamfer;
  const far = origin + side - chamfer;
  const end = origin + side;

  return `<polygon fill="#fff" points="${near},${origin} ${far},${origin} ${end},${near} ${end},${far} ${far},${end} ${near},${end} ${origin},${far} ${origin},${near}"/>`;
}

// An octagon inset by `by` keeps parallel diagonals when its chamfer shrinks by by * (2 - √2).
function insetSquare(origin, side, chamfer, by) {
  return chamferedSquare(origin + by, side - by * 2, chamfer - by * (2 - Math.SQRT2));
}

function mark(grow, offset = 0) {
  const solid = [wordmarkPath(WORDMARK), ...BARS].join('');
  const stroke = (d, width, fill) =>
    `<path d="${d}" fill="${fill}" stroke="#fff" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

  return `<g transform="translate(${offset} ${offset})">${stroke(BRACKETS, BRACKET_WIDTH + grow * 2, 'none')}${stroke(solid, grow * 2, '#fff')}</g>`;
}

const LAYERS = Object.freeze({
  'plate-edge': () => chamferedSquare(PLATE_OFFSET, FACE, CHAMFER),
  plate: () => insetSquare(PLATE_OFFSET, FACE, CHAMFER, OUTLINE),
  edge: () => chamferedSquare(0, FACE, CHAMFER),
  face: () => insetSquare(0, FACE, CHAMFER, OUTLINE),
  'mark-shadow': () =>
    Array.from({ length: SHADOW_DEPTH }, (_, step) => mark(MARK_OUTLINE, step + 1)).join(''),
  'mark-edge': () => mark(MARK_OUTLINE),
  mark: () => mark(0),
});

async function generate() {
  mkdirSync(OUTPUT_DIRECTORY, { recursive: true });

  for (const [name, draw] of Object.entries(LAYERS)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OUTPUT_SIZE}" height="${OUTPUT_SIZE}" viewBox="0 0 ${CANVAS} ${CANVAS}">${draw()}</svg>`;
    await sharp(Buffer.from(svg))
      .png({ compressionLevel: 9 })
      .toFile(join(OUTPUT_DIRECTORY, `${name}.png`));
  }
}

generate().catch((error) => {
  console.error(error);
  process.exit(1);
});
