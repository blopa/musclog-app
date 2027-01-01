import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import SmartCameraModal from '@/components/modals/SmartCameraModal';
import type { CameraSelection } from '@/constants/camera';
import type { LabelCapture } from '@/utils/liveLabelSession';

const CAPTURE: LabelCapture = {
  values: { kcal: 365, protein: 12, carbs: 61, fat: 6.4, fiber: 6.7 },
  photo: { uri: 'file:///frame.jpg', isPreview: false },
} as unknown as LabelCapture;

let mockHasMacro: boolean;
let mockLiveArgs: { isReading: boolean; onlyLabels: boolean; onLocked: (c: LabelCapture) => void };
const mockLiveCapture = jest.fn(() => CAPTURE);
const mockReadLabel = jest.fn();
let mockLabelArgs: { isAiEnabled: boolean; onReading: (capture: LabelCapture) => void };
const mockDetectImageCodes = jest.fn();
const mockRecognizeText = jest.fn();
const mockTakeMealPhoto = jest.fn();
let mockOnProduct: (product: { name: string; code?: string }) => void;
let mockMealMode: boolean | undefined;

function mockNull() {
  return null;
}

jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };

  return { useTranslation: () => value };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('@/utils/barcodeScanner', () => ({
  detectBarcodes: jest.fn(),
  detectImageCodes: (uri: string) => mockDetectImageCodes(uri),
}));
jest.mock('@/services/OcrService', () => ({
  recognizeText: (uri: string) => mockRecognizeText(uri),
}));
jest.mock('@/utils/feedbackHaptics', () => ({
  confirmHaptic: jest.fn(),
  mediumImpactHaptic: jest.fn(),
}));
jest.mock('@/utils/liveLabelSupport', () => ({ isLiveLabelSupported: true }));
jest.mock('@/components/camera/useLiveLabelReader', () => ({
  useLiveLabelReader: (args: typeof mockLiveArgs) => {
    mockLiveArgs = args;

    return {
      reading: { values: {} },
      status: { kind: 'point' },
      hasMacro: mockHasMacro,
      capture: mockLiveCapture,
      reset: jest.fn(),
    };
  },
}));
jest.mock('@/components/camera/LiveLabelPanel', () => ({
  LiveLabelStatusLine: mockNull,
  LiveLabelTiles: mockNull,
}));
jest.mock('@/hooks/useGalleryCaptureFlow', () => ({ useGalleryCaptureFlow: () => ({}) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/sentry', () => ({ reportMessage: jest.fn() }));
jest.mock('@/utils/modalTelemetry', () => ({ reportModalEvent: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: (task: Promise<unknown>) => task }));
jest.mock('@/utils/calendarDate', () => ({}));
jest.mock('@/utils/defaultMealType', () => ({ defaultMealType: () => 'lunch' }));
jest.mock('@/utils/trackedMealTotals', () => ({}));
jest.mock('@/constants/aiSettingsRoute', () => ({ aiSettingsHref: () => '/app/settings' }));
jest.mock('@/components/camera/useCameraAiProcessing', () => ({
  useCameraAiProcessing: () => ({ processing: false, isBusy: () => false, cancel: jest.fn() }),
}));
jest.mock('@/components/camera/useLabelScanSession', () => ({
  useLabelScanSession: ({
    onProduct,
    ...args
  }: typeof mockLabelArgs & { onProduct: typeof mockOnProduct }) => {
    mockOnProduct = onProduct;
    mockLabelArgs = args;

    return { takePhoto: mockReadLabel, energy: { unit: '', onChange: jest.fn() }, note: '' };
  },
}));
jest.mock('@/components/camera/useMealCameraSession', () => ({
  useMealCameraSession: ({ isMealPhotoMode }: { isMealPhotoMode: boolean }) => {
    mockMealMode = isMealPhotoMode;

    return {
      takePhoto: mockTakeMealPhoto,
      controls: { addingToDraft: false, canChangeMode: true, gallerySelectionLimit: 1 },
      collectsPhotos: false,
      draft: { photos: [], name: '', description: '', origin: null, addedFat: null, tags: [] },
      discardDraft: jest.fn(),
      dismissReview: jest.fn(),
      holdsOnlyThisPhoto: true,
      resumeKept: () => false,
      abandon: jest.fn(),
      clearError: jest.fn(),
      openSheet: jest.fn(),
      hideSheet: jest.fn(),
      isDraftFull: false,
      isSheetVisible: false,
      error: null,
      review: null,
      draftOffer: null,
      photoDraftRestored: false,
      reviewRestored: false,
      closeReturnsToSheet: false,
      showsMealError: false,
    };
  },
}));
jest.mock('@/hooks/useCameraCaptureFlow', () => ({
  useCameraCaptureFlow: ({ process }: { process: (uri: string) => Promise<void> }) => ({
    takePicture: async () => process('file:///photo.jpg'),
    pickFromGallery: async () => process('file:///photo.jpg'),
  }),
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
jest.mock('@/hooks/useConfettiTrigger', () => ({ useConfettiTrigger: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({}) }));
jest.mock('@/context/ConfettiInteractionsContext', () => ({ ConfettiActivity: {} }));
jest.mock('@/components/ConfettiOverlay', () => ({ __esModule: true, default: mockNull }));
jest.mock('@/components/navigation/navDestinations', () => ({ NAV_DESTINATIONS: {} }));
jest.mock('@/components/SmartCameraActions', () => ({
  SmartCameraPlaceholder: mockNull,
  SmartCameraRoundButton: mockNull,
  SmartCameraTextSearchButton: mockNull,
}));
jest.mock('@/components/SmartCameraFrame', () => ({ SMALL_SCREEN_HEIGHT: 700 }));
jest.mock('platework/src/skin/SkinBox', () => ({ SkinBox: mockNull }));
jest.mock('@/components/DraftRestoredNotice', () => ({
  DraftOffer: mockNull,
  DraftRestoredNotice: mockNull,
}));
jest.mock('@/components/SmartCameraModePicker', () => ({ SmartCameraModePicker: mockNull }));
jest.mock('@/components/CameraView', () => ({
  CameraView: () => <div data-testid="camera-view" />,
}));
jest.mock('@/components/camera/CameraModeButton', () => ({
  CameraModeMenu: mockNull,
}));
jest.mock('@/components/camera/PhotoChoiceSheet', () => ({ PhotoChoiceSheet: mockNull }));
jest.mock('@/components/camera/ReadAsMealNotice', () => ({ ReadAsMealNotice: mockNull }));
jest.mock('@/components/camera/LabelEnergyUnitButton', () => ({
  LabelEnergyUnitButton: mockNull,
}));
jest.mock('@/components/camera/MealDraftButton', () => ({ MealDraftButton: mockNull }));
jest.mock('@/components/camera/MealPhotoDetailsModal', () => ({
  MealPhotoDetailsModal: mockNull,
}));
jest.mock('@/components/modals/useOpticalStreamOffer', () => ({
  useOpticalStreamOffer: () => ({ isReceiveVisible: false, notice: null, receiver: null }),
}));
jest.mock('@/components/modals/SmartCameraShell', () => ({
  SmartCameraShell: (props: {
    cameraSlot: ReactNode;
    children: ReactNode;
    bottomRightControl?: ReactNode;
    onShutterPress?: () => void;
    liveReadout?: { title: string; onConfirm?: () => void };
    onGalleryPress: () => void;
  }) => (
    <div>
      {props.cameraSlot}
      {props.bottomRightControl}
      {props.liveReadout ? (
        <span data-testid="compact-title">{props.liveReadout.title}</span>
      ) : null}
      {props.onShutterPress ? (
        <button data-testid="shutter" onClick={props.onShutterPress} />
      ) : null}
      {props.liveReadout?.onConfirm ? (
        <button data-testid="confirm" onClick={props.liveReadout.onConfirm} />
      ) : null}
      <button data-testid="gallery" onClick={props.onGalleryPress} />
      {props.children}
    </div>
  ),
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: mockNull,
}));
jest.mock('@/components/modals/CreateCustomFoodModal', () => ({
  __esModule: true,
  default: ({
    labelCapture,
    onReadLabelWithAi,
  }: {
    labelCapture?: LabelCapture;
    onReadLabelWithAi?: (uri: string) => void;
  }) => (
    <div data-testid="create-food">
      <span data-testid="food-label-capture">{labelCapture ? 'yes' : 'no'}</span>
      <span data-testid="food-read-with-ai">{onReadLabelWithAi ? 'yes' : 'no'}</span>
    </div>
  ),
}));
jest.mock('@/components/modals/AILabelContextModal', () => ({ AILabelContextModal: mockNull }));
jest.mock('@/components/modals/AINutritionTrackingContextModal', () => ({
  AINutritionTrackingContextModal: mockNull,
}));
jest.mock('@/components/modals/BarcodeTextSearchSheet', () => ({
  BarcodeTextSearchSheet: mockNull,
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({ FoodNotFoundModal: mockNull }));
jest.mock('@/components/modals/FoodSearchModal', () => ({ FoodSearchModal: mockNull }));
jest.mock('@/components/modals/LogMealModal', () => ({ LogMealModal: mockNull }));

const shared = { visible: true, onClose: jest.fn(), onRequestPermission: jest.fn() };

function renderCamera(
  props: Partial<React.ComponentProps<typeof SmartCameraModal>> & { mode: CameraSelection }
) {
  return render(<SmartCameraModal {...shared} permissionGranted={true} {...props} />);
}

const lastLive = () => mockLiveArgs;

beforeEach(() => {
  jest.clearAllMocks();
  mockHasMacro = false;
  mockLiveCapture.mockImplementation(() => CAPTURE);
  mockDetectImageCodes.mockResolvedValue({ productBarcode: null, qrTexts: [] });
  mockRecognizeText.mockResolvedValue({ text: '' });
});

describe('live label reading without AI', () => {
  it('reads the label live with no confirm button until a macro is found', () => {
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: false, isAIVisionEnabled: false });

    expect(lastLive().isReading).toBe(true);
    expect(screen.queryByTestId('confirm')).toBeNull();
  });

  it('hands a shutter photo to the label reader and tells it there is no AI', async () => {
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: false, isAIVisionEnabled: false });

    await act(async () => {
      fireEvent.click(screen.getByTestId('shutter'));
    });

    expect(mockReadLabel).toHaveBeenCalledWith('file:///photo.jpg');
    expect(mockLabelArgs.isAiEnabled).toBe(false);
  });

  it('opens the create-food form with what the reader saw in a still photo', () => {
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: false, isAIVisionEnabled: false });

    act(() => mockLabelArgs.onReading(CAPTURE));

    expect(screen.getByTestId('food-label-capture').textContent).toBe('yes');
  });

  it('opens the create-food form without AI when the confirm button is pressed', () => {
    mockHasMacro = true;
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: false, isAIVisionEnabled: false });

    fireEvent.click(screen.getByTestId('confirm'));

    expect(mockLiveCapture).toHaveBeenCalled();
    expect(screen.getByTestId('food-label-capture').textContent).toBe('yes');
    expect(screen.getByTestId('food-read-with-ai').textContent).toBe('no');
  });

  it('opens the create-food form and stops reading when the reader locks', () => {
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: false, isAIVisionEnabled: false });

    act(() => {
      lastLive().onLocked(CAPTURE);
    });

    expect(screen.getByTestId('food-label-capture').textContent).toBe('yes');
    expect(lastLive().isReading).toBe(false);
  });
});

