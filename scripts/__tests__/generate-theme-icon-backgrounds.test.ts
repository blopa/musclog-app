import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import sharp from 'sharp';

const { themeIconFileName } = require('../../constants/themeAppIcons') as {
  themeIconFileName: (themeId: string, options?: { badged?: boolean; plated?: boolean }) => string;
};
const { skinIdOf, THEME_DEFINITIONS, THEME_IDS } = require('../../theme.registry') as {
  skinIdOf: (themeId: string, isPlated?: boolean) => string;
  THEME_DEFINITIONS: Record<string, { palette: Record<string, string> }>;
  THEME_IDS: string[];
};
const PLATED_THEME_IDS = THEME_IDS.filter((themeId) => skinIdOf(themeId, true) === 'plated');
const MEMPHIS_THEME_IDS = THEME_IDS.filter((themeId) => skinIdOf(themeId, true) === 'memphis');
type Placement = { cx: number; cy: number; radius: number; textLift: number };
const {
  BADGE_PLACEMENT,
  generateFavicons,
  generateThemeIconBackgrounds,
  iosBackdropColors,
  recolorPixels,
  renderGooglePlayIcon,
} = require('../generate-theme-icon-backgrounds') as {
  BADGE_PLACEMENT: { adaptive: Placement; opaque: Placement };
  generateFavicons: (options: {
    defaultFaviconPath: string;
    faviconDirectory: string;
    themeIconDirectory: string;
  }) => Promise<void>;
  generateThemeIconBackgrounds: (options: {
    badgePath?: string;
    glassEffectPath: string;
    logger: { log: (message: string) => void };
    outputDirectory: string;
    sourcePath: string;
    textPath: string;
  }) => Promise<string[]>;
  iosBackdropColors: (
    themeId: string,
    options?: { plated?: boolean }
  ) => {
    top: string;
    bottom: string;
  };
  recolorPixels: (
    data: Buffer,
    width: number,
    height: number,
    palette: Record<string, string>
  ) => Buffer;
  renderGooglePlayIcon: () => Promise<Buffer>;
};
const { memphisLetteringBottom, renderMemphisIcon } = require('../theme-icon-memphis') as {
  memphisLetteringBottom: (surface: 'adaptive' | 'opaque', lift?: number) => number;
  renderMemphisIcon: (options: {
    badge: Placement | null;
    badgeArtRadius: number;
    badgePath: string;
    height: number;
    surface: 'adaptive' | 'opaque';
    width: number;
  }) => Promise<Buffer>;
};
const { platedLetteringBottom, renderPlatedIcon } = require('../theme-icon-plated') as {
  platedLetteringBottom: (surface: 'adaptive' | 'opaque', lift?: number) => number;
  renderPlatedIcon: (options: {
    badge: Placement | null;
    badgeArtRadius: number;
    badgePath: string;
    height: number;
    surface: 'adaptive' | 'opaque';
    themeId: string;
    width: number;
  }) => Promise<Buffer>;
};

