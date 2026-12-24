import { act, renderHook } from '@testing-library/react';

import { usePhotoRouting } from '@/components/camera/usePhotoRouting';
import { detectImageCodes } from '@/utils/barcodeScanner';
import { handleError } from '@/utils/handleError';
import { EMPTY_MEAL_PHOTO_DRAFT, type MealPhotoDraft } from '@/utils/mealPhotoDraft';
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
  draft: Partial<MealPhotoDraft>;
  collectsPhotos: boolean;
  hasKeptReview: boolean;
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
    draft: { ...EMPTY_MEAL_PHOTO_DRAFT, ...overrides.draft },
    collectsPhotos: overrides.collectsPhotos ?? false,
    hasKeptReview: overrides.hasKeptReview ?? false,
    reopenReview: jest.fn(),
    dismissReview: jest.fn(),
    startOverReview: jest.fn(),
    openSheet: jest.fn(),
    hideSheet: jest.fn(),
    discardDraft: jest.fn(),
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
    expect(hook.result.current.choice?.returnTo).toBeUndefined();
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
      returnTo: 'camera',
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
  it('reads the stored text as a label without discarding an empty draft', async () => {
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

    expect(meal.hideSheet).toHaveBeenCalledTimes(1);
    expect(meal.discardDraft).not.toHaveBeenCalled();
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

    expect(meal.takePhoto).toHaveBeenCalledTimes(1);
    expect(hook.result.current.showsMealGuess).toBe(false);
    expect(hook.result.current.choice).toBeNull();
  });

  it.each(['camera', 'sheet', 'review'] as const)(
    'goes back to the %s when the change is closed',
    async (origin) => {
      const { hook, meal } = await readAsMeal();

      act(() => hook.result.current.openChange(origin));
      expect(hook.result.current.choice).toMatchObject({
        uri,
        reason: { kind: 'change' },
        returnTo: origin,
      });
      act(() => hook.result.current.closeChoice());

      expect(hook.result.current.choice).toBeNull();
      expect(hook.result.current.showsMealGuess).toBe(true);
      expect(meal.openSheet).toHaveBeenCalledTimes(origin === 'sheet' ? 1 : 0);
      expect(meal.reopenReview).toHaveBeenCalledTimes(origin === 'review' ? 1 : 0);
    }
  );

  it('hides the sheet or the review it was opened from', async () => {
    const fromSheet = await readAsMeal();
    act(() => fromSheet.hook.result.current.openChange('sheet'));
    expect(fromSheet.meal.hideSheet).toHaveBeenCalledTimes(1);
    expect(fromSheet.meal.dismissReview).not.toHaveBeenCalled();

    const fromReview = await readAsMeal();
    act(() => fromReview.hook.result.current.openChange('review'));
    expect(fromReview.meal.dismissReview).toHaveBeenCalledTimes(1);
  });

  it('shows a kept review again instead of estimating twice', async () => {
    const { hook, meal } = await readAsMeal({ hasKeptReview: true });

    act(() => hook.result.current.openChange('camera'));
    await act(async () => hook.result.current.chooseMeal());

    expect(meal.reopenReview).toHaveBeenCalledTimes(1);
    expect(meal.takePhoto).toHaveBeenCalledTimes(1);
  });

  it('opens the draft that already holds the photo instead of adding it twice', async () => {
    const { hook, meal } = await readAsMeal({
      collectsPhotos: true,
      draft: { photos: [uri] },
    });

    act(() => hook.result.current.openChange('camera'));
    await act(async () => hook.result.current.chooseMeal());

    expect(meal.openSheet).toHaveBeenCalledTimes(1);
    expect(meal.takePhoto).toHaveBeenCalledTimes(1);
  });

  it('starts the review over when a change from it picks something else', async () => {
    const { hook, meal } = await readAsMeal();
    act(() => hook.result.current.openChange('review'));

    act(() => hook.result.current.leave());

    expect(meal.startOverReview).toHaveBeenCalledTimes(1);
    expect(hook.result.current.showsMealGuess).toBe(false);
  });

  it('offers no change once meal details are typed', async () => {
    const { hook } = await readAsMeal({
      collectsPhotos: true,
      draft: { photos: [uri], name: 'Muesli' },
    });

    expect(hook.result.current.showsMealGuess).toBe(false);
  });

  it('opens no change sheet when no meal was read', () => {
    const { hook } = setup();

    act(() => hook.result.current.openChange('camera'));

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
