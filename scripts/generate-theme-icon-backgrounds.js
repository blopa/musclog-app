'use strict';

const { mkdir, writeFile } = require('node:fs/promises');
const { Buffer } = require('node:buffer');
const path = require('node:path');
const sharp = require('sharp');

const { themeIconBackgroundColor, themeIconFileName } = require('../constants/themeAppIcons');
const {
  DEFAULT_THEME_BY_MODE,
  NEW_INSTALL_LOOK,
  skinIdOf,
  THEME_DEFINITIONS,
  THEME_IDS,
} = require('../theme.registry');
const { renderMemphisIcon } = require('./theme-icon-memphis');
const { renderPlatedIcon } = require('./theme-icon-plated');

const SPLASH_LOADING_FILE_NAME = 'splash-loading.webp';
const SPLASH_LOADING_SIZE = 512;
const SPLASH_LOADING_QUALITY = 90;
const FAVICON_SIZE = 96;

const RECOLOR_STOPS = [
  { at: 0, token: 'brandBright' },
  { at: 1, token: 'statusInfo' },
];
/**
 * Where the supporter badge goes, in a 1024 canvas: its centre, its radius, and how far the
 * lettering moves up to make room. The two outputs are cropped differently, so they differ:
 * - `adaptive` (transparent art, the Android foreground): launchers cut it to their own shape, so
 *   the badge stays inside the adaptive-icon safe zone (radius 313 around the centre) and the
 *   lettering, which ends at y 660, moves up to clear it.
 * - `opaque` (the iOS icon): the whole square shows, so the badge sits in the tile's bottom-right
 *   corner, below the lettering.
 */
const BADGE_PLACEMENT = Object.freeze({
  adaptive: Object.freeze({ cx: 680, cy: 686, radius: 70, textLift: 50 }),
  opaque: Object.freeze({ cx: 768, cy: 772, radius: 78, textLift: 0 }),
});
const BADGE_CANVAS = 1024;
/** The badge art's disc, outline included, as a share of the art's width (79 of 160). */
const BADGE_ART_RADIUS = 79 / 160;
const BACKDROP_SHADE = Object.freeze({ top: 0.4, bottom: 0.35 });
const PALETTE_THEME_ID_OVERRIDES = {
  'kinetic-depth': 'kinetic-light',
  'kinetic-light': 'kinetic-depth',
};
const LIGHT_ICON_BLUE = '#1d6fd6';

function iconPalette(themeId) {
  const { mode, palette } = THEME_DEFINITIONS[PALETTE_THEME_ID_OVERRIDES[themeId] ?? themeId];

  return mode === 'light' ? { ...palette, statusInfo: LIGHT_ICON_BLUE } : palette;
}

async function renderStandaloneIcon() {
  if (skinIdOf(NEW_INSTALL_LOOK.themeId, NEW_INSTALL_LOOK.isPlated) !== 'plated') {
    throw new Error('The standalone icon requires the new install look to use the plated skin.');
  }

  return renderPlatedIcon({
    themeId: NEW_INSTALL_LOOK.themeId,
    surface: 'play',
    width: 512,
    height: 512,
    badge: null,
  });
}

/** A browser tab is tiny, so the launcher margin around the art is cut off. */
function renderFavicon(sourcePath) {
  return sharp(sourcePath)
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 40 })
    .resize(FAVICON_SIZE, FAVICON_SIZE, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
}

async function generateFavicons({ themeIconDirectory, faviconDirectory, defaultFaviconPath }) {
  await mkdir(faviconDirectory, { recursive: true });

  for (const themeId of THEME_IDS) {
    for (const plated of [false, true]) {
      const fileName = themeIconFileName(themeId, { plated });
      const favicon = await renderFavicon(path.join(themeIconDirectory, fileName));
      await writeFile(path.join(faviconDirectory, fileName), favicon);

      if (themeId === NEW_INSTALL_LOOK.themeId && plated === NEW_INSTALL_LOOK.isPlated) {
        await writeFile(defaultFaviconPath, favicon);
      }
    }
  }
}

function parseHexColor(hex) {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
}

function interpolateColor(stops, position) {
  const upperIndex = stops.findIndex((stop) => stop.at >= position);
  if (upperIndex <= 0) {
    return stops[Math.max(0, upperIndex)].color;
  }

  const lower = stops[upperIndex - 1];
  const upper = stops[upperIndex];
  const mix = (position - lower.at) / (upper.at - lower.at);
  return lower.color.map((channel, index) =>
    Math.round(channel + (upper.color[index] - channel) * mix)
  );
}

