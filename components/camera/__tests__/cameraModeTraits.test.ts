import type { CameraSelection } from '@/constants/camera';

import {
  availableCameraModes,
  cameraModeTraits,
  getSafeCameraMode,
  processingModeFor,
  readsMealPhotos,
} from '../cameraModeTraits';

const MODES: CameraSelection[] = ['auto', 'barcode-scan', 'ai-label-scan', 'ai-meal-photo'];
const FLAGS = [false, true];

function originalBottomSlot(state: {
  mode: CameraSelection;
  isAiEnabled: boolean;
  isAIVisionEnabled: boolean;
  showBarcodeTextSearch: boolean;
  collectsPhotos: boolean;
  draftPhotoCount: number;
}) {
  const isAuto = state.mode === 'auto';
  const textSearch =
    state.showBarcodeTextSearch &&
    (state.mode === 'barcode-scan' || (isAuto && state.draftPhotoCount === 0));
  const mealDraft = state.isAiEnabled && state.collectsPhotos;
  const photoContext =
    state.isAiEnabled &&
    state.mode !== 'barcode-scan' &&
    (!isAuto || (state.isAIVisionEnabled && !state.collectsPhotos));

  if (textSearch && !photoContext) {
    return { kind: 'textSearch' };
  }
  if (mealDraft && state.draftPhotoCount > 0) {
    return { kind: 'mealDraft' };
  }
  if (mealDraft || !photoContext) {
    return { kind: 'empty' };
  }

  return { kind: 'photoContext', withTextSearch: textSearch };
}

function originalStill(mode: CameraSelection, addingToDraft: boolean) {
  if (mode === 'barcode-scan') {
    return 'barcode';
  }
  if (mode === 'ai-label-scan') {
    return 'label';
  }
  if (mode === 'ai-meal-photo') {
    return 'meal';
  }

  return addingToDraft ? 'meal' : 'route';
}

describe('getSafeCameraMode', () => {
  it.each<[CameraSelection, boolean, boolean, boolean, CameraSelection]>([
    ['auto', false, false, false, 'auto'],
    ['auto', true, true, true, 'auto'],
    ['barcode-scan', false, true, true, 'barcode-scan'],
    ['ai-meal-photo', false, true, true, 'barcode-scan'],
    ['ai-label-scan', false, false, false, 'barcode-scan'],
    ['ai-label-scan', false, false, true, 'ai-label-scan'],
    ['ai-meal-photo', true, false, true, 'ai-label-scan'],
    ['ai-meal-photo', true, true, true, 'ai-meal-photo'],
    ['ai-label-scan', true, false, false, 'barcode-scan'],
    ['barcode-scan', true, false, true, 'barcode-scan'],
  ])(
    '%s with ai=%s vision=%s canReadLabel=%s becomes %s',
    (mode, ai, vision, canReadLabel, expected) => {
      expect(
        getSafeCameraMode(mode, {
          isAiEnabled: ai,
          isAIVisionEnabled: vision,
          canReadLabel,
        })
      ).toBe(expected);
    }
  );
});

describe('readsMealPhotos', () => {
  it.each<[CameraSelection, boolean, boolean]>([
    ['ai-meal-photo', false, true],
    ['ai-meal-photo', true, true],
    ['auto', true, true],
    ['auto', false, false],
    ['barcode-scan', true, false],
    ['ai-label-scan', true, false],
  ])('%s with vision=%s reads meal photos: %s', (mode, vision, expected) => {
    expect(readsMealPhotos(mode, vision)).toBe(expected);
  });
});

