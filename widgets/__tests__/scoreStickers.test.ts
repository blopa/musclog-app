import { resolveTheme } from '@/theme';

import type { BalanceWidgetSnapshot } from '../balanceWidgetSnapshot';
import { INITIAL_BALANCE_SNAPSHOT } from '../balanceWidgetSnapshot';
import { type CycleWidgetSnapshot, INITIAL_CYCLE_SNAPSHOT } from '../cycleWidgetSnapshot';
import { INITIAL_NUTRITION_SNAPSHOT, widgetPalette } from '../widgetSnapshot';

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

function nutritionOf(isPlated: boolean, calories = '1,300') {
  return {
    ...INITIAL_NUTRITION_SNAPSHOT,
    state: 'ready' as const,
    palette: snapshotOf(isPlated).palette,
    calories,
  };
}

describe('withNutritionSticker', () => {
  it('draws the calorie total on its own sticker', async () => {
    const drawn = await stickersModule().withNutritionSticker(nutritionOf(true), DIRECTORY);

    expect(mockDrawText.mock.calls.map(([text]) => text)).toEqual(['1,300']);
    expect(drawn.sticker?.uri.startsWith(`${DIRECTORY}/nutrition-sticker-`)).toBe(true);
    expect(mockFiles.has(drawn.sticker!.uri)).toBe(true);
  });

  it('draws the quiet dash when the amounts are hidden', async () => {
    await stickersModule().withNutritionSticker(nutritionOf(true, '—'), DIRECTORY);

    expect(mockDrawText.mock.calls.map(([text]) => text)).toEqual(['–']);
  });

  it.each([
    ['flat', nutritionOf(false)],
    ['stale', { ...nutritionOf(true), state: 'stale' as const }],
  ])('leaves a %s snapshot alone', async (_what, snapshot) => {
    expect(await stickersModule().withNutritionSticker(snapshot, DIRECTORY)).toBe(snapshot);
    expect(mockWriteSync).not.toHaveBeenCalled();
  });
});

describe('withCycleSticker', () => {
  const day = (): CycleWidgetSnapshot => ({
    ...INITIAL_CYCLE_SNAPSHOT,
    state: 'day',
    value: '12',
    caption: 'Day',
    palette: snapshotOf(true).palette,
  });

  it('draws the cycle day', async () => {
    const drawn = await stickersModule().withCycleSticker(day(), DIRECTORY);

    expect(mockDrawText.mock.calls.map(([text]) => text)).toEqual(['12']);
    expect(drawn.sticker?.uri.startsWith(`${DIRECTORY}/cycle-sticker-`)).toBe(true);
  });

  it('draws nothing for a snapshot that must not show the day', async () => {
    const hidden = { ...day(), state: 'private' as const };

    expect(await stickersModule().withCycleSticker(hidden, DIRECTORY)).toBe(hidden);
    expect(mockWriteSync).not.toHaveBeenCalled();
  });
});

describe('pruneStickers', () => {
  const kept = `${DIRECTORY}/cycle-sticker-kept.png`;
  const others = [
    `${DIRECTORY}/camera-artwork.png`,
    `${DIRECTORY}/balance-sticker-other.png`,
    `${DIRECTORY}/nutrition-sticker-other.png`,
  ];

  beforeEach(() => {
    for (const uri of [kept, `${DIRECTORY}/cycle-sticker-old.png`, ...others]) {
      mockFiles.set(uri, new Uint8Array());
    }
  });

  it("deletes only that widget's pictures the snapshot no longer uses", () => {
    stickersModule().pruneStickers('cycle', [{ uri: kept, width: 1, height: 1 }], DIRECTORY);

    expect([...mockFiles.keys()]).toEqual([kept, ...others]);
    expect(mockHandleError).not.toHaveBeenCalled();
  });

  it('removes the last picture once nothing shows one', () => {
    stickersModule().pruneStickers('cycle', [undefined], DIRECTORY);

    expect([...mockFiles.keys()]).toEqual(others);
  });
});
