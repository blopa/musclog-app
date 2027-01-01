'use strict';

const { Buffer } = require('node:buffer');
const { mkdirSync } = require('node:fs');
const { dirname, join } = require('node:path');
const fontkit = require('fontkit');
const sharp = require('sharp');

const { PNG_OPTIONS } = require('../plugins/withCompressedImages');

const ASSETS_DIRECTORY = join(dirname(require.resolve('../package.json')), 'assets');
const OUTPUT_DIRECTORY = join(ASSETS_DIRECTORY, 'camera-widget-layers');
const FONT_PATH = require.resolve('platework/assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf');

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
// An apple with a plus taking a bite out of it, in the space the barcode viewfinder takes.
const APPLE_WITH_PLUS = Object.freeze({
  stem: 'M222 112Q230 84 258 72',
  solids: [
    'M220 122C196 100 134 108 134 174C134 226 170 276 198 276C208 276 212 270 222 270C232 270 236 276 246 276C260 276 274 264 286 246A58 58 0 0 1 310 138C282 102 242 104 220 122Z',
    'M308 156h26v30h30v26h-30v30h-26v-30h-30v-26h30z',
  ],
});
const STEM_WIDTH = 20;
const ICON_SIZE = 512;
const ICON_VIEW_BOX = '126 61 246 224';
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

function insetSquare(origin, side, chamfer, by) {
  return chamferedSquare(origin + by, side - by * 2, chamfer - by * (2 - Math.SQRT2));
}

function stroke(d, width, fill) {
  return `<path d="${d}" fill="${fill}" stroke="#fff" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const GLYPHS = Object.freeze({
  '': { line: BRACKETS, lineWidth: BRACKET_WIDTH, solids: BARS },
  'food-': { line: APPLE_WITH_PLUS.stem, lineWidth: STEM_WIDTH, solids: APPLE_WITH_PLUS.solids },
});

function glyphPaths({ line, lineWidth, solids }, grow) {
  return `${stroke(line, lineWidth + grow * 2, 'none')}${stroke(solids.join(''), grow * 2, '#fff')}`;
}

function mark(glyph, grow, offset = 0) {
  return `<g transform="translate(${offset} ${offset})">${glyphPaths(glyph, grow)}${stroke(wordmarkPath(WORDMARK), grow * 2, '#fff')}</g>`;
}

function markLayers(prefix, glyph) {
  return {
    [`${prefix}mark-shadow`]: () =>
      Array.from({ length: SHADOW_DEPTH }, (_, step) => mark(glyph, MARK_OUTLINE, step + 1)).join(
        ''
      ),
    [`${prefix}mark-edge`]: () => mark(glyph, MARK_OUTLINE),
    [`${prefix}mark`]: () => mark(glyph, 0),
  };
}

const LAYERS = Object.freeze({
  'plate-edge': () => chamferedSquare(PLATE_OFFSET, FACE, CHAMFER),
  plate: () => insetSquare(PLATE_OFFSET, FACE, CHAMFER, OUTLINE),
  edge: () => chamferedSquare(0, FACE, CHAMFER),
  face: () => insetSquare(0, FACE, CHAMFER, OUTLINE),
  ...Object.assign(
    {},
    ...Object.entries(GLYPHS).map(([prefix, glyph]) => markLayers(prefix, glyph))
  ),
});

async function writePng(path, size, viewBox, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${body}</svg>`;
  await sharp(Buffer.from(svg)).png(PNG_OPTIONS).toFile(path);
}

async function generate() {
  mkdirSync(OUTPUT_DIRECTORY, { recursive: true });

  for (const [name, draw] of Object.entries(LAYERS)) {
    await writePng(
      join(OUTPUT_DIRECTORY, `${name}.png`),
      OUTPUT_SIZE,
      `0 0 ${CANVAS} ${CANVAS}`,
      draw()
    );
  }

  await writePng(
    join(ASSETS_DIRECTORY, 'log-food-widget.png'),
    ICON_SIZE,
    ICON_VIEW_BOX,
    glyphPaths(GLYPHS['food-'], 0)
  );
}

generate().catch((error) => {
  console.error(error);
  process.exit(1);
});