describe('generate-theme-icon-backgrounds', () => {
  it('renders the Google Play icon as a large, centered, transparent and crop-safe image matching the checked-in icon', async () => {
    const png = await renderGooglePlayIcon();
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const size = 512;
    const radius = size * 0.3;
    let minX = size;
    let minY = size;
    let maxX = -1;
    let maxY = -1;
    let outsideCrop = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (data[(y * size + x) * 4 + 3] <= 16) {
          continue;
        }
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
        const px = x + 0.5;
        const py = y + 0.5;
        const dx = Math.max(radius - px, 0, px - (size - radius));
        const dy = Math.max(radius - py, 0, py - (size - radius));
        if (Math.hypot(dx, dy) > radius) outsideCrop += 1;
      }
    }
    expect(await sharp(png).metadata()).toMatchObject({
      format: 'png',
      width: size,
      height: size,
      channels: 4,
      depth: 'uchar',
      space: 'srgb',
    });
    expect(png.byteLength).toBeLessThanOrEqual(1024 * 1024);
    for (const [x, y] of [
      [0, 0],
      [size - 1, 0],
      [0, size - 1],
      [size - 1, size - 1],
    ]) {
      expect(data[(y * size + x) * 4 + 3]).toBe(0);
    }
    expect(data[(256 * size + 256) * 4 + 3]).toBe(255);
    expect(maxX - minX + 1).toBeGreaterThanOrEqual(size * 0.9);
    expect(Math.abs((minX + maxX + 1) / 2 - size / 2)).toBeLessThanOrEqual(2);
    expect(Math.abs((minY + maxY + 1) / 2 - size / 2)).toBeLessThanOrEqual(2);
    expect(outsideCrop).toBe(0);
    const checkedIn = await sharp(
      path.join(__dirname, '../../android/play/metadata/en-US/images/icon.png')
    )
      .raw()
      .toBuffer();
    expect(data.equals(checkedIn)).toBe(true);
  });

  it('recolors the base silhouette without using its grayscale values', () => {
    const width = 64;
    const height = 64;
    const pixels = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        const shade = y === 30 || y === 31 ? 255 : 100;
        pixels[offset] = shade;
        pixels[offset + 1] = shade;
        pixels[offset + 2] = shade;
        pixels[offset + 3] = 255;
      }
    }
    recolorPixels(pixels, width, height, {
      brandBright: '#50a0dc',
      statusInfo: '#50a0dc',
    });

    expect(pixels[(30 * width + 32) * 4]).toBe(pixels[(31 * width + 32) * 4]);
    expect([...pixels.subarray((30 * width + 32) * 4, (30 * width + 32) * 4 + 3)]).toEqual([
      80, 160, 220,
    ]);
  });

  it('uses source alpha as a mask while applying a theme gradient', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-icon-gradient-'));
    const sourcePath = path.join(directory, 'source.png');
    const glassEffectPath = path.join(directory, 'glass.png');
    const textPath = path.join(directory, 'text.png');
    const outputDirectory = path.join(directory, 'output');
    const width = 24;
    const height = 20;
    const pixels = Buffer.alloc(width * height * 4);
    const glassPixels = Buffer.alloc(width * height * 4);
    const textPixels = Buffer.alloc(width * height * 4);

    for (let y = 2; y < height - 2; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const offset = (y * width + x) * 4;
        const shade = 145 - y * 2 + (x === 2 || x === width - 3 ? 18 : 0);
        pixels[offset] = shade;
        pixels[offset + 1] = shade;
        pixels[offset + 2] = shade;
        pixels[offset + 3] = 255;
      }
    }
    const highlightOffset = (9 * width + 12) * 4;
    glassPixels[highlightOffset] = 255;
    glassPixels[highlightOffset + 1] = 255;
    glassPixels[highlightOffset + 2] = 255;
    glassPixels[highlightOffset + 3] = 160;
    const wordmarkOffset = (11 * width + 12) * 4;
    textPixels[wordmarkOffset] = 255;
    textPixels[wordmarkOffset + 1] = 255;
    textPixels[wordmarkOffset + 2] = 255;
    textPixels[wordmarkOffset + 3] = 255;
    await sharp(pixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(sourcePath);
    await sharp(glassPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(glassEffectPath);
    await sharp(textPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(textPath);

    try {
      const [generatedPath] = await generateThemeIconBackgrounds({
        glassEffectPath,
        logger: { log: () => undefined },
        outputDirectory,
        sourcePath,
        textPath,
      });
      const { data, info } = await sharp(generatedPath).raw().toBuffer({ resolveWithObject: true });

      expect(info).toMatchObject({ channels: 4, height, width });
      expect(data[3]).toBe(0);
      expect(data[(10 * width + 10) * 4 + 3]).toBe(255);
      const glassOnlyRed = data[highlightOffset];
      const baseOnlyRed = data[(9 * width + 11) * 4];
      expect(glassOnlyRed).toBeGreaterThan(baseOnlyRed);
      expect(glassOnlyRed).toBeLessThan(255);
      expect([...data.subarray(wordmarkOffset, wordmarkOffset + 3)]).toEqual([255, 255, 255]);
      const topColor = [...data.subarray((3 * width + 12) * 4, (3 * width + 12) * 4 + 3)];
      const bottomColor = [...data.subarray((16 * width + 12) * 4, (16 * width + 12) * 4 + 3)];
      expect(topColor).not.toEqual(bottomColor);
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('uses two distinct theme colors at the visible top and bottom edges', () => {
    const width = 4;
    const height = 4;
    const pixels = Buffer.alloc(width * height * 4);
    for (let index = 0; index < width * height; index += 1) {
      pixels[index * 4] = 128;
      pixels[index * 4 + 1] = 128;
      pixels[index * 4 + 2] = 128;
      pixels[index * 4 + 3] = 255;
    }
    const palette = THEME_DEFINITIONS['kinetic-depth'].palette;

    recolorPixels(pixels, width, height, palette);

    const toRgb = (hex: string) =>
      [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
    const topCenterOffset = Math.floor(width / 2) * 4;
    const topCenterColor = [...pixels.subarray(topCenterOffset, topCenterOffset + 3)];
    const topPaletteColor = toRgb(palette.brandBright);
    expect(topCenterColor).toEqual(topPaletteColor);
    const bottomOffset = (height - 1) * width * 4;
    const bottomColor = [...pixels.subarray(bottomOffset, bottomOffset + 3)];
    const bottomPaletteColor = toRgb(palette.statusInfo);
    expect(bottomColor).toEqual(bottomPaletteColor);
  });

  it('writes a transparent, theme-specific PNG for every registered theme', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-theme-icon-backgrounds-'));
    const sourcePath = path.join(directory, 'source.png');
    const glassEffectPath = path.join(directory, 'glass.png');
    const textPath = path.join(directory, 'text.png');
    const outputDirectory = path.join(directory, 'output');
    const width = 12;
    const height = 8;
    const pixels = Buffer.alloc(width * height * 4);
    const glassPixels = Buffer.alloc(width * height * 4);
    const textPixels = Buffer.alloc(width * height * 4);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        const shade = 90 + y * 8 + (x % 2) * 24;
        pixels[offset] = shade;
        pixels[offset + 1] = shade;
        pixels[offset + 2] = shade;
        pixels[offset + 3] = x === 0 ? 0 : x === 1 ? 128 : 255;
      }
    }
    await sharp(pixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(sourcePath);
    await sharp(glassPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(glassEffectPath);
    await sharp(textPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(textPath);

    try {
      const generated = await generateThemeIconBackgrounds({
        glassEffectPath,
        logger: { log: () => undefined },
        outputDirectory,
        sourcePath,
        textPath,
      });

      expect(generated.map((file) => path.basename(file))).toEqual(
        THEME_IDS.flatMap((themeId) =>
          [false, true].flatMap((plated) =>
            [false, true].map((badged) => themeIconFileName(themeId, { badged, plated }))
          )
        )
      );

      const flatFilenames = new Set(
        THEME_IDS.flatMap((themeId) =>
          [false, true].map((badged) => themeIconFileName(themeId, { badged, plated: false }))
        )
      );
      const flatUnbadgedFilenames = new Set(
        THEME_IDS.map((themeId) => themeIconFileName(themeId, { badged: false, plated: false }))
      );
      const sampleColors: number[][] = [];
      for (const file of generated) {
        const fileName = path.basename(file);
        const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
        expect(info).toMatchObject({ channels: 4, height, width });
        expect(data[3]).toBe(0);
        if (!flatFilenames.has(fileName)) {
          continue;
        }

        expect(data[7]).toBe(128);
        if (!flatUnbadgedFilenames.has(fileName)) {
          continue;
        }
        sampleColors.push([...data.subarray((4 * width + 6) * 4, (4 * width + 6) * 4 + 3)]);

        const top = [...data.subarray((1 * width + 6) * 4, (1 * width + 6) * 4 + 3)];
        const bottom = [...data.subarray((6 * width + 6) * 4, (6 * width + 6) * 4 + 3)];
        expect(top).not.toEqual(bottom);
      }

      expect(new Set(sampleColors.map((color) => color.join(','))).size).toBe(THEME_IDS.length);
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('swaps the Kinetic Depth and Light palettes without changing their filenames', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-swapped-theme-icons-'));
    const sourcePath = path.join(directory, 'source.png');
    const glassEffectPath = path.join(directory, 'glass.png');
    const textPath = path.join(directory, 'text.png');
    const outputDirectory = path.join(directory, 'output');
    const width = 4;
    const height = 4;
    const sourcePixels = Buffer.alloc(width * height * 4);
    const transparentPixels = Buffer.alloc(width * height * 4);
    for (let index = 0; index < width * height; index += 1) {
      sourcePixels[index * 4 + 3] = 255;
    }
    await sharp(sourcePixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(sourcePath);
    await sharp(transparentPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(glassEffectPath);
    await sharp(transparentPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(textPath);

    try {
      const generated = await generateThemeIconBackgrounds({
        glassEffectPath,
        logger: { log: () => undefined },
        outputDirectory,
        sourcePath,
        textPath,
      });
      const outputs = new Map<string, Buffer>();
      for (const file of generated) {
        outputs.set(path.basename(file), await sharp(file).raw().toBuffer());
      }

      const rgb = (hex: string) =>
        [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
      const depthPalette = THEME_DEFINITIONS['kinetic-depth'].palette;
      const lightPalette = THEME_DEFINITIONS['kinetic-light'].palette;
      const depthOutput = outputs.get('icon-bg-kinetic-depth.png')!;
      const lightOutput = outputs.get('icon-bg-kinetic-light.png')!;
      expect([...depthOutput.subarray(0, 3)]).toEqual(rgb(lightPalette.brandBright));
      expect([
        ...depthOutput.subarray((height - 1) * width * 4, (height - 1) * width * 4 + 3),
      ]).toEqual(rgb(lightPalette.statusInfo));
      expect([...lightOutput.subarray(0, 3)]).toEqual(rgb(depthPalette.brandBright));
      expect([
        ...lightOutput.subarray((height - 1) * width * 4, (height - 1) * width * 4 + 3),
      ]).toEqual(rgb(depthPalette.statusInfo));
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('writes an opaque copy over the iOS backdrop, because iOS rejects transparent icons', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-opaque-theme-icons-'));
    const sourcePath = path.join(directory, 'source.png');
    const glassEffectPath = path.join(directory, 'glass.png');
    const textPath = path.join(directory, 'text.png');
    const outputDirectory = path.join(directory, 'output');
    const width = 4;
    const height = 64;
    const sourcePixels = Buffer.alloc(width * height * 4);
    const transparentPixels = Buffer.alloc(width * height * 4);
    // Only the last pixel is artwork; the rest is transparent margin.
    sourcePixels[(width * height - 1) * 4 + 3] = 255;
    await sharp(sourcePixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(sourcePath);
    await sharp(transparentPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(glassEffectPath);
    await sharp(transparentPixels, { raw: { channels: 4, height, width } })
      .png()
      .toFile(textPath);

    try {
      await generateThemeIconBackgrounds({
        glassEffectPath,
        logger: { log: () => undefined },
        outputDirectory,
        sourcePath,
        textPath,
      });
      const rgb = (hex: string) =>
        [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));

      for (const themeId of THEME_IDS) {
        const { data, info } = await sharp(
          path.join(outputDirectory, 'opaque', `icon-bg-${themeId}.png`)
        )
          .raw()
          .toBuffer({ resolveWithObject: true });
        expect(info.channels).toBe(3);
        const colors = iosBackdropColors(themeId);
        const expectNear = (offset: number, hex: string) =>
          rgb(hex).forEach((channel, index) =>
            expect(Math.abs(data[offset + index] - channel)).toBeLessThanOrEqual(3)
          );
        expectNear(0, colors.top);
        expectNear((height - 1) * width * info.channels, colors.bottom);
      }
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('shades the default flat icon backdrop from its tile colors and leaves the others on their surface', () => {
    expect(iosBackdropColors('kinetic-depth')).toEqual({ top: '#09563b', bottom: '#13488b' });
    expect(iosBackdropColors('kinetic-depth', { plated: true })).toEqual({
      top: '#0a0a0a',
      bottom: '#0a0a0a',
    });
    for (const themeId of THEME_IDS.filter((id) => id !== 'kinetic-depth')) {
      const { surfaceBase } = THEME_DEFINITIONS[themeId].palette;

      expect(iosBackdropColors(themeId)).toEqual({ top: surfaceBase, bottom: surfaceBase });
    }
  });

  it('puts the supporter badge lower right, differently for the adaptive and the iOS art', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-badged-theme-icons-'));
    const sourcePath = path.join(directory, 'source.png');
    const glassEffectPath = path.join(directory, 'glass.png');
    const textPath = path.join(directory, 'text.png');
    const badgePath = path.join(directory, 'badge.svg');
    const outputDirectory = path.join(directory, 'output');
    const width = 128;
    const height = 128;
    const blank = Buffer.alloc(width * height * 4);
    const solid = Buffer.alloc(width * height * 4, 0);
    for (let index = 0; index < width * height; index += 1) {
      solid[index * 4] = 120;
      solid[index * 4 + 1] = 120;
      solid[index * 4 + 2] = 120;
      solid[index * 4 + 3] = 255;
    }
    await sharp(solid, { raw: { channels: 4, height, width } })
      .png()
      .toFile(sourcePath);
    await sharp(blank, { raw: { channels: 4, height, width } })
      .png()
      .toFile(glassEffectPath);
    await sharp(blank, { raw: { channels: 4, height, width } })
      .png()
      .toFile(textPath);
    await writeFile(
      badgePath,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#ffffff"/></svg>'
    );

    try {
      await generateThemeIconBackgrounds({
        badgePath,
        glassEffectPath,
        logger: { log: () => undefined },
        outputDirectory,
        sourcePath,
        textPath,
      });
      const pixelAt = async (file: string, position: { cx: number; cy: number }) => {
        const { data, info } = await sharp(path.join(outputDirectory, file))
          .raw()
          .toBuffer({ resolveWithObject: true });
        const x = Math.round((position.cx * width) / 1024);
        const y = Math.round((position.cy * height) / 1024);
        const offset = (width * y + x) * info.channels;

        return [...data.subarray(offset, offset + 3)];
      };
      const white = [255, 255, 255];
      const badged = 'icon-bg-kinetic-depth-supporter.png';
      const { adaptive, opaque } = BADGE_PLACEMENT;

      expect(await pixelAt(badged, adaptive)).toEqual(white);
      expect(await pixelAt(`opaque/${badged}`, opaque)).toEqual(white);
      expect(await pixelAt('icon-bg-kinetic-depth.png', adaptive)).not.toEqual(white);
      expect(await pixelAt('opaque/icon-bg-kinetic-depth.png', opaque)).not.toEqual(white);
      // The centre of the artwork stays clear on both.
      expect(await pixelAt(badged, { cx: 512, cy: 512 })).not.toEqual(white);
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('keeps the badge clear of the lettering, and inside the safe zone where Android crops', () => {
    // The lettering of assets/icon-bg-text.png ends here, in the 1024 canvas.
    const letteringBottom = 660;
    const { adaptive, opaque } = BADGE_PLACEMENT;

    for (const placement of [adaptive, opaque]) {
      expect(placement.cy - placement.radius).toBeGreaterThan(letteringBottom - placement.textLift);
      expect(placement.cx).toBeGreaterThan(512);
      expect(placement.cy).toBeGreaterThan(512);
    }

    expect(Math.hypot(adaptive.cx - 512, adaptive.cy - 512) + adaptive.radius).toBeLessThanOrEqual(
      313
    );
    expect(Math.max(opaque.cx, opaque.cy) + opaque.radius).toBeLessThan(879);
  });

  it('draws the memphis and plated skin icons from shapes, not from the glossy source art', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-memphis-theme-icons-'));
    const blankPath = path.join(directory, 'blank.png');
    const size = 256;
    await sharp(Buffer.alloc(size * size * 4), {
      raw: { channels: 4, height: size, width: size },
    })
      .png()
      .toFile(blankPath);

    try {
      await generateThemeIconBackgrounds({
        glassEffectPath: blankPath,
        logger: { log: () => undefined },
        outputDirectory: path.join(directory, 'output'),
        sourcePath: blankPath,
        textPath: blankPath,
      });
      const visiblePixels = async (fileName: string) => {
        const data = await sharp(path.join(directory, 'output', fileName))
          .raw()
          .toBuffer();

        return data.filter((channel, index) => index % 4 === 3 && channel > 0).length;
      };

      expect(MEMPHIS_THEME_IDS.length).toBeGreaterThan(0);
      expect(PLATED_THEME_IDS.length).toBeGreaterThan(0);
      for (const themeId of MEMPHIS_THEME_IDS) {
        expect(await visiblePixels(themeIconFileName(themeId, { plated: true }))).toBeGreaterThan(
          (size * size) / 4
        );
      }

      for (const themeId of PLATED_THEME_IDS) {
        expect(await visiblePixels(themeIconFileName(themeId, { plated: true }))).toBeGreaterThan(
          (size * size) / 6
        );
      }

      for (const themeId of THEME_IDS) {
        expect(await visiblePixels(themeIconFileName(themeId, { plated: false }))).toBe(0);
      }
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('fits the memphis Android art inside a round launcher mask, badge included', async () => {
    const maskRadius = ((72 / 108) * 1024) / 2;

    for (const badge of [null, BADGE_PLACEMENT.adaptive]) {
      const png = await renderMemphisIcon({
        badge,
        badgeArtRadius: 79 / 160,
        badgePath: path.join(__dirname, '../../assets/icon-supporter-badge.svg'),
        height: 1024,
        surface: 'adaptive',
        width: 1024,
      });
      const data = await sharp(png).raw().toBuffer();
      let farthest = 0;
      for (let y = 0; y < 1024; y += 1) {
        for (let x = 0; x < 1024; x += 1) {
          if (data[(y * 1024 + x) * 4 + 3] > 16) {
            farthest = Math.max(farthest, Math.hypot(x - 512, y - 512));
          }
        }
      }

      expect(farthest).toBeGreaterThan(0);
      expect(farthest).toBeLessThanOrEqual(maskRadius);
    }
  });

  it('writes the loading screen logo as a 512px webp that the generated list leaves out', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-splash-logo-'));
    const blankPath = path.join(directory, 'blank.png');
    const size = 64;
    await sharp(Buffer.alloc(size * size * 4), {
      raw: { channels: 4, height: size, width: size },
    })
      .png()
      .toFile(blankPath);

    try {
      const generated = await generateThemeIconBackgrounds({
        glassEffectPath: blankPath,
        logger: { log: () => undefined },
        outputDirectory: path.join(directory, 'output'),
        sourcePath: blankPath,
        textPath: blankPath,
      });
      const splashPath = path.join(directory, 'output', 'splash-loading.webp');
      const metadata = await sharp(splashPath).metadata();

      expect(metadata).toMatchObject({ format: 'webp', height: 512, width: 512 });
      expect(generated.map((file) => path.basename(file))).not.toContain('splash-loading.webp');
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  });

  it('keeps the badge clear of the memphis lettering', () => {
    for (const surface of ['adaptive', 'opaque'] as const) {
      const { cy, radius, textLift } = BADGE_PLACEMENT[surface];

      expect(cy - radius).toBeGreaterThan(memphisLetteringBottom(surface, textLift));
    }
  });

  it('fits the plated Android art inside a round launcher mask, badge included', async () => {
    const maskRadius = ((72 / 108) * 1024) / 2;

    for (const badge of [null, BADGE_PLACEMENT.adaptive]) {
      const png = await renderPlatedIcon({
        badge,
        badgeArtRadius: 79 / 160,
        badgePath: path.join(__dirname, '../../assets/icon-supporter-badge.svg'),
        height: 1024,
        surface: 'adaptive',
        themeId: 'kinetic-depth',
        width: 1024,
      });
      const data = await sharp(png).raw().toBuffer();
      let farthest = 0;
      for (let y = 0; y < 1024; y += 1) {
        for (let x = 0; x < 1024; x += 1) {
          if (data[(y * 1024 + x) * 4 + 3] > 16) {
            farthest = Math.max(farthest, Math.hypot(x - 512, y - 512));
          }
        }
      }

      expect(farthest).toBeGreaterThan(0);
      expect(farthest).toBeLessThanOrEqual(maskRadius);
    }
  });

  it('keeps the badge clear of the plated lettering', () => {
    for (const surface of ['adaptive', 'opaque'] as const) {
      const { cy, radius, textLift } = BADGE_PLACEMENT[surface];

      expect(cy - radius).toBeGreaterThan(platedLetteringBottom(surface, textLift));
    }
  });

  it('regenerates the favicons from the committed theme icons pixel for pixel', async () => {
    const repositoryRoot = path.join(__dirname, '..', '..');
    const committedDirectory = path.join(repositoryRoot, 'public', 'images', 'favicons');
    const directory = await mkdtemp(path.join(tmpdir(), 'musclog-favicons-'));
    const faviconDirectory = path.join(directory, 'favicons');
    const defaultFaviconPath = path.join(directory, 'favicon.png');
    const pixels = (file: string) => sharp(file).raw().toBuffer();

    try {
      await generateFavicons({
        themeIconDirectory: path.join(repositoryRoot, 'assets', 'theme-icons'),
        faviconDirectory,
        defaultFaviconPath,
      });

      for (const themeId of THEME_IDS) {
        for (const plated of [false, true]) {
          const fileName = themeIconFileName(themeId, { plated });
          expect(
            (await pixels(path.join(faviconDirectory, fileName))).equals(
              await pixels(path.join(committedDirectory, fileName))
            )
          ).toBe(true);
        }
      }

      const generatedDefault = await pixels(defaultFaviconPath);
      expect(
        generatedDefault.equals(await pixels(path.join(repositoryRoot, 'assets', 'favicon.png')))
      ).toBe(true);
      expect(
        generatedDefault.equals(
          await pixels(path.join(committedDirectory, 'icon-bg-kinetic-scope-plated.png'))
        )
      ).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }, 120_000);
});
