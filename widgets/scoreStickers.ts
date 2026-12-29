import type { SkCanvas, SkTypeface } from '@shopify/react-native-skia';
import { Directory, File } from 'expo-file-system';

import { handleError } from '@/utils/handleError';

import type {
  BalanceWidgetRow,
  BalanceWidgetSnapshot,
  BalanceWidgetSticker,
} from './balanceWidgetSnapshot';
import { artworkFileUri } from './cameraArtwork';
import {
  type StickerColors,
  stickerFileName,
  type StickerGeometry,
  stickerGeometry,
  stickerText,
} from './scoreStickerGeometry';
import type { WidgetPalette } from './widgetSnapshot';

const PIXELS_PER_DP = 4;
const FILE_PREFIX = 'balance-sticker-';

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

async function drawSticker(
  directory: string,
  palette: WidgetPalette,
  row: BalanceWidgetRow,
  alone: boolean
): Promise<BalanceWidgetSticker | undefined> {
  const colors = stickerColors(palette, row.kind);
  const edges = palette.retro?.scoreTiles;
  if (!colors || !edges) {
    return undefined;
  }

  const text = stickerText(row);
  const geometry = stickerGeometry({ text, tilt: row.tilt, alone, ...edges });
  const { width, height } = geometry;
  const file = new File(directory, `${FILE_PREFIX}${stickerFileName(text, geometry, colors)}`);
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

/** Glance can neither rotate a view nor load a font, so a plated score is a drawn picture. */
export async function withScoreStickers(
  snapshot: BalanceWidgetSnapshot,
  directory: string
): Promise<BalanceWidgetSnapshot> {
  if (!snapshot.palette.retro?.scoreTiles) {
    return snapshot;
  }

  try {
    const alone = snapshot.rows.length === 1;
    const rows = await Promise.all(
      snapshot.rows.map(async (row) => {
        const sticker = await drawSticker(directory, snapshot.palette, row, alone);

        return sticker ? { ...row, sticker } : row;
      })
    );

    return { ...snapshot, rows };
  } catch (error) {
    handleError(error, 'widgets.scoreStickers', { showSnackbar: false });

    return snapshot;
  }
}

export function pruneScoreStickers(snapshot: BalanceWidgetSnapshot, directory: string): void {
  try {
    const kept = new Set(snapshot.rows.map((row) => row.sticker?.uri));
    for (const entry of new Directory(directory).list()) {
      if (entry instanceof File && entry.name.startsWith(FILE_PREFIX) && !kept.has(entry.uri)) {
        entry.delete();
      }
    }
  } catch (error) {
    handleError(error, 'widgets.pruneScoreStickers', { showSnackbar: false });
  }
}
