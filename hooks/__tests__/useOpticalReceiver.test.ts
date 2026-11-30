/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';
import { TextEncoder as NodeTextEncoder } from 'node:util';

import { useOpticalReceiver } from '@/hooks/useOpticalReceiver';
import {
  OPTICAL_EXPORT_VERSION_SHARE,
  OPTICAL_PAYLOAD_KIND_SHARE,
  packOpticalContainer,
} from '@/utils/optical/container';
import { getOpticalPreset } from '@/utils/optical/presets';
import { OpticalStream } from '@/utils/optical/senderSession';
import { parseShareEnvelope, type MealShareEnvelope } from '@/utils/share/shareEnvelope';

// jsdom ships no TextEncoder. Hermes has it natively and the Jest `node` project inherits Node's,
// so this gap is specific to this test environment and not something the app ever hits.
if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = NodeTextEncoder as unknown as typeof globalThis.TextEncoder;
}

jest.mock('@/hooks/useKeepScreenAwake', () => ({
  useKeepScreenAwake: () => {},
}));

jest.mock('@/database/importDb', () => ({
  restoreDatabase: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/utils/app', () => ({
  isProduction: () => false,
  reloadApp: jest.fn().mockResolvedValue(undefined),
}));

const preset = getOpticalPreset('tiny');
const FRAME = { height: 480, width: 640 };

let container: Uint8Array;
let shareContainer: Uint8Array;

beforeAll(async () => {
  let seed = 0x2f6e2b1;
  const hex = (length: number) => {
    let out = '';
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) | 0;
      out += ((seed >>> 24) & 0xf).toString(16);
    }
    return out;
  };

  const dump = JSON.stringify({
    _exportVersion: 1,
    user_metrics: Array.from({ length: 400 }, (_, index) => ({ id: index, note: hex(64) })),
  });

  ({ container } = await packOpticalContainer(dump));

  const share: MealShareEnvelope = {
    _musclogShare: 1,
    createdAtMs: 1,
    kind: 'meal',
    kindVersion: 1,
    records: {
      foods: [{ id: 'food-1', name: 'Rice' }],
      meal_foods: [{ amount: 100, food_id: 'food-1', id: 'mf-1', meal_id: 'meal-1' }],
      meals: [{ id: 'meal-1', name: 'Rice bowl' }],
    },
    rootId: 'meal-1',
    rootTable: 'meals',
    summary: {
      hasImage: false,
      ingredients: [{ amount: 100, calories: 130, name: 'Rice', unit: 'g' }],
      name: 'Rice bowl',
      nutritionBasis: 'per_recipe',
      totals: { calories: 130, carbs: 28, fat: 0.3, fiber: 0.4, protein: 2.7 },
    },
  };
  ({ container: shareContainer } = await packOpticalContainer(JSON.stringify(share), {
    exportVersion: OPTICAL_EXPORT_VERSION_SHARE,
    payloadKind: OPTICAL_PAYLOAD_KIND_SHARE,
  }));
});

function runTransfer(
  result: { current: ReturnType<typeof useOpticalReceiver> },
  maxFrames = 500,
  transferContainer = container
) {
  const stream = new OpticalStream(transferContainer, preset, 4242);
  const seen: number[] = [];

  for (let seq = 0; seq < maxFrames; seq++) {
    act(() => {
      result.current.onCodeScanned([{ type: 'qr', value: stream.next() }], FRAME);
      // State is published on the 250 ms tick, never in the scanner callback — MLKit fires that
      // 15–30x/s and a setState there would starve the decode it feeds.
      jest.advanceTimersByTime(250);
    });
    seen.push(result.current.fraction);
    if (result.current.fraction >= 1) {
      break;
    }
  }

  return seen;
}

