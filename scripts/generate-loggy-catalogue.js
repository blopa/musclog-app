/* eslint-disable no-undef */
'use strict';

/**
 * Writes `.rnstorybook/loggy/loggyCatalogue.generated.json`, the data behind the Loggy stories of
 * the Storybook catalogue: every pose's layer stack, every face, every part of the library and the
 * palette. The stories draw them with react-native-svg and the app's own `LoggyLayer`, so a part,
 * a face or a colour that changes in `assets/avatars/loggy-parts/` shows up in Storybook after
 * `npm run generate-loggy` and nowhere else needs touching.
 *
 * The file is committed and `scripts/__tests__/generateLoggyCatalogue.test.ts` fails when it is
 * stale. It is read only by the catalogue, never by the app.
 */

const fs = require('node:fs');
const path = require('node:path');

const { loadLibrary } = require('./generate-loggy-svgs');

const ROOT = path.join(__dirname, '..');
const OUTPUT_FILE = path.join(ROOT, '.rnstorybook', 'loggy', 'loggyCatalogue.generated.json');
const NOT_PARTS = new Set(['animations', 'faces']);

/** The palette classes in file order, each with its declarations and the comment after it. */
function readPaletteEntries(partsDir) {
  const text = fs.readFileSync(path.join(partsDir, 'palette.css'), 'utf8');
  const entries = [];
  const rule = /\.(s\d+)\s*\{([^}]*)\}(?:\s*\/\*([^*]*)\*\/)?/g;

  for (const [, cls, body, note] of text.matchAll(rule)) {
    const declarations = Object.fromEntries(
      body
        .split(';')
        .map((declaration) => declaration.trim())
        .filter(Boolean)
        .map((declaration) => {
          const colon = declaration.indexOf(':');

          return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim()];
        })
    );

    entries.push({ cls, declarations, note: (note ?? '').trim() });
  }

  return entries;
}

const ARGUMENT_COUNTS = { m: 2, l: 2, h: 1, v: 1, c: 6, q: 4 };
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

/**
 * The box (`[minX, minY, maxX, maxY]`) around a path's points and control points. Control points
 * can only widen it, which is the right error for a crop. The library draws with M, L, H, V, C, Q
 * and Z only (`parsePart` does not accept anything else, and no part uses an arc).
 */
function pathBounds(d) {
  const unsupported = /[^MmLlHhVvCcQqZz\d\s.,+\-eE]/.exec(d);

  if (unsupported) {
    throw new Error(`Cannot read the path command "${unsupported[0]}"`);
  }

  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  const xs = [];
  const ys = [];
  const take = (px, py) => {
    xs.push(px);
    ys.push(py);
  };

  for (const [, letter, body] of d.matchAll(/([MmLlHhVvCcQqZz])([^MmLlHhVvCcQqZz]*)/g)) {
    const lower = letter.toLowerCase();
    const relative = letter === lower;
    const numbers = (body.match(NUMBER) ?? []).map(Number);

    if (lower === 'z') {
      x = startX;
      y = startY;
      continue;
    }

    const size = ARGUMENT_COUNTS[lower];

    if (!size || numbers.length % size !== 0) {
      throw new Error(`Cannot read the path command "${letter}${body.trim()}"`);
    }

    for (let index = 0; index < numbers.length; index += size) {
      const args = numbers.slice(index, index + size);
      const originX = relative ? x : 0;
      const originY = relative ? y : 0;

      if (lower === 'h') {
        x = args[0] + originX;
      } else if (lower === 'v') {
        y = args[0] + originY;
      } else {
        for (let point = 0; point < args.length - 2; point += 2) {
          take(args[point] + originX, args[point + 1] + originY);
        }

        x = args[args.length - 2] + originX;
        y = args[args.length - 1] + originY;
      }

      take(x, y);

      if (lower === 'm' && index === 0) {
        startX = x;
        startY = y;
      }
    }
  }

  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function nodeBounds(node) {
  const boxes =
    node.tag === 'path' ? [pathBounds(node.d)] : node.children.map((child) => nodeBounds(child));

  return [
    Math.min(...boxes.map((box) => box[0])),
    Math.min(...boxes.map((box) => box[1])),
    Math.max(...boxes.map((box) => box[2])),
    Math.max(...boxes.map((box) => box[3])),
  ];
}

function round(box) {
  return box.map((value) => Math.round(value * 10) / 10);
}

function partDirectories(partsDir) {
  return fs
    .readdirSync(partsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !NOT_PARTS.has(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/** Everything the Loggy stories need, as plain data. */
function buildCatalogueData(library = loadLibrary()) {
  const { manifest, partsDir } = library;

  const poses = Object.fromEntries(
    Object.entries(manifest.poses).map(([name, spec]) => [
      name,
      {
        viewBox: spec.viewBox,
        face: spec.face,
        upper: spec.animated?.upper ?? [],
        layers: spec.layers,
      },
    ])
  );

  const parts = {};

  for (const id of partDirectories(partsDir)) {
    const variants = fs
      .readdirSync(path.join(partsDir, id))
      .filter((file) => file.endsWith('.svg'))
      .map((file) => file.replace(/\.svg$/, ''))
      .sort();

    for (const variant of variants) {
      parts[`${id}/${variant}`] = library.part(`${id}/${variant}`);
    }
  }

  const faces = Object.fromEntries(manifest.faceOrder.map((name) => [name, library.face(name)]));

  return {
    palette: readPaletteEntries(partsDir),
    faceOrder: manifest.faceOrder,
    faces,
    parts,
    poses,
    bounds: Object.fromEntries(
      Object.entries(parts).map(([ref, node]) => [ref, round(nodeBounds(node))])
    ),
  };
}

/** One entry per line, so a changed part is a one-line diff. */
function serializeCatalogue(data = buildCatalogueData()) {
  const section = (value) =>
    Array.isArray(value)
      ? JSON.stringify(value)
      : `{\n${Object.entries(value)
          .map(([key, entry]) => `    ${JSON.stringify(key)}: ${JSON.stringify(entry)}`)
          .join(',\n')}\n  }`;

  return `{\n${Object.entries(data)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${section(value)}`)
    .join(',\n')}\n}\n`;
}

function main() {
  const text = serializeCatalogue();

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, text);
  console.log(`wrote ${path.relative(ROOT, OUTPUT_FILE)} (${Math.round(text.length / 1024)} KB)`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { OUTPUT_FILE, buildCatalogueData, pathBounds, serializeCatalogue };
