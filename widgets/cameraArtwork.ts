import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import { handleError } from '@/utils/handleError';

import { absoluteFileUri } from './absoluteFileUri';
import type { CameraPlatedLayers } from './widgetSnapshot';

export type CameraArtwork = { imageUri: string; layers?: CameraPlatedLayers };

const PLATED_LAYERS: Record<keyof CameraPlatedLayers, [file: string, module: () => number]> = {
  plateEdge: ['plate-edge', () => require('../assets/camera-widget-layers/plate-edge.png')],
  plate: ['plate', () => require('../assets/camera-widget-layers/plate.png')],
  edge: ['edge', () => require('../assets/camera-widget-layers/edge.png')],
  face: ['face', () => require('../assets/camera-widget-layers/face.png')],
  markShadow: ['mark-shadow', () => require('../assets/camera-widget-layers/mark-shadow.png')],
  markEdge: ['mark-edge', () => require('../assets/camera-widget-layers/mark-edge.png')],
  mark: ['mark', () => require('../assets/camera-widget-layers/mark.png')],
};

/**
 * The bundled artwork as a file URI that `File.copy` accepts, or `''` when there is none.
 *
 * A release Android build reports a bundled image as a bare drawable resource name
 * (`assets_camerawidget`) that it already calls downloaded, and only the asset module can open it.
 * Asking for the same content under a fresh asset makes it write the file to the cache (keyed by
 * the artwork's hash, so a changed artwork gets a new file).
 */
async function artworkFileUri(module: number): Promise<string> {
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

async function copyPlatedLayers(directory: string): Promise<CameraPlatedLayers | undefined> {
  const copied = await Promise.all(
    Object.entries(PLATED_LAYERS).map(async ([layer, [file, module]]) => [
      layer,
      await copyArtwork(directory, `smart-camera-${file}.png`, module()),
    ])
  );

  return copied.every(([, uri]) => uri)
    ? (Object.fromEntries(copied) as CameraPlatedLayers)
    : undefined;
}

export async function copyCameraArtwork(directory: string): Promise<CameraArtwork> {
  const [imageUri, layers] = await Promise.all([
    copyArtwork(directory, 'smart-camera.png', require('../assets/camera-widget.png')),
    copyPlatedLayers(directory).catch((error: unknown) => {
      handleError(error, 'cameraArtwork.copyPlatedLayers', { showSnackbar: false });

      return undefined;
    }),
  ]);

  return layers ? { imageUri, layers } : { imageUri };
}
