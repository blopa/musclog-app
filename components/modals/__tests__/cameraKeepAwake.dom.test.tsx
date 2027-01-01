import { render } from '@testing-library/react';

import { BarcodeCameraModal } from '@/components/modals/BarcodeCameraModal';
import SmartCameraModal from '@/components/modals/SmartCameraModal';
import type { CameraMode } from '@/constants/camera';

function mockNull() {
  return null;
}

const mockKeepAwake = jest.fn();
let mockBarcode: { detectedBarcode: string | null; isSearchingBarcode: boolean };
let mockIsProcessing = false;
let mockLiveSupported = true;

jest.mock('@/utils/sentry', () => ({ reportMessage: jest.fn() }));
jest.mock('@/utils/liveLabelSupport', () => ({
  get isLiveLabelSupported() {
    return mockLiveSupported;
  },
}));
jest.mock('@/components/camera/useLiveLabelReader', () => ({
  useLiveLabelReader: () => ({ hasMacro: false, reset: jest.fn() }),
}));
jest.mock('@/components/camera/LiveLabelPanel', () => ({
  LiveLabelStatusLine: mockNull,
  LiveLabelTiles: mockNull,
}));
jest.mock('@/hooks/useGalleryCaptureFlow', () => ({ useGalleryCaptureFlow: () => ({}) }));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/components/camera/useLabelScanSession', () => ({
  useLabelScanSession: () => ({ energy: { unit: '', onChange: jest.fn() }, note: '' }),
}));
jest.mock('@/components/camera/useCameraAiProcessing', () => ({
  useCameraAiProcessing: () => ({ processing: mockIsProcessing }),
}));
jest.mock('@/components/camera/LabelEnergyUnitButton', () => ({
  LabelEnergyUnitButton: () => null,
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({
  useKeepScreenAwake: (_tag: string, enabled: boolean) => mockKeepAwake(enabled),
}));
jest.mock('@/hooks/useBarcodeLookup', () => ({
  useBarcodeLookup: () => ({ ...mockBarcode, missingProduct: null, isClaimed: () => false }),
}));
jest.mock('@/hooks/useBarcodeReader', () => ({
  useBarcodeReader: () => ({ isSearchingPhoto: false }),
}));
jest.mock('@/components/camera/usePhotoRouting', () => ({
  usePhotoRouting: () => ({ isChecking: false, choice: null, hasMealGuess: false }),
}));
jest.mock('@/components/camera/CameraModeButton', () => ({
  CameraModeButton: mockNull,
  CameraModeMenu: mockNull,
}));
jest.mock('@/components/camera/PhotoChoiceSheet', () => ({ PhotoChoiceSheet: mockNull }));
jest.mock('@/components/camera/ReadAsMealNotice', () => ({ ReadAsMealNotice: mockNull }));
jest.mock('@/components/SmartCameraFrame', () => ({ SMALL_SCREEN_HEIGHT: 700 }));
jest.mock('@/constants/aiSettingsRoute', () => ({}));
jest.mock('@/components/camera/useMealCameraSession', () => ({
  useMealCameraSession: () => ({
    controls: {},
    draft: { photos: [] },
    review: null,
  }),
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useCameraCaptureFlow', () => ({
  useCameraCaptureFlow: () => ({}),
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({ useConfettiTrigger: () => ({}) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('@/utils/calendarDate', () => ({}));
jest.mock('@/components/navigation/navDestinations', () => ({ NAV_DESTINATIONS: {} }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({}) }));
jest.mock('@/components/modals/useOpticalStreamOffer', () => ({
  useOpticalStreamOffer: () => ({ isReceiveVisible: false }),
}));
jest.mock('@/components/camera/MealDraftButton', () => ({ MealDraftButton: mockNull }));
jest.mock('@/components/camera/MealPhotoDetailsModal', () => ({
  MealPhotoDetailsModal: mockNull,
}));
jest.mock('@/components/CameraView', () => ({ CameraView: mockNull }));
jest.mock('@/components/DraftRestoredNotice', () => ({
  DraftOffer: mockNull,
  DraftRestoredNotice: mockNull,
}));
jest.mock('@/components/ConfettiOverlay', () => ({ __esModule: true, default: mockNull }));
jest.mock('@/components/SmartCameraActions', () => ({}));
jest.mock('@/context/ConfettiInteractionsContext', () => ({ ConfettiActivity: {} }));
jest.mock('@/utils/handleError', () => ({}));
jest.mock('@/utils/snackbarService', () => ({}));
jest.mock('@/components/modals/AILabelContextModal', () => ({ AILabelContextModal: mockNull }));
jest.mock('@/components/modals/AINutritionTrackingContextModal', () => ({
  AINutritionTrackingContextModal: mockNull,
}));
jest.mock('@/components/modals/BarcodeTextSearchSheet', () => ({
  BarcodeTextSearchSheet: mockNull,
}));
jest.mock('@/components/modals/CreateCustomFoodModal', () => ({
  __esModule: true,
  default: mockNull,
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: mockNull,
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({ FoodNotFoundModal: mockNull }));
jest.mock('@/components/modals/FoodSearchModal', () => ({ FoodSearchModal: mockNull }));
jest.mock('@/components/modals/LogMealModal', () => ({ LogMealModal: mockNull }));
jest.mock('@/components/modals/SmartCameraShell', () => ({ SmartCameraShell: mockNull }));

const shared = { visible: true, onClose: jest.fn(), onRequestPermission: jest.fn() };

const smartCameraStaysAwake = (mode: CameraMode, permissionGranted: boolean | null = true) => {
  render(<SmartCameraModal {...shared} mode={mode} permissionGranted={permissionGranted} />);

  return mockKeepAwake.mock.lastCall?.[0];
};

const formScannerStaysAwake = (permissionGranted: boolean | null = true) => {
  render(
    <BarcodeCameraModal
      {...shared}
      onBarcodeScanned={jest.fn()}
      permissionGranted={permissionGranted}
    />
  );

  return mockKeepAwake.mock.lastCall?.[0];
};

describe('camera keep-awake', () => {
  beforeEach(() => {
    mockKeepAwake.mockClear();
    mockBarcode = { detectedBarcode: null, isSearchingBarcode: false };
    mockIsProcessing = false;
    mockLiveSupported = true;
  });

  it('keeps the screen on while either barcode scanner is live', () => {
    expect(smartCameraStaysAwake('barcode-scan')).toBe(true);
    expect(formScannerStaysAwake()).toBe(true);
  });

  it('leaves the screen timeout alone while a meal photo is awaited', () => {
    expect(smartCameraStaysAwake('ai-meal-photo')).toBe(false);
  });

  it('keeps the screen on while a label is being read from the live picture', () => {
    expect(smartCameraStaysAwake('ai-label-scan')).toBe(true);
  });

  it('leaves the screen timeout alone on a label where nothing reads the live picture', () => {
    mockLiveSupported = false;

    expect(smartCameraStaysAwake('ai-label-scan')).toBe(false);
  });

  it('keeps the screen on while a photo is being analysed', () => {
    mockIsProcessing = true;

    expect(smartCameraStaysAwake('ai-meal-photo')).toBe(true);
  });

  it.each([false, null])('does not keep the screen on with permission %s', (permission) => {
    expect(smartCameraStaysAwake('barcode-scan', permission)).toBe(false);
    expect(formScannerStaysAwake(permission)).toBe(false);
  });

  it('lets the screen sleep once a scanned product is open', () => {
    mockBarcode.detectedBarcode = '3017620425035';

    expect(smartCameraStaysAwake('barcode-scan')).toBe(false);
  });
});
