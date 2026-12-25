import { act, renderHook } from '@testing-library/react';

import { findLiveIds } from '@/database/findLiveIds';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { copyImageToDocumentDirectory, deleteFoodImage } from '@/utils/file';

import type { CameraAiProcessing } from '../useCameraAiProcessing';
import { useMealCameraSession } from '../useMealCameraSession';

let mockFlow: 'quick' | 'detailed' = 'quick';
const mockEstimate = jest.fn();

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ aiMealCameraFlow: mockFlow, aiProvider: 'gemini' }),
}));
jest.mock('@/hooks/useMealPhotoLimit', () => ({ useMealPhotoLimit: () => 5 }));
jest.mock('../useMealPhotoEstimate', () => ({
  useMealPhotoEstimate: () => mockEstimate,
}));
const mockDrafts = new Map<string, unknown>();
jest.mock('@/utils/drafts/draftStore', () => ({
  readDraftEntry: jest.fn(async (kind: string) => {
    const data = mockDrafts.get(kind);
    return data ? { data, savedAt: 123 } : null;
  }),
  writeDraft: jest.fn(async (kind: string, data: unknown) => {
    mockDrafts.set(kind, JSON.parse(JSON.stringify(data)));
  }),
  deleteDraft: jest.fn(async (kind: string) => {
    mockDrafts.delete(kind);
  }),
}));
jest.mock('@/utils/drafts/draftImages', () => ({
  keepDraftPhoto: (folder: string, uri: string) =>
    `file:///drafts/${folder}/${uri.split('/').pop()}`,
  toStoredImage: (uri?: string) => uri || undefined,
  fromStoredImage: (uri?: string) => uri,
}));
jest.mock('@/database/findLiveIds', () => ({ findLiveIds: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/services/trackedMealLogging', () => ({ logTrackedMeal: jest.fn() }));
jest.mock('@/utils/file', () => ({
  copyImageToDocumentDirectory: jest.fn(),
  deleteFoodImage: jest.fn(),
}));

const review = {
  mealName: 'Plate',
  ingredients: [{ name: 'Rice', kcal: 100, protein: 1, carbs: 2, fat: 3, grams: 50 }],
  photoUri: 'file:///tmp/crop.jpg',
};
const loggedIngredients = [
  { name: 'Rice (edited)', kcal: 90, protein: 1, carbs: 2, fat: 3, grams: 40 },
];
const when = {
  date: new Date(2026, 0, 1),
  consumedTime: new Date(2026, 0, 1, 12),
  mealType: 'lunch' as const,
  mealName: 'Plate',
  changedRows: [0],
  ingredients: loggedIngredients,
};

const ai = {
  isBusy: () => false,
} as unknown as CameraAiProcessing;

const render = (isMealPhotoMode = true) =>
  renderHook(({ visible }) => useMealCameraSession({ visible, isMealPhotoMode, ai }), {
    initialProps: { visible: true },
  });

const keptReview = { ...review, photoUri: 'file:///drafts/mealEstimate/crop.jpg', edit: {} };

async function reopen(isMealPhotoMode?: boolean) {
  const hook = render(isMealPhotoMode);
  await act(async () => {});

  return hook;
}

async function reviewing() {
  mockEstimate.mockImplementation(async ({ onEstimate }) => onEstimate(review));
  const hook = render();
  await act(async () => hook.result.current.takePhoto(review.photoUri));

  return hook;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDrafts.clear();
  mockFlow = 'quick';
  jest.mocked(findLiveIds).mockResolvedValue(new Set(['food-live']));
  jest.mocked(copyImageToDocumentDirectory).mockResolvedValue('file:///documents/food.jpg');
  jest.mocked(logTrackedMeal).mockResolvedValue({ usedImage: true });
});

describe('the quick flow', () => {
  it('estimates each photo straight away and shows its review', async () => {
    const hook = await reviewing();

    expect(mockEstimate).toHaveBeenCalledWith(
      expect.objectContaining({ photos: [review.photoUri] })
    );
    expect(hook.result.current.review).toEqual(keptReview);
    expect(hook.result.current.isSheetVisible).toBe(false);
  });
});

describe('the detailed flow', () => {
  beforeEach(() => {
    mockFlow = 'detailed';
  });

  it('collects photos and estimates only from the sheet', async () => {
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));

    expect(mockEstimate).not.toHaveBeenCalled();
    expect(hook.result.current.isSheetVisible).toBe(true);
    expect(hook.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/a.jpg']);

    act(() => hook.result.current.estimateDraft());

    expect(mockEstimate).toHaveBeenCalledWith(
      expect.objectContaining({ photos: ['file:///drafts/cameraMeal/a.jpg'] })
    );
    expect(hook.result.current.isSheetVisible).toBe(false);
  });

  it('keeps the photos for the next time the camera opens', async () => {
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    await act(async () => hook.rerender({ visible: false }));
    expect(hook.result.current.draft.photos).toEqual([]);
    hook.unmount();

    const next = await reopen();

    expect(next.result.current.draft.photos).toEqual([]);
    expect(next.result.current.draftOffer?.availableAt).toBe(123);
    await act(async () => next.result.current.draftOffer?.resume());
    expect(next.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/a.jpg']);
    expect(next.result.current.photoDraftRestored).toBe(true);
    expect(next.result.current.isSheetVisible).toBe(true);
  });

  it('does not bring the photos back into barcode scanning', async () => {
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    hook.unmount();

    const next = await reopen(false);

    expect(next.result.current.draft.photos).toEqual([]);
    expect(next.result.current.draftOffer).toBeNull();
  });

  it('offers the draft only in meal mode after switching modes', async () => {
    const previous = render();
    await act(async () => previous.result.current.takePhoto('file:///a.jpg'));
    previous.unmount();
    const next = renderHook(
      ({ isMealPhotoMode }) => useMealCameraSession({ visible: true, isMealPhotoMode, ai }),
      {
        initialProps: { isMealPhotoMode: false },
      }
    );
    await act(async () => {});
    expect(next.result.current.draftOffer).toBeNull();
    await act(async () => next.rerender({ isMealPhotoMode: true }));
    expect(next.result.current.draft.photos).toEqual([]);
    expect(next.result.current.draftOffer).not.toBeNull();
    await act(async () => next.result.current.draftOffer?.resume());
    expect(next.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/a.jpg']);
    expect(next.result.current.isSheetVisible).toBe(true);
  });

  it('forgets the photos once they are discarded', async () => {
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    await act(async () => hook.result.current.discardDraft());

    expect(mockDrafts.has('cameraMeal')).toBe(false);
  });
});

describe('logging the review', () => {
  it('saves the meal with a kept copy of its photo and ends the review', async () => {
    const hook = await reviewing();
    await act(async () => hook.result.current.logReview(when));

    expect(logTrackedMeal).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: loggedIngredients,
        changedRows: [0],
        consumedTime: when.consumedTime,
        mealName: 'Plate',
        imageUrl: 'file:///documents/food.jpg',
      })
    );
    expect(deleteFoodImage).not.toHaveBeenCalled();
    expect(hook.result.current.review).toBeNull();
  });

  it('deletes the copied photo when the meal cannot be written, and keeps the review', async () => {
    jest.mocked(logTrackedMeal).mockRejectedValue(new Error('db'));
    const hook = await reviewing();

    await act(async () => {
      await expect(hook.result.current.logReview(when)).rejects.toThrow('db');
    });

    expect(deleteFoodImage).toHaveBeenCalledWith('file:///documents/food.jpg');
    expect(hook.result.current.review).toEqual(keptReview);
  });
});

