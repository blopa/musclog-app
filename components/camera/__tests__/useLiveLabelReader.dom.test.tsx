/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useLiveLabelReader, useStillLabelReader } from '@/components/camera/useLiveLabelReader';
import { useSettings } from '@/hooks/useSettings';
import { recognizeText } from '@/services/OcrService';
import { deleteAsync } from 'expo-file-system/legacy';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/services/OcrService', () => ({ recognizeText: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({ deleteAsync: jest.fn(async () => undefined) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({
  inBackground: jest.fn((promise: Promise<unknown>) => promise),
}));

const FULL_LABEL =
  'Nutrition per 100 g\nEnergy 1530 kJ / 365 kcal\nFat 6.4 g\nCarbohydrate 61 g\nFibre 6.7 g\nProtein 12 g';
const PARTIAL_LABEL =
  'Nutrition per 100 g\nEnergy 1530 kJ / 365 kcal\nFat 6.4 g\nCarbohydrate 61 g';
const NOT_A_LABEL = 'hello world';

let mockText: string;
let frameCount: number;
let camera: { current: { captureFrameAsync: jest.Mock } };

function newCamera() {
  return {
    current: {
      captureFrameAsync: jest.fn(async () => {
        frameCount += 1;

        return { uri: `file:///frame${frameCount}.jpg`, width: 1080, height: 2000 };
      }),
    },
  };
}

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

function setupLive(overrides: { onlyLabels?: boolean; isReading?: boolean } = {}) {
  const onLocked = jest.fn();
  const hook = renderHook(
    (props: { isReading: boolean; onlyLabels: boolean }) =>
      useLiveLabelReader({ cameraRef: camera, onLocked, ...props }),
    {
      initialProps: {
        isReading: overrides.isReading ?? true,
        onlyLabels: overrides.onlyLabels ?? false,
      },
    }
  );

  return { ...hook, onLocked };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockText = FULL_LABEL;
  frameCount = 0;
  camera = newCamera();
  (useSettings as unknown as jest.Mock).mockReturnValue({ labelEnergyUnit: '' });
  (recognizeText as jest.Mock).mockImplementation(async () => ({ text: mockText, blocks: [] }));
  (inBackground as unknown as jest.Mock).mockImplementation((promise: Promise<unknown>) => promise);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useLiveLabelReader', () => {
  it('captures nothing while isReading is false', async () => {
    setupLive({ isReading: false });
    await advance(5000);

    expect(camera.current.captureFrameAsync).not.toHaveBeenCalled();
  });

  it('reports a partial label as a macro without locking it', async () => {
    mockText = PARTIAL_LABEL;
    const { result, onLocked } = setupLive();
    await advance(400);
    await advance(400);
    await advance(400);

    expect(result.current.hasMacro).toBe(true);
    expect(['looking', 'stuckPartial']).toContain(result.current.status.kind);
    expect(onLocked).not.toHaveBeenCalled();
  });

  it('locks a full label after the second matching frame, once', async () => {
    const { result, onLocked } = setupLive();

    await advance(400);
    expect(onLocked).not.toHaveBeenCalled();

    await advance(400);
    expect(onLocked).toHaveBeenCalledTimes(1);
    expect(onLocked).toHaveBeenCalledWith(
      expect.objectContaining({
        checked: expect.objectContaining({ protein: 12, carbs: 61, fat: 6.4, kcal: 365 }),
        photo: expect.objectContaining({ isPreview: true }),
      })
    );
    expect(result.current.status.kind).toBe('checked');

    await advance(2000);
    expect(onLocked).toHaveBeenCalledTimes(1);
  });

  it('deletes frames that are not kept', async () => {
    mockText = NOT_A_LABEL;
    setupLive({ onlyLabels: false });
    await advance(400);

    expect(deleteAsync).toHaveBeenCalledWith('file:///frame1.jpg', { idempotent: true });
  });

  it('stops capturing when unmounted', async () => {
    const { unmount } = setupLive();
    await advance(400);
    const calls = camera.current.captureFrameAsync.mock.calls.length;

    unmount();
    await advance(5000);

    expect(camera.current.captureFrameAsync.mock.calls.length).toBe(calls);
  });

  it('stops capturing when isReading goes false', async () => {
    const { rerender } = renderHook(
      (props: { isReading: boolean }) =>
        useLiveLabelReader({
          cameraRef: camera,
          isReading: props.isReading,
          onlyLabels: false,
          onLocked: jest.fn(),
        }),
      { initialProps: { isReading: true } }
    );
    await advance(400);
    const calls = camera.current.captureFrameAsync.mock.calls.length;

    rerender({ isReading: false });
    await advance(5000);

    expect(camera.current.captureFrameAsync.mock.calls.length).toBe(calls);
  });

  it('reads nothing from text that is not a label when onlyLabels is set', async () => {
    mockText = NOT_A_LABEL;
    const { result, onLocked } = setupLive({ onlyLabels: true });
    await advance(900);
    await advance(900);

    expect(result.current.hasMacro).toBe(false);
    expect(onLocked).not.toHaveBeenCalled();
  });

  it('reset clears the reading and lets the same label lock again', async () => {
    const { result, onLocked } = setupLive();
    await advance(400);
    await advance(400);
    expect(onLocked).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.reset();
    });
    expect(result.current.hasMacro).toBe(false);

    await advance(400);
    await advance(400);
    expect(onLocked).toHaveBeenCalledTimes(2);
  });

  it('forgets a locked reading once handed out, without handing it out again', async () => {
    const { result, onLocked, rerender } = setupLive();
    await advance(400);
    await advance(400);
    expect(onLocked).toHaveBeenCalledTimes(1);

    rerender({ isReading: false, onlyLabels: false });
    mockText = 'Nutrition per 100 g\nFat 3 g';
    rerender({ isReading: true, onlyLabels: false });
    await advance(400);

    expect(result.current.reading).toEqual({ values: { fat: 3 } });

    mockText = FULL_LABEL;
    await advance(400);
    await advance(400);
    await advance(400);

    expect(result.current.status.kind).toBe('checked');
    expect(onLocked).toHaveBeenCalledTimes(1);
  });

  it('forgets a partial reading once the check button has taken it', async () => {
    mockText = PARTIAL_LABEL;
    const { result, rerender } = setupLive();
    await advance(400);
    await advance(400);

    act(() => {
      result.current.capture();
    });
    rerender({ isReading: false, onlyLabels: false });
    mockText = 'Nutrition per 100 g\nFat 3 g';
    rerender({ isReading: true, onlyLabels: false });
    await advance(400);

    expect(result.current.reading).toEqual({ values: { fat: 3 } });
  });

  it('reports a failing capture once after five failures and keeps running', async () => {
    const failure = new Error('camera busy');
    for (let i = 0; i < 5; i += 1) {
      camera.current.captureFrameAsync.mockRejectedValueOnce(failure);
    }
    setupLive();

    for (let i = 0; i < 5; i += 1) {
      await advance(400);
    }
    expect(handleError).toHaveBeenCalledTimes(1);

    await advance(400);
    await advance(400);
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(camera.current.captureFrameAsync.mock.calls.length).toBeGreaterThan(5);
  });

  it('capture returns the current reading with a photo', async () => {
    mockText = PARTIAL_LABEL;
    const { result } = setupLive();
    await advance(400);
    await advance(400);

    const captured = result.current.capture();

    expect(captured.values.carbs).toBe(61);
    expect(captured.photo).toEqual(expect.objectContaining({ isPreview: true }));
  });
});

