import type { CameraSelection } from '@/constants/camera';

export type StillHandler = 'barcode' | 'route' | 'meal' | 'label';

export type BottomSlot =
  | { kind: 'textSearch' }
  | { kind: 'mealDraft' }
  | { kind: 'empty' }
  | { kind: 'photoContext'; withTextSearch: boolean };

export function getSafeCameraMode(
  mode: CameraSelection,
  {
    isAiEnabled,
    isAIVisionEnabled,
    canReadLabel,
  }: { isAiEnabled: boolean; isAIVisionEnabled: boolean; canReadLabel: boolean }
): CameraSelection {
  if (mode === 'ai-meal-photo') {
    if (isAiEnabled && isAIVisionEnabled) {
      return mode;
    }

    return isAiEnabled && canReadLabel ? 'ai-label-scan' : 'barcode-scan';
  }

  if (mode === 'ai-label-scan' && !canReadLabel) {
    return 'barcode-scan';
  }

  return mode;
}

export function readsMealPhotos(mode: CameraSelection, isAIVisionEnabled: boolean): boolean {
  return mode === 'ai-meal-photo' || (mode === 'auto' && isAIVisionEnabled);
}

type CameraModeState = {
  mode: CameraSelection;
  isAiEnabled: boolean;
  isAIVisionEnabled: boolean;
  showBarcodeTextSearch: boolean;
  collectsPhotos: boolean;
  draftPhotoCount: number;
  addingToDraft: boolean;
};

function stillHandlerFor(mode: CameraSelection, addingToDraft: boolean): StillHandler {
  switch (mode) {
    case 'barcode-scan':
      return 'barcode';
    case 'ai-label-scan':
      return 'label';
    case 'ai-meal-photo':
      return 'meal';
    case 'auto':
      return addingToDraft ? 'meal' : 'route';
  }
}

function bottomSlotFor({
  mode,
  isAiEnabled,
  isAIVisionEnabled,
  showBarcodeTextSearch,
  collectsPhotos,
  draftPhotoCount,
}: CameraModeState): BottomSlot {
  const isAuto = mode === 'auto';
  const offersTextSearch =
    showBarcodeTextSearch && (mode === 'barcode-scan' || (isAuto && draftPhotoCount === 0));
  const offersContext =
    isAiEnabled && mode !== 'barcode-scan' && (!isAuto || (isAIVisionEnabled && !collectsPhotos));
  const keepsDraft = isAiEnabled && collectsPhotos;

  if (offersTextSearch && !offersContext) {
    return { kind: 'textSearch' };
  }

  if (keepsDraft && draftPhotoCount > 0) {
    return { kind: 'mealDraft' };
  }

  if (keepsDraft || !offersContext) {
    return { kind: 'empty' };
  }

  return { kind: 'photoContext', withTextSearch: offersTextSearch };
}

export type LiveLabelMode = 'always' | 'whenSeen' | false;

function liveLabelFor(mode: CameraSelection, addingToDraft: boolean): LiveLabelMode {
  if (addingToDraft) {
    return false;
  }

  switch (mode) {
    case 'ai-label-scan':
      return 'always';
    case 'auto':
      return 'whenSeen';
    case 'barcode-scan':
    case 'ai-meal-photo':
      return false;
  }
}

export function availableCameraModes({
  canReadLabel,
  canReadMeal,
}: {
  canReadLabel: boolean;
  canReadMeal: boolean;
}): CameraSelection[] {
  const modes: CameraSelection[] = ['auto', 'barcode-scan'];

  if (canReadLabel) {
    modes.push('ai-label-scan');
  }

  if (canReadMeal) {
    modes.push('ai-meal-photo');
  }

  return modes;
}

export function cameraModeTraits(state: CameraModeState) {
  const { mode, addingToDraft } = state;
  const isAuto = mode === 'auto';

  return {
    still: stillHandlerFor(mode, addingToDraft),
    watchesCodes: isAuto || mode === 'barcode-scan',
    pausesProductCodes: isAuto && addingToDraft,
    codesAreIncidental: isAuto,
    showsMealError: isAuto || mode === 'ai-meal-photo',
    notes: mode === 'ai-label-scan' ? ('label' as const) : ('meal' as const),
    liveLabel: liveLabelFor(mode, addingToDraft),
    bottomSlot: bottomSlotFor(state),
  };
}

export function processingModeFor(
  mode: CameraSelection,
  {
    isChecking,
    isReadingLabel,
    isProcessing,
  }: { isChecking: boolean; isReadingLabel: boolean; isProcessing: boolean }
): CameraSelection {
  if (mode !== 'auto' || isChecking) {
    return mode;
  }

  if (isReadingLabel) {
    return 'ai-label-scan';
  }

  return isProcessing ? 'ai-meal-photo' : 'barcode-scan';
}
