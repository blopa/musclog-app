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
  onBarcode: jest.Mock;
  onOptical: jest.Mock;
  onLabel: jest.Mock;
  onMeal: jest.Mock;
  onLeaveMeal: jest.Mock;
}>;

function setup(overrides: Options = {}) {
  const callbacks = {
    onBarcode: overrides.onBarcode ?? jest.fn(),
    onOptical: overrides.onOptical ?? jest.fn(),
    onLabel: overrides.onLabel ?? jest.fn(async () => undefined),
    onMeal: overrides.onMeal ?? jest.fn(async () => undefined),
    onLeaveMeal: overrides.onLeaveMeal ?? jest.fn(),
  };
  const hook = renderHook(
    ({ visible }: { visible: boolean }) =>
      usePhotoRouting({
        visible,
        canReadLabel: overrides.canReadLabel ?? true,
        canReadMeal: overrides.canReadMeal ?? true,
        ...callbacks,
      }),
    { initialProps: { visible: overrides.visible ?? true } }
  );

  return { hook, ...callbacks };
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
    const { hook, onMeal } = setup();

    await routeTo(hook.result);

    expect(onMeal).toHaveBeenCalledWith(uri, { onFailure: expect.any(Function) });
    expect(hook.result.current.hasMealGuess).toBe(true);
  });

  it('opens the choice sheet for an unsure photo and reads nothing', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'some words',
    });
    const { hook, onLabel, onMeal } = setup();

    await routeTo(hook.result);

    expect(hook.result.current.choice).toMatchObject({
      uri,
      reason: { kind: 'unsure' },
      text: 'some words',
      isMealGuess: false,
    });
    expect(onLabel).not.toHaveBeenCalled();
    expect(onMeal).not.toHaveBeenCalled();
  });

  it('does nothing for a cancelled route', async () => {
    const { hook, onBarcode, onOptical, onLabel, onMeal } = setup();

    await routeTo(hook.result);

    expect(onBarcode).not.toHaveBeenCalled();
    expect(onOptical).not.toHaveBeenCalled();
    expect(onLabel).not.toHaveBeenCalled();
    expect(onMeal).not.toHaveBeenCalled();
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
    const onMeal = jest.fn(async (_uri: string, options: { onFailure: (m: string) => void }) => {
      options.onFailure('meal broke');
    });
    const { hook } = setup({ onMeal });

    await routeTo(hook.result);

    expect(hook.result.current.choice).toMatchObject({
      uri,
      reason: { kind: 'failed', message: 'meal broke' },
      isMealGuess: true,
    });
    expect(hook.result.current.hasMealGuess).toBe(true);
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

describe('usePhotoRouting choice actions', () => {
  it('leaves the meal, then reads the stored text as a label', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'Energy 90',
    });
    const { hook, onLabel, onLeaveMeal } = setup();
    await routeTo(hook.result);

    await act(async () => {
      hook.result.current.chooseLabel();
    });

    expect(onLeaveMeal).toHaveBeenCalledTimes(1);
    expect(onLabel).toHaveBeenCalledWith(uri, {
      text: 'Energy 90',
      onFailure: expect.any(Function),
    });
    expect(hook.result.current.choice).toBeNull();
  });

  it('opens a change sheet for the meal photo that was read', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'meal' });
    const { hook } = setup();
    await routeTo(hook.result);

    act(() => hook.result.current.openChange());

    expect(hook.result.current.choice).toMatchObject({
      uri,
      reason: { kind: 'change' },
      fromReview: false,
    });

    act(() => hook.result.current.closeChoice());

    expect(hook.result.current.choice).toBeNull();
    expect(hook.result.current.hasMealGuess).toBe(true);
  });

  it('tells the screen that a change opened from the review was left', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({ kind: 'meal' });
    const { hook, onLeaveMeal } = setup();
    await routeTo(hook.result);
    act(() => hook.result.current.openChange({ fromReview: true }));

    act(() => hook.result.current.leave());

    expect(onLeaveMeal).toHaveBeenCalledWith(expect.objectContaining({ fromReview: true }));
    expect(hook.result.current.hasMealGuess).toBe(false);
  });

  it('does not call a meal the person chose a guess', async () => {
    jest.mocked(routeFoodPhoto).mockResolvedValueOnce({
      kind: 'choose',
      reason: { kind: 'unsure' },
      text: 'x',
    });
    const { hook, onMeal } = setup();
    await routeTo(hook.result);

    await act(async () => hook.result.current.chooseMeal());

    expect(onMeal).toHaveBeenCalledTimes(1);
    expect(hook.result.current.hasMealGuess).toBe(false);
    expect(hook.result.current.choice).toBeNull();
  });

  it('opens no change sheet when no meal was read', () => {
    const { hook } = setup();

    act(() => hook.result.current.openChange());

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