function recolorPixels(data, width, height, palette) {
  const stops = RECOLOR_STOPS.map(({ at, token }) => ({
    at,
    color: parseHexColor(palette[token]),
  }));
  const visibleRows = new Uint8Array(height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      if (data[offset + 3] > 0) {
        visibleRows[y] = 1;
      }
    }
  }

  let firstVisibleRow = visibleRows.findIndex((visible) => visible === 1);
  if (firstVisibleRow === -1) {
    firstVisibleRow = 0;
  }

  let lastVisibleRow = height - 1;
  while (lastVisibleRow > firstVisibleRow && visibleRows[lastVisibleRow] === 0) {
    lastVisibleRow -= 1;
  }

  const visibleHeight = Math.max(1, lastVisibleRow - firstVisibleRow);
  for (let y = 0; y < height; y += 1) {
    const position = visibleHeight > 0 ? (y - firstVisibleRow) / visibleHeight : 0;
    const color = interpolateColor(stops, Math.max(0, Math.min(1, position)));
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      if (data[offset + 3] === 0) {
        continue;
      }

      for (let channel = 0; channel < 3; channel += 1) {
        data[offset + channel] = color[channel];
      }
    }
  }

  return data;
}

/** The lettering (moved up if the placement asks) and the badge, sized to the artwork. */
async function supporterLayers(placement, { badgePath, textPath, width, height }) {
  const scale = width / BADGE_CANVAS;
  const lift = Math.round((placement.textLift * height) / BADGE_CANVAS);
  const text =
    lift > 0
      ? await sharp(textPath)
          .extract({ left: 0, top: lift, width, height: height - lift })
          .extend({ bottom: lift, background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png()
          .toBuffer()
      : textPath;
  const size = Math.max(1, Math.round((placement.radius / BADGE_ART_RADIUS) * scale));
  const badge = await sharp(badgePath).resize(size, size).png().toBuffer();

  return [
    { input: text, blend: 'over' },
    {
      input: badge,
      blend: 'over',
      left: Math.round(placement.cx * scale - size / 2),
      top: Math.round((placement.cy * height) / BADGE_CANVAS - size / 2),
    },
  ];
}

function shadeColor(hex, share) {
  const channels = parseHexColor(hex).map((channel) => Math.round(channel * (1 - share)));

  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function iosBackdropColors(themeId, { plated = false } = {}) {
  if (themeId !== DEFAULT_THEME_BY_MODE.dark || plated) {
    const surface = themeIconBackgroundColor(themeId);

    return { top: surface, bottom: surface };
  }

  const palette = iconPalette(themeId);

  return {
    top: shadeColor(palette[RECOLOR_STOPS[0].token], BACKDROP_SHADE.top),
    bottom: shadeColor(palette[RECOLOR_STOPS[1].token], BACKDROP_SHADE.bottom),
  };
}

function backdropSvg({ top, bottom }, width, height) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="backdrop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#backdrop)"/></svg>`
  );
}

async function generateThemeIconBackgrounds(options = {}) {
  const repositoryRoot = path.dirname(require.resolve('../theme.registry'));
  const sourcePath = options.sourcePath ?? path.join(repositoryRoot, 'assets', 'icon-bg-color.png');
  const glassEffectPath =
    options.glassEffectPath ?? path.join(repositoryRoot, 'assets', 'icon-bg-glass-effect.png');
  const textPath = options.textPath ?? path.join(repositoryRoot, 'assets', 'icon-bg-text.png');
  const outputDirectory =
    options.outputDirectory ?? path.join(repositoryRoot, 'assets', 'theme-icons');
  const badgePath =
    options.badgePath ?? path.join(repositoryRoot, 'assets', 'icon-supporter-badge.svg');
  const logger = options.logger ?? console;
  const { data, info } = await sharp(sourcePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.channels !== 4) {
    throw new Error(`Expected RGBA source pixels, received ${info.channels} channels.`);
  }

  const glassInfo = await sharp(glassEffectPath).metadata();
  if (glassInfo.width !== info.width || glassInfo.height !== info.height) {
    throw new Error(
      `Glass effect image must be ${info.width}x${info.height}; received ${glassInfo.width}x${glassInfo.height}.`
    );
  }

  const textInfo = await sharp(textPath).metadata();
  if (textInfo.width !== info.width || textInfo.height !== info.height) {
    throw new Error(
      `Text image must be ${info.width}x${info.height}; received ${textInfo.width}x${textInfo.height}.`
    );
  }

  const adaptiveBadge = await supporterLayers(BADGE_PLACEMENT.adaptive, {
    badgePath,
    textPath,
    width: info.width,
    height: info.height,
  });
  const opaqueBadge = await supporterLayers(BADGE_PLACEMENT.opaque, {
    badgePath,
    textPath,
    width: info.width,
    height: info.height,
  });
  const glassLayer = { input: glassEffectPath, blend: 'over' };

  // Each skin draws its own artwork: `adaptive` is the transparent icon, `opaque` the one that goes
  // on the iOS backdrop.
  const drawGlossy = async (themeId, badged) => {
    const pixels = Buffer.from(data);
    recolorPixels(pixels, info.width, info.height, iconPalette(themeId));
    const compose = (layers) =>
      sharp(pixels, { raw: { channels: 4, height: info.height, width: info.width } })
        .composite(layers)
        .png()
        .toBuffer();

    if (!badged) {
      const artwork = await compose([glassLayer, { input: textPath, blend: 'over' }]);

      return { adaptive: artwork, opaque: artwork };
    }

    return {
      adaptive: await compose([glassLayer, ...adaptiveBadge]),
      opaque: await compose([glassLayer, ...opaqueBadge]),
    };
  };

  const drawBySkin = {
    flat: drawGlossy,
    plated: async (themeId, badged) => {
      const draw = (surface) =>
        renderPlatedIcon({
          themeId,
          width: info.width,
          height: info.height,
          surface,
          badge: badged ? BADGE_PLACEMENT[surface] : null,
          badgePath,
          badgeArtRadius: BADGE_ART_RADIUS,
        });

      return { adaptive: await draw('adaptive'), opaque: await draw('opaque') };
    },
    memphis: async (themeId, badged) => {
      const draw = (surface) =>
        renderMemphisIcon({
          width: info.width,
          height: info.height,
          surface,
          badge: badged ? BADGE_PLACEMENT[surface] : null,
          badgePath,
          badgeArtRadius: BADGE_ART_RADIUS,
          light: THEME_DEFINITIONS[themeId].mode === 'light',
        });

      return { adaptive: await draw('adaptive'), opaque: await draw('opaque') };
    },
  };

  const opaqueDirectory = path.join(outputDirectory, 'opaque');
  await mkdir(opaqueDirectory, { recursive: true });
  const generated = [];
  for (const themeId of THEME_IDS) {
    for (const plated of [false, true]) {
      for (const badged of [false, true]) {
        const fileName = themeIconFileName(themeId, { badged, plated });
        const outputPath = path.join(outputDirectory, fileName);
        const { adaptive, opaque } = await drawBySkin[skinIdOf(themeId, plated)](themeId, badged);
        await writeFile(outputPath, adaptive);

        await sharp(backdropSvg(iosBackdropColors(themeId, { plated }), info.width, info.height))
          .composite([{ input: opaque }])
          .removeAlpha()
          .png()
          .toFile(path.join(opaqueDirectory, fileName));
        generated.push(outputPath);
      }
    }
  }

  await sharp(await renderStandaloneIcon())
    .resize(SPLASH_LOADING_SIZE, SPLASH_LOADING_SIZE)
    .webp({ quality: SPLASH_LOADING_QUALITY })
    .toFile(path.join(outputDirectory, SPLASH_LOADING_FILE_NAME));

  logger.log(
    `Generated ${generated.length} theme icon backgrounds (plain and supporter) in ${outputDirectory} (opaque copies in ${opaqueDirectory}).`
  );
  return generated;
}

if (require.main === module) {
  const repositoryRoot = path.dirname(require.resolve('../theme.registry'));
  generateThemeIconBackgrounds()
    .then(async () => {
      await generateFavicons({
        themeIconDirectory: path.join(repositoryRoot, 'assets', 'theme-icons'),
        faviconDirectory: path.join(repositoryRoot, 'public', 'images', 'favicons'),
        defaultFaviconPath: path.join(repositoryRoot, 'assets', 'favicon.png'),
      });
      const iconBuffer = await renderStandaloneIcon();
      const iconPath = path.join(
        repositoryRoot,
        'android',
        'play',
        'metadata',
        'en-US',
        'images',
        'icon.png'
      );
      await writeFile(iconPath, iconBuffer);
      console.log(`Wrote transparent Google Play icon to ${iconPath}.`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}

module.exports = {
  BADGE_PLACEMENT,
  generateFavicons,
  generateThemeIconBackgrounds,
  renderStandaloneIcon,
  interpolateColor,
  iosBackdropColors,
  recolorPixels,
};