describe('an estimate waiting for review', () => {
  it('comes back with the edits after the camera was closed', async () => {
    const hook = await reviewing();
    await act(async () =>
      hook.result.current.editReview({
        ingredients: [{ ...loggedIngredients[0], foodId: 'food-gone' }],
        changedRows: [0],
        portionGrams: 80,
      })
    );
    await act(async () => hook.result.current.dismissReview());
    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.draftOffer).not.toBeNull();
    hook.unmount();

    const next = await reopen();

    expect(next.result.current.review).toBeNull();
    expect(next.result.current.draftOffer?.availableAt).toBe(123);
    await act(async () => next.result.current.draftOffer?.resume());
    expect(next.result.current.review).toEqual({
      ...keptReview,
      ingredients: loggedIngredients,
      edit: { changedRows: [0], portionGrams: 80 },
    });
    expect(next.result.current.reviewRestored).toBe(true);
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it('does not open a pending review after a new scan starts', async () => {
    const previous = await reviewing();
    previous.unmount();
    const next = await reopen();
    let finishLookup!: (ids: Set<string>) => void;
    const lookup = new Promise<Set<string>>((resolve) => {
      finishLookup = resolve;
    });
    jest.mocked(findLiveIds).mockReturnValue(lookup);
    mockEstimate.mockImplementation(async () => {});

    act(() => next.result.current.draftOffer?.resume());
    await act(async () => {});
    await act(async () => next.result.current.takePhoto('file:///new.jpg'));
    await act(async () => finishLookup(new Set()));

    expect(next.result.current.review).toBeNull();
    expect(mockEstimate).toHaveBeenLastCalledWith(
      expect.objectContaining({ photos: ['file:///new.jpg'] })
    );
  });

  it('is forgotten on start over', async () => {
    const hook = await reviewing();
    await act(async () => hook.result.current.startOverReview());

    expect(hook.result.current.review).toBeNull();
    expect(mockDrafts.has('mealEstimate')).toBe(false);
  });

  it('is forgotten once the meal is logged', async () => {
    const hook = await reviewing();
    await act(async () => hook.result.current.logReview(when));

    expect(mockDrafts.has('mealEstimate')).toBe(false);
  });
});

describe('meal photos taken by the auto camera', () => {
  it('collects photos in the detailed flow like the meal mode', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///auto.jpg'));

    expect(hook.result.current.collectsPhotos).toBe(true);
    expect(mockEstimate).not.toHaveBeenCalled();
    expect(hook.result.current.isSheetVisible).toBe(true);
    expect(hook.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/auto.jpg']);
  });

  it('offers the kept photos when the camera opens again and brings them back on resume', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///auto.jpg'));
    await act(async () => hook.rerender({ visible: false }));
    hook.unmount();

    const next = await reopen();

    expect(next.result.current.draft.photos).toEqual([]);
    expect(next.result.current.draftOffer).not.toBeNull();
    expect(next.result.current.draftOffer?.availableAt).toBe(123);
    await act(async () => next.result.current.draftOffer?.resume());
    expect(next.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/auto.jpg']);
    expect(next.result.current.photoDraftRestored).toBe(true);
    expect(next.result.current.isSheetVisible).toBe(true);
  });

  it('removes the offer when the saved photos are discarded and does not offer them again', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///auto.jpg'));
    await act(async () => hook.rerender({ visible: false }));
    hook.unmount();

    const next = await reopen();
    expect(next.result.current.draftOffer).not.toBeNull();
    await act(async () => next.result.current.draftOffer?.discard());

    expect(next.result.current.draftOffer).toBeNull();
    expect(mockDrafts.has('cameraMeal')).toBe(false);
    next.unmount();

    const later = await reopen();

    expect(later.result.current.draftOffer).toBeNull();
    expect(later.result.current.draft.photos).toEqual([]);
  });
});

