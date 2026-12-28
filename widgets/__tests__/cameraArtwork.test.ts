import { handleError } from '@/utils/handleError';
import { copyShortcutArtwork } from '@/widgets/cameraArtwork';

const mockFiles = new Set<string>();
let mockFailingDestination: string | null = null;

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('../../assets/camera-widget.png', () => 1, { virtual: true });
jest.mock('../../assets/camera-widget-layers/plate-edge.png', () => 2, { virtual: true });
jest.mock('../../assets/camera-widget-layers/plate.png', () => 3, { virtual: true });
jest.mock('../../assets/camera-widget-layers/edge.png', () => 4, { virtual: true });
jest.mock('../../assets/camera-widget-layers/face.png', () => 5, { virtual: true });
jest.mock('../../assets/camera-widget-layers/mark-shadow.png', () => 6, { virtual: true });
jest.mock('../../assets/camera-widget-layers/mark-edge.png', () => 7, { virtual: true });
jest.mock('../../assets/camera-widget-layers/mark.png', () => 8, { virtual: true });
jest.mock('../../assets/log-food-widget.png', () => 9, { virtual: true });
jest.mock('../../assets/camera-widget-layers/food-mark-shadow.png', () => 10, { virtual: true });
jest.mock('../../assets/camera-widget-layers/food-mark-edge.png', () => 11, { virtual: true });
jest.mock('../../assets/camera-widget-layers/food-mark.png', () => 12, { virtual: true });

jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    // The native side refuses anything that is not an absolute URI.
    async copy(destination: { uri: string }) {
      await Promise.resolve();
      if (!this.uri.includes(':')) {
        throw new Error('URI is not absolute');
      }

      if (destination.uri === mockFailingDestination) {
        throw new Error('Copy failed');
      }

      mockFiles.add(destination.uri);
    }
  },
}));

/** The asset a release Android build reports for a bundled image: a bare resource name. */
let mockBundledLocalUri = 'assets_camerawidget';

jest.mock('expo-asset', () => {
  class Asset {
    localUri: string | null = null;
    name: string;
    type: string;
    hash: string | null;
    uri: string;
    constructor(meta: { name: string; type: string; hash: string | null; uri: string }) {
      this.name = meta.name;
      this.type = meta.type;
      this.hash = meta.hash;
      this.uri = meta.uri;
    }
    static fromModule() {
      const asset = new Asset({
        name: 'camera-widget',
        type: 'png',
        hash: 'abc123',
        uri: mockBundledLocalUri,
      });
      asset.localUri = mockBundledLocalUri;

      return { downloadAsync: async () => asset };
    }
    // The native module opens a resource name and caches it as a file.
    async downloadAsync() {
      this.localUri = `file:///cache/ExponentAsset-${this.hash}.${this.type}`;

      return this;
    }
  }

  return { Asset };
});

beforeEach(() => {
  mockFiles.clear();
  mockBundledLocalUri = 'assets_camerawidget';
  mockFailingDestination = null;
});

const camera = { imageUri: 'file:///widgets/smart-camera.png' };
const logFood = { imageUri: 'file:///widgets/log-food.png' };
const layerUris = (names: string[]) =>
  names.map((name) => `file:///widgets/smart-camera-${name}.png`);
const TILE = ['plate-edge', 'plate', 'edge', 'face'];

describe('copyShortcutArtwork', () => {
  it('copies an Android resource name through the asset cache', async () => {
    await expect(copyShortcutArtwork('file:///widgets')).resolves.toMatchObject({
      camera,
      logFood,
    });
  });

  it('copies a file URI as it is', async () => {
    mockBundledLocalUri = 'file:///data/cache/camera-widget.png';

    await expect(copyShortcutArtwork('file:///widgets')).resolves.toMatchObject({ camera });
  });

  it('replaces the copy a previous launch left', async () => {
    mockFiles.add('file:///widgets/smart-camera.png');

    await expect(copyShortcutArtwork('file:///widgets')).resolves.toMatchObject({ camera });
  });

  it('keeps the plain icons when a plated tile layer cannot be copied', async () => {
    mockFailingDestination = 'file:///widgets/smart-camera-face.png';

    await expect(copyShortcutArtwork('file:///widgets')).resolves.toEqual({ camera, logFood });
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'cameraArtwork.copyPlatedLayers', {
      showSnackbar: false,
    });
  });

  it('keeps the other tile plated when one mark cannot be copied', async () => {
    mockFailingDestination = 'file:///widgets/smart-camera-food-mark.png';

    const artwork = await copyShortcutArtwork('file:///widgets');

    expect(artwork.logFood).toEqual(logFood);
    expect(artwork.camera.layers).toBeDefined();
  });

  it('gives each tile the shared layers and its own mark', async () => {
    const artwork = await copyShortcutArtwork('file:///widgets');

    expect(Object.values(artwork.camera.layers ?? {})).toEqual(
      layerUris([...TILE, 'mark-shadow', 'mark-edge', 'mark'])
    );
    expect(Object.values(artwork.logFood.layers ?? {})).toEqual(
      layerUris([...TILE, 'food-mark-shadow', 'food-mark-edge', 'food-mark'])
    );
  });
});