const DOWNLOADING = new Error(
  'com.google.mlkit.common.MlKitException: Waiting for the text optional module to be downloaded. Please wait.'
);

describe('while the phone is still downloading its text reader', () => {
  it('says so, reports nothing and reads once it is there', async () => {
    (recognizeText as jest.Mock).mockRejectedValue(DOWNLOADING);
    const { result } = setupLive();

    await advance(10_000);
    expect(result.current.status.kind).toBe('preparing');
    expect(handleError).not.toHaveBeenCalled();

    mockText = PARTIAL_LABEL;
    (recognizeText as jest.Mock).mockImplementation(async () => ({ text: mockText, blocks: [] }));
    await advance(2000);
    expect(result.current.status.kind).not.toBe('preparing');
  });

  it('tells a photo taken meanwhile why nothing was read', async () => {
    (recognizeText as jest.Mock).mockRejectedValue(DOWNLOADING);
    const onFailure = jest.fn();
    const { result } = renderHook(() => useStillLabelReader(jest.fn()));

    await act(async () => {
      await result.current('file:///still.jpg', { onFailure });
    });

    expect(onFailure).toHaveBeenCalledWith('food.aiCamera.liveLabel.preparing');
    expect(handleError).not.toHaveBeenCalled();
  });
});

describe('useStillLabelReader', () => {
  it('reports a read label with the still photo', async () => {
    const onRead = jest.fn();
    const { result } = renderHook(() => useStillLabelReader(onRead));

    await act(async () => {
      await result.current('file:///still.jpg', { ocr: { text: FULL_LABEL, blocks: [] } });
    });

    expect(onRead).toHaveBeenCalledWith(
      expect.objectContaining({
        photo: expect.objectContaining({ isPreview: false }),
      })
    );
    expect(recognizeText).not.toHaveBeenCalled();
  });

  it('reads with recognizeText when no ocr is given', async () => {
    const onRead = jest.fn();
    const { result } = renderHook(() => useStillLabelReader(onRead));

    await act(async () => {
      await result.current('file:///still.jpg');
    });

    expect(recognizeText).toHaveBeenCalledWith('file:///still.jpg', 'en-US');
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('calls onFailure when nothing macro-like is read', async () => {
    const onRead = jest.fn();
    const onFailure = jest.fn();
    const { result } = renderHook(() => useStillLabelReader(onRead));

    await act(async () => {
      await result.current('file:///still.jpg', {
        ocr: { text: NOT_A_LABEL, blocks: [] },
        onFailure,
      });
    });

    expect(onRead).not.toHaveBeenCalled();
    expect(onFailure).toHaveBeenCalledWith('food.aiCamera.liveLabel.nothingRead');
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it('shows a snackbar when nothing is read and no onFailure is given', async () => {
    const { result } = renderHook(() => useStillLabelReader(jest.fn()));

    await act(async () => {
      await result.current('file:///still.jpg', { ocr: { text: NOT_A_LABEL, blocks: [] } });
    });

    expect(showSnackbar).toHaveBeenCalledWith('error', 'food.aiCamera.liveLabel.nothingRead');
  });

  it('treats a recognizeText rejection as nothing read', async () => {
    (recognizeText as jest.Mock).mockRejectedValueOnce(new Error('ocr down'));
    const onFailure = jest.fn();
    const { result } = renderHook(() => useStillLabelReader(jest.fn()));

    await act(async () => {
      await result.current('file:///still.jpg', { onFailure });
    });

    expect(handleError).toHaveBeenCalled();
    expect(onFailure).toHaveBeenCalledWith('food.aiCamera.liveLabel.nothingRead');
  });
});