describe('live label reading with AI', () => {
  it('shows the shutter and no confirm button until a macro is found', () => {
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: true, isAIVisionEnabled: true });

    expect(screen.getByTestId('shutter')).toBeTruthy();
    expect(screen.queryByTestId('confirm')).toBeNull();
  });

  it('hands a shutter photo to the label reader and tells it AI is set up', async () => {
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: true, isAIVisionEnabled: true });

    await act(async () => {
      fireEvent.click(screen.getByTestId('shutter'));
    });

    expect(mockReadLabel).toHaveBeenCalledWith('file:///photo.jpg');
    expect(mockLabelArgs.isAiEnabled).toBe(true);
  });

  it('passes the AI reader to the form once a macro is found', () => {
    mockHasMacro = true;
    renderCamera({ mode: 'ai-label-scan', isAiEnabled: true, isAIVisionEnabled: true });

    fireEvent.click(screen.getByTestId('confirm'));

    expect(screen.getByTestId('food-read-with-ai').textContent).toBe('yes');
  });
});

describe('live label reading in other modes', () => {
  it('does not read live or offer confirm in barcode mode', () => {
    mockHasMacro = true;
    renderCamera({ mode: 'barcode-scan' });

    expect(lastLive().isReading).toBe(false);
    expect(screen.queryByTestId('confirm')).toBeNull();
  });

  it('reads only labels in auto mode and shows no title before a macro is found', () => {
    renderCamera({ mode: 'auto', isAllInOne: true });

    expect(lastLive().onlyLabels).toBe(true);
    expect(screen.queryByTestId('compact-title')).toBeNull();
  });

  it('shows the title in auto mode once a macro is found', () => {
    mockHasMacro = true;
    renderCamera({ mode: 'auto', isAllInOne: true });

    expect(screen.getByTestId('compact-title')).toBeTruthy();
  });

  it('does not read live without camera permission', () => {
    renderCamera({ mode: 'ai-label-scan', permissionGranted: null });

    expect(lastLive().isReading).toBe(false);
  });
});