describe('processingModeFor', () => {
  const idle = { isChecking: false, isReadingLabel: false, isProcessing: false };

  it.each<[CameraSelection, Partial<typeof idle>, CameraSelection]>([
    ['barcode-scan', { isProcessing: true }, 'barcode-scan'],
    ['ai-meal-photo', { isReadingLabel: true }, 'ai-meal-photo'],
    ['auto', { isChecking: true, isReadingLabel: true, isProcessing: true }, 'auto'],
    ['auto', {}, 'barcode-scan'],
    ['auto', { isProcessing: true }, 'ai-meal-photo'],
    ['auto', { isReadingLabel: true }, 'ai-label-scan'],
    ['auto', { isReadingLabel: true, isProcessing: true }, 'ai-label-scan'],
  ])('%s with %j resolves to %s', (mode, flags, expected) => {
    expect(processingModeFor(mode, { ...idle, ...flags })).toBe(expected);
  });
});

describe('cameraModeTraits liveLabel', () => {
  const base = {
    isAiEnabled: true,
    isAIVisionEnabled: true,
    showBarcodeTextSearch: false,
    collectsPhotos: false,
    draftPhotoCount: 0,
  };

  it.each<[CameraSelection, boolean, false | 'always' | 'whenSeen']>([
    ['auto', false, 'whenSeen'],
    ['auto', true, false],
    ['barcode-scan', false, false],
    ['barcode-scan', true, false],
    ['ai-label-scan', false, 'always'],
    ['ai-label-scan', true, false],
    ['ai-meal-photo', false, false],
    ['ai-meal-photo', true, false],
  ])('%s with addingToDraft=%s reads live labels as %s', (mode, addingToDraft, expected) => {
    expect(cameraModeTraits({ ...base, mode, addingToDraft }).liveLabel).toBe(expected);
  });
});

describe('availableCameraModes', () => {
  it('offers auto and barcode only when no AI is available', () => {
    expect(availableCameraModes({ canReadLabel: false, canReadMeal: false })).toEqual([
      'auto',
      'barcode-scan',
    ]);
  });

  it('adds the label scan when it can be read', () => {
    expect(availableCameraModes({ canReadLabel: true, canReadMeal: false })).toEqual([
      'auto',
      'barcode-scan',
      'ai-label-scan',
    ]);
  });

  it('adds the meal photo last when it can be read', () => {
    expect(availableCameraModes({ canReadLabel: false, canReadMeal: true })).toEqual([
      'auto',
      'barcode-scan',
      'ai-meal-photo',
    ]);
  });

  it('lists every mode in order when both can be read', () => {
    expect(availableCameraModes({ canReadLabel: true, canReadMeal: true })).toEqual([
      'auto',
      'barcode-scan',
      'ai-label-scan',
      'ai-meal-photo',
    ]);
  });
});

describe('cameraModeTraits matches the original screen for every state', () => {
  for (const mode of MODES)
    for (const isAiEnabled of FLAGS)
      for (const isAIVisionEnabled of FLAGS)
        for (const showBarcodeTextSearch of FLAGS)
          for (const collectsPhotos of FLAGS)
            for (const draftPhotoCount of [0, 1])
              for (const addingToDraft of FLAGS) {
                const state = {
                  mode,
                  isAiEnabled,
                  isAIVisionEnabled,
                  showBarcodeTextSearch,
                  collectsPhotos,
                  draftPhotoCount,
                  addingToDraft,
                };
                const label = JSON.stringify(state);
                const traits = cameraModeTraits(state);
                const isAuto = mode === 'auto';

                it(`bottom slot ${label}`, () => {
                  expect(traits.bottomSlot).toEqual(originalBottomSlot(state));
                });

                it(`handlers ${label}`, () => {
                  expect(traits.still).toBe(originalStill(mode, addingToDraft));
                  expect(traits.watchesCodes).toBe(isAuto || mode === 'barcode-scan');
                  expect(traits.pausesProductCodes).toBe(isAuto && addingToDraft);
                  expect(traits.codesAreIncidental).toBe(isAuto);
                  expect(traits.showsMealError).toBe(isAuto || mode === 'ai-meal-photo');
                  expect(traits.notes).toBe(mode === 'ai-label-scan' ? 'label' : 'meal');
                });
              }
});