describe('failures in the quick flow', () => {
  it('reports an estimate failure to the onFailure callback', async () => {
    const onFailure = jest.fn();
    mockEstimate.mockImplementation(async ({ onError }) => onError('no meal found'));
    const hook = render();

    await act(async () => hook.result.current.takePhoto(review.photoUri, { onFailure }));

    expect(mockEstimate).toHaveBeenCalledWith(expect.objectContaining({ onError: onFailure }));
    expect(onFailure).toHaveBeenCalledWith('no meal found');
    expect(hook.result.current.error).toBeNull();
  });
});

describe('a change of meal the routing asks for', () => {
  it('hides the sheet on suspend from the sheet and opens it again on resume', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    expect(hook.result.current.isSheetVisible).toBe(true);

    act(() => hook.result.current.suspend('sheet'));
    expect(hook.result.current.isSheetVisible).toBe(false);

    act(() => hook.result.current.resume('sheet'));
    expect(hook.result.current.isSheetVisible).toBe(true);
  });

  it('hides the review on suspend from the review and shows it again on resume', async () => {
    const hook = await reviewing();

    act(() => hook.result.current.suspend('review'));
    expect(hook.result.current.review).toBeNull();

    act(() => hook.result.current.resume('review'));
    expect(hook.result.current.review).toEqual(keptReview);
  });

  it('leaves the sheet alone for a change from the camera', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));

    act(() => hook.result.current.suspend('camera'));
    expect(hook.result.current.isSheetVisible).toBe(true);

    act(() => hook.result.current.resume('camera'));
    expect(hook.result.current.isSheetVisible).toBe(true);
    expect(hook.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/a.jpg']);
  });

  it('brings a hidden review back instead of estimating again', async () => {
    const hook = await reviewing();
    act(() => hook.result.current.suspend('review'));

    let kept = false;
    act(() => {
      kept = hook.result.current.resumeKept();
    });

    expect(kept).toBe(true);
    expect(hook.result.current.review).toEqual(keptReview);
    expect(mockEstimate).toHaveBeenCalledTimes(1);
  });

  it('opens the sheet that already holds the photo instead of adding it again', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    act(() => hook.result.current.hideSheet());

    let kept = false;
    act(() => {
      kept = hook.result.current.resumeKept();
    });

    expect(kept).toBe(true);
    expect(hook.result.current.isSheetVisible).toBe(true);
    expect(hook.result.current.draft.photos).toEqual(['file:///drafts/cameraMeal/a.jpg']);
    expect(mockEstimate).not.toHaveBeenCalled();
  });

  it('keeps nothing when there is no review and no photo', () => {
    const hook = render();

    let kept = true;
    act(() => {
      kept = hook.result.current.resumeKept();
    });

    expect(kept).toBe(false);
    expect(hook.result.current.isSheetVisible).toBe(false);
  });

  it('starts the review over when abandoned from the review', async () => {
    const hook = await reviewing();

    act(() => hook.result.current.abandon('review'));

    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.isSheetVisible).toBe(false);
  });

  it('discards typed photos and hides the sheet when abandoned with input', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));

    act(() => hook.result.current.abandon(undefined));

    expect(hook.result.current.draft.photos).toEqual([]);
    expect(hook.result.current.isSheetVisible).toBe(false);
    expect(mockDrafts.has('cameraMeal')).toBe(false);
  });

  it('only hides the sheet when abandoned with nothing typed', () => {
    mockFlow = 'detailed';
    const hook = render();
    act(() => hook.result.current.openSheet());

    act(() => hook.result.current.abandon(undefined));

    expect(hook.result.current.isSheetVisible).toBe(false);
    expect(hook.result.current.draft.photos).toEqual([]);
  });
});

describe('whether a photo is the only thing a meal guess is about', () => {
  it('holds in the quick flow with nothing typed', () => {
    const hook = render();

    expect(hook.result.current.holdsOnlyThisPhoto).toBe(true);
  });

  it('holds in the detailed flow with exactly one photo', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));

    expect(hook.result.current.holdsOnlyThisPhoto).toBe(true);
  });

  it('does not hold in the detailed flow with two photos', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    await act(async () => hook.result.current.takePhoto('file:///b.jpg'));

    expect(hook.result.current.holdsOnlyThisPhoto).toBe(false);
  });

  it('does not hold once a name is typed', async () => {
    mockFlow = 'detailed';
    const hook = render();
    await act(async () => hook.result.current.takePhoto('file:///a.jpg'));
    act(() => hook.result.current.dispatch({ type: 'setName', value: 'Muesli' }));

    expect(hook.result.current.holdsOnlyThisPhoto).toBe(false);
  });
});
