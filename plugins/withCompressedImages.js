/**
 * Shrinks the images prebuild writes into the native projects, the way TinyPNG would: Expo's splash
 * and icon steps write full-colour PNGs, and its launcher icons are PNG data in `.webp` files.
 *
 * List it before `expo-splash-screen` and `withThemeAppIcons`: dangerous mods run in reverse, and
 * this one has to run after theirs.
 */

const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PNG_OPTIONS = Object.freeze({
  palette: true,
  quality: 90,
  effort: 10,
  compressionLevel: 9,
  dither: 0,
});
const WEBP_OPTIONS = Object.freeze({ quality: 90, alphaQuality: 100, effort: 6 });
/** As small as lossy WebP on the few default launcher icons, and much closer to the original. */
const NEAR_LOSSLESS_OPTIONS = Object.freeze({ nearLossless: true, quality: 60, effort: 6 });

/** Nine-patches keep their stretch markers in exact pixel values. */
const COMPRESSIBLE_IMAGE = /(?<!\.9)\.(png|webp)$/;

async function compressImage(file) {
  const input = await fs.promises.readFile(file);
  const isWebp = file.endsWith('.webp');
  // Lossy WebP loses a little more each time it is encoded again.
  if (isWebp && input.toString('latin1', 8, 12) === 'WEBP') {
    return;
  }

  // Loaded lazily: reading app.json must not require the native image library.
  const image = require('sharp')(input);
  const output = await (
    isWebp ? image.webp(NEAR_LOSSLESS_OPTIONS) : image.png(PNG_OPTIONS)
  ).toBuffer();
  if (output.length < input.length) {
    await fs.promises.writeFile(file, output);
  }
}

async function compressImagesIn(directory) {
  for (const name of await fs.promises.readdir(directory, { recursive: true })) {
    if (COMPRESSIBLE_IMAGE.test(name)) {
      await compressImage(path.join(directory, name));
    }
  }
}

const withCompressedAndroidImages = (config) =>
  withDangerousMod(config, [
    'android',
    async (config) => {
      const { platformProjectRoot } = config.modRequest;
      await compressImagesIn(path.join(platformProjectRoot, 'app', 'src', 'main', 'res'));
      return config;
    },
  ]);

const withCompressedIosImages = (config) =>
  withDangerousMod(config, [
    'ios',
    async (config) => {
      const { platformProjectRoot, projectName } = config.modRequest;
      await compressImagesIn(path.join(platformProjectRoot, projectName, 'Images.xcassets'));
      return config;
    },
  ]);

function withCompressedImages(config) {
  return withCompressedIosImages(withCompressedAndroidImages(config));
}

module.exports = withCompressedImages;
module.exports.PNG_OPTIONS = PNG_OPTIONS;
module.exports.WEBP_OPTIONS = WEBP_OPTIONS;
module.exports.compressImage = compressImage;
module.exports.compressImagesIn = compressImagesIn;
