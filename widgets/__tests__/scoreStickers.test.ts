import { resolveTheme } from '@/theme';

import type { BalanceWidgetSnapshot } from '../balanceWidgetSnapshot';
import { INITIAL_BALANCE_SNAPSHOT } from '../balanceWidgetSnapshot';
import { widgetPalette } from '../widgetSnapshot';

const DIRECTORY = 'file:///widgets';
const mockFiles = new Map<string, Uint8Array>();
const mockHandleError = jest.fn();
const mockWriteSync = jest.fn();
const mockDrawText = jest.fn();
let mockSkiaLoads = 0;
let mockSurfaceAvailable = true;

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    name: string;

    constructor(...parts: string[]) {
      this.uri = parts.join('/');
      this.name = this.uri.slice(this.uri.lastIndexOf('/') + 1);
    }

    get exists() {
      return mockFiles.has(this.uri);
    }

    async bytes() {
      return new Uint8Array();
    }

    writeSync(bytes: Uint8Array) {
      mockWriteSync(this.uri);
      mockFiles.set(this.uri, bytes);
    }

    delete() {
      mockFiles.delete(this.uri);
    }
  }

  class Directory {
    uri: string;

    constructor(uri: string) {
      this.uri = uri;
    }

    list() {
      return [...mockFiles.keys()]
        .filter((uri) => uri.startsWith(`${this.uri}/`))
        .map((uri) => new File(uri));
    }
  }

  return { File, Directory };
});

jest.mock('@shopify/react-native-skia', () => {
  mockSkiaLoads += 1;
  const paint = () => ({ setAntiAlias: jest.fn(), setColor: jest.fn() });
  const canvas = {
    scale: jest.fn(),
    rotate: jest.fn(),
    translate: jest.fn(),
    drawRRect: jest.fn(),
    drawText: mockDrawText,
  };

  return {
    ImageFormat: { PNG: 4 },
    Skia: {
      Surface: {
        Make: () =>
          mockSurfaceAvailable
            ? {
                getCanvas: () => canvas,
                flush: jest.fn(),
                makeImageSnapshot: () => ({ encodeToBytes: () => new Uint8Array([1]) }),
              }
            : null,
      },
      Typeface: { MakeFreeTypeFaceFromData: () => ({}) },
      Data: { fromBytes: () => ({}) },
      Font: () => ({ measureText: () => ({ x: 0, y: -10, width: 20, height: 10 }) }),
      Paint: paint,
      Color: (color: string) => color,
      RRectXY: () => ({}),
      XYWHRect: () => ({}),
    },
  };
});

jest.mock('platework/assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf', () => 1);
jest.mock('../cameraArtwork', () => ({
  artworkFileUri: jest.fn(async () => 'file:///font.ttf'),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

function snapshotOf(isPlated: boolean): BalanceWidgetSnapshot {
  const theme = resolveTheme('kinetic-depth', { isPlated });

  return {
    ...INITIAL_BALANCE_SNAPSHOT,
    state: 'ready',
    palette: widgetPalette(theme.colors, theme.skin),
    rows: [
      {
        key: 'training',
        kind: 'score',
        label: 'Training',
        score: '87',
        caption: 'Strong',
        accessibilityLabel: 'Training: 87',
        tilt: -8,
        expiresAt: 1,
      },
      {
        key: 'diet',
        kind: 'note',
        label: 'Diet',
        score: '',
        caption: 'Log more days',
        accessibilityLabel: 'Diet: Log more days',
        tilt: -12,
        expiresAt: 1,
      },
    ],
  };
}

function stickersModule(): typeof import('../scoreStickers') {
  return require('../scoreStickers');
}

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  mockFiles.clear();
  mockSkiaLoads = 0;
  mockSurfaceAvailable = true;
});

describe('withScoreStickers', () => {
  it('leaves a flat snapshot alone without loading Skia', async () => {
    const snapshot = snapshotOf(false);

    expect(await stickersModule().withScoreStickers(snapshot, DIRECTORY)).toBe(snapshot);
    expect(mockSkiaLoads).toBe(0);
    expect(mockWriteSync).not.toHaveBeenCalled();
  });

  it('draws and writes a missing sticker for every row', async () => {
    const drawn = await stickersModule().withScoreStickers(snapshotOf(true), DIRECTORY);
    expect(mockWriteSync).toHaveBeenCalledTimes(2);
    expect(mockDrawText.mock.calls.map(([text]) => text).sort()).toEqual(['87', '–']);
    for (const row of drawn.rows) {
      expect(row.sticker?.uri.startsWith(`${DIRECTORY}/balance-sticker-`)).toBe(true);
      expect(mockFiles.has(row.sticker!.uri)).toBe(true);
      expect(row.sticker!.width).toBeGreaterThan(0);
      expect(row.sticker!.height).toBeGreaterThan(0);
    }
  });

  it('reuses an existing file without drawing it again', async () => {
    const first = await stickersModule().withScoreStickers(snapshotOf(true), DIRECTORY);
    jest.resetModules();
    jest.clearAllMocks();
    mockSkiaLoads = 0;

    const second = await stickersModule().withScoreStickers(snapshotOf(true), DIRECTORY);

    expect(second).toEqual(first);
    expect(mockSkiaLoads).toBe(0);
    expect(mockWriteSync).not.toHaveBeenCalled();
  });

  it('keeps the original snapshot and reports a failure to draw', async () => {
    mockSurfaceAvailable = false;
    const snapshot = snapshotOf(true);

    expect(await stickersModule().withScoreStickers(snapshot, DIRECTORY)).toBe(snapshot);
    expect(mockHandleError).toHaveBeenCalledWith(expect.any(Error), 'widgets.scoreStickers', {
      showSnackbar: false,
    });
  });
});

describe('pruneScoreStickers', () => {
  it('deletes only the sticker files the snapshot no longer uses', () => {
    const kept = `${DIRECTORY}/balance-sticker-kept.png`;
    const other = `${DIRECTORY}/camera-artwork.png`;
    for (const uri of [kept, `${DIRECTORY}/balance-sticker-old.png`, other]) {
      mockFiles.set(uri, new Uint8Array());
    }

    const snapshot = snapshotOf(true);
    snapshot.rows[0].sticker = { uri: kept, width: 1, height: 1 };
    stickersModule().pruneScoreStickers(snapshot, DIRECTORY);

    expect([...mockFiles.keys()]).toEqual([kept, other]);
    expect(mockHandleError).not.toHaveBeenCalled();
  });
});
