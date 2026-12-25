import { act, renderHook } from '@testing-library/react';

import { usePhotoRouting } from '@/components/camera/usePhotoRouting';
import { detectImageCodes } from '@/utils/barcodeScanner';
import { handleError } from '@/utils/handleError';
import { routeFoodPhoto } from '@/utils/photoRouting';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/utils/photoRouting', () => ({ routeFoodPhoto: jest.fn() }));
jest.mock('@/utils/barcodeScanner', () => ({ detectImageCodes: jest.fn() }));
jest.mock('@/services/OcrService', () => ({ recognizeText: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const uri = 'file:///photo.jpg';

type Options = Partial<{
  visible: boolean;
  canReadLabel: boolean;
  canReadMeal: boolean;
  onLabel: jest.Mock;
  takePhoto: jest.Mock;
  holdsOnlyThisPhoto: boolean;
  resumeKept: boolean;
}>;

function setup(overrides: Options = {}) {
  const callbacks = {
    onBarcode: jest.fn(),
    onOptical: jest.fn(),
    onLabel: overrides.onLabel ?? jest.fn(async () => undefined),
    onReadingMeal: jest.fn(),
  };
  const meal = {
    takePhoto: overrides.takePhoto ?? jest.fn(async () => undefined),
    holdsOnlyThisPhoto: overrides.holdsOnlyThisPhoto ?? true,
    suspend: jest.fn(),
    resume: jest.fn(),
    resumeKept: jest.fn(() => overrides.resumeKept ?? false),
    abandon: jest.fn(),
  };
  const hook = renderHook(
    ({ visible }: { visible: boolean }) =>
      usePhotoRouting({
        visible,
        canReadLabel: overrides.canReadLabel ?? true,
        canReadMeal: overrides.canReadMeal ?? true,
        meal,
        ...callbacks,
      }),
    { initialProps: { visible: overrides.visible ?? true } }
  );

  return { hook, meal, ...callbacks };
}

async function routeTo(result: ReturnType<typeof setup>['hook']['result'], photo = uri) {
  await act(async () => {
    await result.current.route(photo);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(routeFoodPhoto).mockResolvedValue({ kind: 'cancelled' });
});

describe('usePhotoRouting routes each result to its callback', () => {
  it('hands a barcode to onBarcode with its photo', async () => {
    jest
      .mocked(routeFoodPhoto)
      .mockResolvedValueOnce({ kind: 'barcode', barcode: '4006381333931' });
    const { hook, onBarcode } = setup();

    await routeTo(hook.result);

    expect(onBarcode).toHaveBeenCalledWith('4006381333931', uri);
  });

  it('hands an optical frame photo to onOptical', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'optical' });
    const { hook, onOptical } = setup();

    await routeTo(hook.result);

    expect(onOptical).toHaveBeenCalledTimes(1);
  });

  it('reads a label with the text the router already found', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'label', text: 'Energy 120 kcal' });
    const { hook, onLabel } = setup();

    await routeTo(hook.result);

    expect(onLabel).toHaveBeenCalledWith(uri, {
      text: 'Energy 120 kcal',
      onFailure: expect.any(Function),
    });
  });

  it('reads a meal photo and marks it as the meal guess', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'meal' });
    const { hook, meal, onReadingMeal } = setup();

    await routeTo(hook.result);

    expect(onReadingMeal).toHaveBeenCalledTimes(1);
    expect(meal.takePhoto).toHaveBeenCalledWith(uri, { onFailure: expect.any(Function) });
    expect(hook.result.current.showsMealGuess).toBe(true);
  });

  it('opens the choice sheet for an unsure photo and reads nothing', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'some words',
    });
    const { hook, meal, onLabel } = setup();

    await routeTo(hook.result);

    expect(hook.result.current.choice).toMatchObject({
      uri,
      reason: { kind: 'unsure' },
      text: 'some words',
    });
    expect(hook.result.current.choice?.guessFrom).toBeUndefined();
    expect(onLabel).not.toHaveBeenCalled();
    expect(meal.takePhoto).not.toHaveBeenCalled();
  });

  it('does nothing for a cancelled route', async () => {
    const { hook, meal, onBarcode, onOptical, onLabel } = setup();

    await routeTo(hook.result);

    expect(onBarcode).not.toHaveBeenCalled();
    expect(onOptical).not.toHaveBeenCalled();
    expect(onLabel).not.toHaveBeenCalled();
    expect(meal.takePhoto).not.toHaveBeenCalled();
    expect(hook.result.current.choice).toBeNull();
  });

  it('passes the screen abilities and the image reader to the router', async () => {
    const { hook } = setup({ canReadLabel: false, canReadMeal: true });

    await routeTo(hook.result);

    expect(routeFoodPhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        uri,
        canReadLabel: false,
        canReadMeal: true,
        detectCodes: detectImageCodes,
      })
    );
  });
});

