import type { SkCanvas, SkTypeface } from '@shopify/react-native-skia';
import { Directory, File } from 'expo-file-system';

import { handleError } from '@/utils/handleError';

import type { BalanceWidgetRow, BalanceWidgetSnapshot } from './balanceWidgetSnapshot';
import { artworkFileUri } from './cameraArtwork';
import type { CycleWidgetSnapshot } from './cycleWidgetSnapshot';
import {
  type StickerColors,
  stickerFileName,
  type StickerGeometry,
  stickerGeometry,
  stickerText,
} from './scoreStickerGeometry';
import {
  HIDDEN_AMOUNT,
  type NutritionWidgetSnapshot,
  type WidgetPalette,
  type WidgetSticker,
} from './widgetSnapshot';

const PIXELS_PER_DP = 4;
const CALORIE_TILT = -5;
const CYCLE_TILT = -8;

export const STICKER_PREFIXES = {
  balance: 'balance-sticker-',
  nutrition: 'nutrition-sticker-',
  cycle: 'cycle-sticker-',
} as const;

export type StickerOwner = keyof typeof STICKER_PREFIXES;

type Skia = typeof import('@shopify/react-native-skia');

let typeface: Promise<SkTypeface> | undefined;

async function loadTypeface({ Skia }: Skia): Promise<SkTypeface> {
  const uri = await artworkFileUri(
    require('platework/assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf')
  );
  const loaded = Skia.Typeface.MakeFreeTypeFaceFromData(
    Skia.Data.fromBytes(await new File(uri).bytes())
  );
  if (!loaded) {
    throw new Error('The display font could not be read');
  }

  return loaded;
}

function sharedTypeface(skia: Skia): Promise<SkTypeface> {
  typeface ??= loadTypeface(skia).catch((error: unknown) => {
    typeface = undefined;
    throw error;
  });

  return typeface;
}

function stickerColors(palette: WidgetPalette, kind: BalanceWidgetRow['kind']) {
  const edges = palette.retro?.scoreTiles;
  const tiles = palette.scoreTiles;
  if (!edges || !tiles) {
    return null;
  }

  return kind === 'score'
    ? {
        fill: tiles.scoreFill,
        ink: tiles.scoreInk,
        outline: edges.scoreOutline,
        plate: edges.scorePlate,
      }
    : {
        fill: tiles.noteFill,
        ink: tiles.noteInk,
        outline: edges.noteOutline,
        plate: edges.notePlate,
      };
}

function paintSticker(
  { Skia }: Skia,
  canvas: SkCanvas,
  face: SkTypeface,
  text: string,
  geometry: StickerGeometry,
  colors: StickerColors
) {
  const { width, height, faceWidth, faceHeight, outline, plateOffset, radius } = geometry;
  const box = (offset: number, inset: number, color: string) => {
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(color));
    const corner = radius - inset;
    canvas.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(
          offset + inset,
          offset + inset,
          faceWidth - 2 * inset,
          faceHeight - 2 * inset
        ),
        corner,
        corner
      ),
      paint
    );
  };

  canvas.scale(PIXELS_PER_DP, PIXELS_PER_DP);
  canvas.rotate(geometry.tilt, width / 2, height / 2);
  canvas.translate((width - faceWidth - plateOffset) / 2, (height - faceHeight - plateOffset) / 2);
  box(plateOffset, 0, colors.plate);
  box(0, 0, colors.outline);
  box(0, outline, colors.fill);

  const font = Skia.Font(face, geometry.fontSize);
  const ink = Skia.Paint();
  ink.setAntiAlias(true);
  ink.setColor(Skia.Color(colors.ink));
  const bounds = font.measureText(text);
  canvas.drawText(
    text,
    (faceWidth - bounds.width) / 2 - bounds.x,
    (faceHeight - bounds.height) / 2 - bounds.y,
    ink,
    font
  );
}

type StickerRequest = Pick<BalanceWidgetRow, 'kind' | 'score' | 'tilt'> & {
  owner: StickerOwner;
  alone: boolean;
};