describe('useOpticalReceiver progress', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reports exactly 100% once the payload is out, not the frame estimate', () => {
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));
    const seen = runTransfer(result);

    expect(result.current.fraction).toBe(1);
    expect(result.current.etaSeconds).toBeUndefined();

    expect(seen.every((value) => value >= 0 && value <= 1)).toBe(true);
    expect(seen.filter((value) => value > 0 && value < 1).length).toBeGreaterThan(0);
  });

  it('unpacks and verifies the container after the bar completes', async () => {
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));
    runTransfer(result);

    await act(async () => {
      const settling = () =>
        result.current.phase === 'collecting' || result.current.phase === 'unpacking';
      for (let i = 0; i < 400 && settling(); i++) {
        jest.advanceTimersByTime(50);
        await Promise.resolve();
      }
    });

    expect(result.current.phase).toBe('verified');
    expect(result.current.meta?.plainLen).toBeGreaterThan(0);
  });

  it('exposes the payload size, so progress can be shown in KB', () => {
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));
    runTransfer(result);

    expect(result.current.payloadBytes).toBe(container.length);
    expect(result.current.sourceBlocks).toBeGreaterThan(0);
  });

  it('publishes a stable average payload speed and clears it on reset', () => {
    jest.setSystemTime(new Date('2026-08-09T12:00:00Z'));
    const stream = new OpticalStream(container, preset, 4242);
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));

    act(() => {
      result.current.onCodeScanned([{ type: 'qr', value: stream.next() }], FRAME);
      jest.advanceTimersByTime(1000);
    });

    expect(result.current.elapsedSeconds).toBe(1);
    expect(result.current.averageBytesPerSecond).toBeCloseTo(
      result.current.fraction * container.length,
      5
    );
    expect(result.current.averageBytesPerSecond).toBeGreaterThan(0);

    act(() => result.current.reset());

    expect(result.current.averageBytesPerSecond).toBe(0);
    expect(result.current.elapsedSeconds).toBe(0);
  });

  it('stays at 0% and out of the way while nothing is being decoded', () => {
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));

    act(() => {
      result.current.onCodeScanned([{ type: 'qr', value: 'https://example.com' }], FRAME);
      jest.advanceTimersByTime(250);
    });

    expect(result.current.fraction).toBe(0);
    expect(result.current.averageBytesPerSecond).toBe(0);
    expect(result.current.elapsedSeconds).toBe(0);
    expect(result.current.payloadBytes).toBe(0);
    expect(result.current.phase).toBe('collecting');
  });

  it('discards an unpack that a reset has already made obsolete', async () => {
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));
    runTransfer(result, 50, shareContainer);

    act(() => result.current.reset());

    await act(async () => {
      for (let i = 0; i < 100; i++) {
        jest.advanceTimersByTime(50);
        await Promise.resolve();
      }
    });

    expect(result.current.phase).toBe('collecting');
    expect(result.current.takeJson()).toBeNull();
    expect(result.current.meta).toBeUndefined();
  });

  it('lets a fresh transfer verify normally after a reset mid-unpack', async () => {
    const { result } = renderHook(() => useOpticalReceiver({ active: true }));
    runTransfer(result, 50, shareContainer);
    act(() => result.current.reset());
    await act(async () => {
      for (let i = 0; i < 50; i++) {
        jest.advanceTimersByTime(50);
        await Promise.resolve();
      }
    });

    runTransfer(result, 50, shareContainer);
    await act(async () => {
      for (let i = 0; i < 100 && result.current.phase !== 'verified'; i++) {
        jest.advanceTimersByTime(50);
        await Promise.resolve();
      }
    });

    expect(result.current.phase).toBe('verified');
    expect(parseShareEnvelope(result.current.takeJson() as string).summary.name).toBe('Rice bowl');
  });

  it('publishes and parses a tiny share payload through the real stream', async () => {
    const stream = new OpticalStream(shareContainer, preset, 4242);
    expect(stream.k).toBeLessThanOrEqual(2);

    const { result } = renderHook(() => useOpticalReceiver({ active: true }));
    runTransfer(result, 50, shareContainer);
    await act(async () => {
      for (let i = 0; i < 100 && result.current.phase !== 'verified'; i++) {
        jest.advanceTimersByTime(50);
        await Promise.resolve();
      }
    });

    expect(result.current.phase).toBe('verified');
    expect(result.current.meta).toMatchObject({
      exportVersion: OPTICAL_EXPORT_VERSION_SHARE,
      payloadKind: OPTICAL_PAYLOAD_KIND_SHARE,
    });
    expect(parseShareEnvelope(result.current.takeJson() as string).summary.name).toBe('Rice bowl');
  });
});
