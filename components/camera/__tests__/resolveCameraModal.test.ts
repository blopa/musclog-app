import { resolveCameraModal } from '@/components/camera/resolveCameraModal';

const nothing = {
  isReceivingOptical: false,
  choice: null,
  overlay: null,
  detectedBarcode: null,
  missingProduct: null,
  isMealSheetVisible: false,
  review: null,
};

const everything = {
  isReceivingOptical: true,
  choice: { reason: { kind: 'change' as const }, uri: 'file://photo.jpg' },
  overlay: { kind: 'modeMenu' as const },
  detectedBarcode: '3017620425035',
  missingProduct: { kind: 'notFound' as const, barcode: '3017620425035' },
  isMealSheetVisible: true,
  review: { mealName: 'Lunch' },
};

describe('resolveCameraModal', () => {
  it('shows nothing when nothing asks for a modal', () => {
    expect(resolveCameraModal(nothing)).toBeNull();
  });

  it('picks one modal in a fixed order of priority', () => {
    const state: Record<string, unknown> = { ...everything };
    const shown: (string | undefined)[] = [];

    for (const key of Object.keys(nothing) as (keyof typeof nothing)[]) {
      shown.push(resolveCameraModal(state as never)?.kind);
      state[key] = nothing[key];
    }

    expect(shown).toEqual([
      'opticalReceiver',
      'photoChoice',
      'modeMenu',
      'foodDetails',
      'missingProduct',
      'mealPhotos',
      'mealReview',
    ]);
    expect(resolveCameraModal(state as never)).toBeNull();
  });

  it('shows a read label in the food details', () => {
    expect(
      resolveCameraModal({
        ...nothing,
        overlay: { kind: 'aiLabelDetails', product: {} as never },
      })
    ).toEqual({ kind: 'foodDetails' });
  });
});