async function drawSticker(
  directory: string,
  palette: WidgetPalette,
  { owner, kind, score, tilt, alone }: StickerRequest
): Promise<WidgetSticker | undefined> {
  const colors = stickerColors(palette, kind);
  const edges = palette.retro?.scoreTiles;
  if (!colors || !edges) {
    return undefined;
  }

  const text = stickerText({ kind, score });
  const geometry = stickerGeometry({ text, tilt, alone, ...edges });
  const { width, height } = geometry;
  const file = new File(
    directory,
    `${STICKER_PREFIXES[owner]}${stickerFileName(text, geometry, colors)}`
  );
  if (!file.exists) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Skia loads only when a new score has to be drawn.
    const skia = require('@shopify/react-native-skia') as Skia;
    const surface = skia.Skia.Surface.Make(width * PIXELS_PER_DP, height * PIXELS_PER_DP);
    if (!surface) {
      throw new Error('No surface to draw the score sticker on');
    }

    paintSticker(skia, surface.getCanvas(), await sharedTypeface(skia), text, geometry, colors);
    surface.flush();
    file.writeSync(surface.makeImageSnapshot().encodeToBytes(skia.ImageFormat.PNG));
  }

  return { uri: file.uri, width, height };
}

// Glance can neither rotate a view nor load a font, so a plated figure is a drawn picture. A
// failure keeps the snapshot as it was: the layout then writes the figure on a flat tile.
async function withStickers<Snapshot extends { palette: WidgetPalette }>(
  snapshot: Snapshot,
  addStickers: () => Promise<Snapshot>
): Promise<Snapshot> {
  if (!snapshot.palette.retro?.scoreTiles) {
    return snapshot;
  }

  try {
    return await addStickers();
  } catch (error) {
    handleError(error, 'widgets.scoreStickers', { showSnackbar: false });

    return snapshot;
  }
}

export function withScoreStickers(
  snapshot: BalanceWidgetSnapshot,
  directory: string
): Promise<BalanceWidgetSnapshot> {
  return withStickers(snapshot, async () => {
    const alone = snapshot.rows.length === 1;
    const rows = await Promise.all(
      snapshot.rows.map(async (row) => {
        const sticker = await drawSticker(directory, snapshot.palette, {
          ...row,
          owner: 'balance',
          alone,
        });

        return sticker ? { ...row, sticker } : row;
      })
    );

    return { ...snapshot, rows };
  });
}

export function withNutritionSticker(
  snapshot: NutritionWidgetSnapshot,
  directory: string
): Promise<NutritionWidgetSnapshot> {
  if (snapshot.state !== 'ready') {
    return Promise.resolve(snapshot);
  }

  return withStickers(snapshot, async () => ({
    ...snapshot,
    sticker: await drawSticker(directory, snapshot.palette, {
      owner: 'nutrition',
      kind: snapshot.calories === HIDDEN_AMOUNT ? 'note' : 'score',
      score: snapshot.calories,
      tilt: CALORIE_TILT,
      alone: true,
    }),
  }));
}

export function withCycleSticker(
  snapshot: CycleWidgetSnapshot,
  directory: string
): Promise<CycleWidgetSnapshot> {
  if (snapshot.state !== 'day') {
    return Promise.resolve(snapshot);
  }

  return withStickers(snapshot, async () => ({
    ...snapshot,
    sticker: await drawSticker(directory, snapshot.palette, {
      owner: 'cycle',
      kind: 'score',
      score: snapshot.value,
      tilt: CYCLE_TILT,
      alone: true,
    }),
  }));
}

/** Deletes a widget's pictures that its latest snapshot no longer shows. */
export function pruneStickers(
  owner: StickerOwner,
  stickers: readonly (WidgetSticker | undefined)[],
  directory: string
): void {
  try {
    const kept = new Set(stickers.map((sticker) => sticker?.uri));
    for (const entry of new Directory(directory).list()) {
      if (
        entry instanceof File &&
        entry.name.startsWith(STICKER_PREFIXES[owner]) &&
        !kept.has(entry.uri)
      ) {
        entry.delete();
      }
    }
  } catch (error) {
    handleError(error, 'widgets.pruneScoreStickers', { showSnackbar: false });
  }
}