describe('usePhotoRouting failures', () => {
  it('opens a failed choice when the label read fails', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'label', text: 'Energy' });
    const onLabel = jest.fn(async (_uri: string, options: { onFailure: (m: string) => void }) => {
      options.onFailure('label broke');
    });
    const { hook } = setup({ onLabel });

    await routeTo(hook.result);

    expect(hook.result.current.choice).toMatchObject({
      uri,
      text: 'Energy',
      reason: { kind: 'failed', message: 'label broke' },
    });
  });

  it('opens a failed choice when the meal read fails', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'meal' });
    const takePhoto = jest.fn(async (_uri: string, options: { onFailure: (m: string) => void }) => {
      options.onFailure('meal broke');
    });
    const { hook } = setup({ takePhoto });

    await routeTo(hook.result);

    expect(hook.result.current.choice).toMatchObject({
      uri,
      reason: { kind: 'failed', message: 'meal broke' },
      guessFrom: 'camera',
    });
    expect(hook.result.current.showsMealGuess).toBe(true);
  });

  it('reports a stage error through handleError without a snackbar', async () => {
    jest.mocked(routeFoodPhoto).mockImplementationOnce(async (input) => {
      input.onStageError(new Error('ocr'), 'text');
      return { kind: 'cancelled' };
    });
    const { hook } = setup();

    await routeTo(hook.result);

    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'usePhotoRouting.text', {
      showSnackbar: false,
    });
  });
});

const readAsMeal = async (options: Options = {}) => {
  jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'meal' });
  const context = setup(options);
  await routeTo(context.hook.result);

  return context;
};

describe('usePhotoRouting choice actions', () => {
  it('reads the stored text as a label and leaves the meal to the session', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'Energy 90',
    });
    const { hook, meal, onLabel } = setup();
    await routeTo(hook.result);

    await act(async () => {
      hook.result.current.chooseLabel();
    });

    expect(meal.abandon).toHaveBeenCalledWith(undefined);
    expect(onLabel).toHaveBeenCalledWith(uri, {
      text: 'Energy 90',
      onFailure: expect.any(Function),
    });
    expect(hook.result.current.choice).toBeNull();
  });

  it('reads a meal the person chose without calling it a guess', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'x',
    });
    const { hook, meal } = setup();
    await routeTo(hook.result);

    await act(async () => hook.result.current.chooseMeal());

    expect(meal.resumeKept).not.toHaveBeenCalled();
    expect(meal.takePhoto).toHaveBeenCalledTimes(1);
    expect(hook.result.current.showsMealGuess).toBe(false);
    expect(hook.result.current.choice).toBeNull();
  });

  it.each(['camera', 'sheet', 'review'] as const)(
    'suspends for a change from the %s and resumes it when the change is closed',
    async (origin) => {
      const { hook, meal } = await readAsMeal();

      act(() => hook.result.current.openChange(origin));
      expect(meal.suspend).toHaveBeenCalledWith(origin);
      expect(hook.result.current.choice).toMatchObject({
        uri,
        reason: { kind: 'change' },
        guessFrom: origin,
      });
      act(() => hook.result.current.closeChoice());

      expect(meal.resume).toHaveBeenCalledWith(origin);
      expect(hook.result.current.choice).toBeNull();
      expect(hook.result.current.showsMealGuess).toBe(true);
    }
  );

  it('shows a kept review or photo again instead of estimating twice', async () => {
    const { hook, meal } = await readAsMeal({ resumeKept: true });

    act(() => hook.result.current.openChange('camera'));
    await act(async () => hook.result.current.chooseMeal());

    expect(meal.resumeKept).toHaveBeenCalledTimes(1);
    expect(meal.takePhoto).toHaveBeenCalledTimes(1);
    expect(hook.result.current.choice).toBeNull();
    expect(hook.result.current.showsMealGuess).toBe(true);
  });

  it('reads the photo as a new meal when nothing was kept', async () => {
    const { hook, meal } = await readAsMeal({ resumeKept: false });
    act(() => hook.result.current.openChange('sheet'));

    await act(async () => hook.result.current.chooseMeal());

    expect(meal.resumeKept).toHaveBeenCalledTimes(1);
    expect(meal.takePhoto).toHaveBeenCalledTimes(2);
    expect(meal.takePhoto).toHaveBeenLastCalledWith(uri, { onFailure: expect.any(Function) });
  });

  it('abandons the change from the origin it was opened from', async () => {
    const { hook, meal } = await readAsMeal();
    act(() => hook.result.current.openChange('review'));

    act(() => hook.result.current.leave());

    expect(meal.abandon).toHaveBeenCalledWith('review');
    expect(hook.result.current.showsMealGuess).toBe(false);
  });

  it('offers no change once the session holds typed details', async () => {
    const { hook } = await readAsMeal({ holdsOnlyThisPhoto: false });

    expect(hook.result.current.showsMealGuess).toBe(false);
  });

  it('opens no change sheet when no meal was read', () => {
    const { hook, meal } = setup();

    act(() => hook.result.current.openChange('camera'));

    expect(meal.suspend).not.toHaveBeenCalled();
    expect(hook.result.current.choice).toBeNull();
  });
});

describe('usePhotoRouting visibility', () => {
  it('aborts the running route and clears the choice when it closes', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'x',
    });
    const { hook } = setup();
    await routeTo(hook.result);
    expect(hook.result.current.choice).not.toBeNull();

    let signal!: AbortSignal;
    jest.mocked(routeFoodPhoto).mockImplementationOnce((input) => {
      signal = input.signal;
      return new Promise(() => undefined);
    });
    void act(() => {
      void hook.result.current.route(uri);
    });
    expect(signal.aborted).toBe(false);

    hook.rerender({ visible: false });

    expect(signal.aborted).toBe(true);
    expect(hook.result.current.choice).toBeNull();
  });
});
