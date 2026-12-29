import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import { handleError } from '@/utils/handleError';

import { absoluteFileUri } from './absoluteFileUri';
import type { ShortcutPlatedLayers } from './widgetSnapshot';

export type ShortcutArtwork = { imageUri: string; layers?: ShortcutPlatedLayers };

type Layer = [file: string, module: () => number];
type MarkLayers = Pick<ShortcutPlatedLayers, 'markShadow' | 'markEdge' | 'mark'>;
type TileLayers = Omit<ShortcutPlatedLayers, keyof MarkLayers>;

const TILE_LAYERS: Record<keyof TileLayers, Layer> = {
  plateEdge: ['plate-edge', () => require('../assets/camera-widget-layers/plate-edge.png')],
  plate: ['plate', () => require('../assets/camera-widget-layers/plate.png')],
  edge: ['edge', () => require('../assets/camera-widget-layers/edge.png')],
  face: ['face', () => require('../assets/camera-widget-layers/face.png')],
};

const CAMERA_MARK: Record<keyof MarkLayers, Layer> = {
  markShadow: ['mark-shadow', () => require('../assets/camera-widget-layers/mark-shadow.png')],
  markEdge: ['mark-edge', () => require('../assets/camera-widget-layers/mark-edge.png')],
  mark: ['mark', () => require('../assets/camera-widget-layers/mark.png')],
};

const FOOD_MARK: Record<keyof MarkLayers, Layer> = {
  markShadow: [
    'food-mark-shadow',
    () => require('../assets/camera-widget-layers/food-mark-shadow.png'),
  ],
  markEdge: ['food-mark-edge', () => require('../assets/camera-widget-layers/food-mark-edge.png')],
  mark: ['food-mark', () => require('../assets/camera-widget-layers/food-mark.png')],
};

/**
 * The bundled artwork as a file URI that `File.copy` accepts, or `''` when there is none.
 *
 * A release Android build reports a bundled image as a bare drawable resource name
 * (`assets_camerawidget`) that it already calls downloaded, and only the asset module can open it.
 * Asking for the same content under a fresh asset makes it write the file to the cache (keyed by
 * the artwork's hash, so a changed artwork gets a new file).
 */
export async function artworkFileUri(module: number): Promise<string> {
  const asset = await Asset.fromModule(module).downloadAsync();
  const { localUri } = asset;
  if (!localUri) {
    return '';
  }

  if (localUri.includes(':') || localUri.startsWith('/')) {
    return absoluteFileUri(localUri);
  }

  const { name, type, hash } = asset;
  const cached = await new Asset({ name, type, hash, uri: localUri }).downloadAsync();

  return cached.localUri ? absoluteFileUri(cached.localUri) : '';
}

async function copyArtwork(directory: string, name: string, module: number): Promise<string> {
  const source = await artworkFileUri(module);
  const destination = new File(directory, name);
  if (source) {
    if (destination.exists) {
      destination.delete();
    }

    await new File(source).copy(destination);
  }

  // A fresh handle: the one above still reports the state from before delete() and copy().
  const copied = new File(directory, name);

  return copied.exists ? copied.uri : '';
}

async function copyLayers<Key extends string>(
  directory: string,
  layers: Record<Key, Layer>
): Promise<Record<Key, string> | undefined> {
  const copied = await Promise.all(
    Object.entries<Layer>(layers).map(async ([layer, [file, module]]) => [
      layer,
      await copyArtwork(directory, `smart-camera-${file}.png`, module()),
    ])
  );

  return copied.every(([, uri]) => uri)
    ? (Object.fromEntries(copied) as Record<Key, string>)
    : undefined;
}

function copyPlatedLayers<Key extends string>(directory: string, layers: Record<Key, Layer>) {
  return copyLayers(directory, layers).catch((error: unknown) => {
    handleError(error, 'cameraArtwork.copyPlatedLayers', { showSnackbar: false });

    return undefined;
  });
}

function shortcutArtwork(
  imageUri: string,
  tile: TileLayers | undefined,
  mark: MarkLayers | undefined
): ShortcutArtwork {
  return tile && mark ? { imageUri, layers: { ...tile, ...mark } } : { imageUri };
}

export async function copyShortcutArtwork(
  directory: string
): Promise<{ camera: ShortcutArtwork; logFood: ShortcutArtwork }> {
  const [cameraUri, foodUri, tile, cameraMark, foodMark] = await Promise.all([
    copyArtwork(directory, 'smart-camera.png', require('../assets/camera-widget.png')),
    copyArtwork(directory, 'log-food.png', require('../assets/log-food-widget.png')),
    copyPlatedLayers(directory, TILE_LAYERS),
    copyPlatedLayers(directory, CAMERA_MARK),
    copyPlatedLayers(directory, FOOD_MARK),
  ]);

  return {
    camera: shortcutArtwork(cameraUri, tile, cameraMark),
    logFood: shortcutArtwork(foodUri, tile, foodMark),
  };
}
