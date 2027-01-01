#!/usr/bin/env node
/* eslint-disable no-undef */
const fs = require('fs');
const path = require('path');

const { WEBSITE_LOCALES } = require('../components/website/localeRoutes');

const ROOT = path.join(__dirname, '..');
const SCREENSHOTS_DIR = path.join(ROOT, 'screenshots', 'google-play', 'phone');
const OUTPUT_DIR = path.join(ROOT, 'public', 'images', 'guide');
const FALLBACK_LANGUAGE = 'en-US';
const WIDTH = 720;
const QUALITY = 80;
const PICTURES = { home: '01-home.png', food: '04-food.png' };

function captureFor(language, capture, exists = fs.existsSync) {
  const own = path.join(SCREENSHOTS_DIR, language, capture);

  return exists(own) ? own : path.join(SCREENSHOTS_DIR, FALLBACK_LANGUAGE, capture);
}

function guideImages(exists = fs.existsSync) {
  return WEBSITE_LOCALES.flatMap(({ prefix, language }) =>
    Object.entries(PICTURES).map(([name, capture]) => ({
      source: captureFor(language, capture, exists),
      output: path.join(OUTPUT_DIR, prefix, `${name}.webp`),
    }))
  );
}

function isFresh({ source, output }) {
  return fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(source).mtimeMs;
}

async function main() {
  const stale = guideImages().filter((image) => !isFresh(image));

  if (stale.length > 0) {
    const sharp = require('sharp');

    for (const { source, output } of stale) {
      fs.mkdirSync(path.dirname(output), { recursive: true });
      await sharp(source).resize({ width: WIDTH }).webp({ quality: QUALITY }).toFile(output);
    }
  }

  console.log(
    `generate-guide-images: ${stale.length} written to ${path.relative(ROOT, OUTPUT_DIR)}`
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { PICTURES, guideImages };
