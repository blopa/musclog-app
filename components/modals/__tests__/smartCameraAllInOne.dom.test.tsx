import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import SmartCameraModal from '@/components/modals/SmartCameraModal';
import type { CameraSelection } from '@/constants/camera';
import { base44Encode } from '@/utils/optical/base44';
import { packFrame } from '@/utils/optical/frameProtocol';

const PHOTO = 'file:///photo.jpg';
const BARCODE = '3017620425035';
const LABEL_TEXT =
  'Nutrition facts per 100 g Energy 250 kcal Protein 8 g Carbohydrate 40 g Fat 6 g';

const mockDetectImageCodes = jest.fn();
const mockRecognizeText = jest.fn();
const mockReadLabel = jest.fn();
const mockTakeMealPhoto = jest.fn();
const mockRemovePhoto = jest.fn();
let mockCapture: () => Promise<void>;
let mockLiveScan: ((event: { data: string; type?: string }) => void) | undefined;
let mockAddingToDraft: boolean;
let mockPhotos: string[];

const transferFrame = (seq: number) =>
  base44Encode(
    packFrame(
      { blockLen: 8, k: 4, payloadFnv: 0x1234_5678, seq, sessionId: 0xabcd, totalLen: 32 },
      new Uint8Array(8).fill(seq)
    )
  );

function mockNull() {
  return null;
}

jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };

  return { useTranslation: () => value };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('@/utils/barcodeScanner', () => ({
  detectImageCodes: (uri: string) => mockDetectImageCodes(uri),
}));
jest.mock('@/services/OcrService', () => ({
  recognizeText: (uri: string) => mockRecognizeText(uri),
}));
jest.mock('@/utils/file', () => ({ detectBarcodes: jest.fn() }));
jest.mock('@/utils/feedbackHaptics', () => ({ mediumImpactHaptic: jest.fn() }));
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
  useLabelScanSession: () => ({
    takePhoto: mockReadLabel,
    energy: { unit: '', onChange: jest.fn() },
    note: '',
  }),
}));
jest.mock('@/components/camera/useMealCameraSession', () => ({
  useMealCameraSession: () => ({
    takePhoto: mockTakeMealPhoto,
    controls: { addingToDraft: mockAddingToDraft, canChangeMode: true },
    draft: { photos: mockPhotos },
    dispatch: mockRemovePhoto,
    clearError: jest.fn(),
    openSheet: jest.fn(),
    hideSheet: jest.fn(),
    error: null,
    review: null,
  }),
}));
jest.mock('@/hooks/useCameraCaptureFlow', () => ({
  useCameraCaptureFlow: ({ process }: { process: (uri: string) => Promise<void> }) => ({
    takePicture: () => mockCapture(),
    pickFromGallery: () => process('file:///photo.jpg'),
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
jest.mock('@/components/skin/SkinBox', () => ({ SkinBox: mockNull }));
jest.mock('@/components/DraftRestoredNotice', () => ({
  DraftOffer: mockNull,
  DraftRestoredNotice: mockNull,
}));
jest.mock('@/components/CameraView', () => ({
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned?: typeof mockLiveScan }) => {
    mockLiveScan = onBarcodeScanned;

    return <div data-testid="camera-view" />;
  },
}));
jest.mock('@/components/camera/CameraModeButton', () => ({
  CameraModeButton: ({ selection, onPress }: { selection: string; onPress: () => void }) => (
    <button data-testid="camera-mode-button" onClick={onPress}>
      {selection}
    </button>
  ),
  CameraModeMenu: ({ onSelect }: { onSelect: (mode: string) => void }) => (
    <button data-testid="pick-meal-mode" onClick={() => onSelect('ai-meal-photo')} />
  ),
}));
jest.mock('@/components/camera/PhotoChoiceSheet', () => ({
  PhotoChoiceSheet: (props: {
    reason: { kind: string };
    onReadLabel: () => void;
    onReadMeal: () => void;
  }) => (
    <div data-testid="choice-sheet">
      <span data-testid="choice-reason">{props.reason.kind}</span>
      <button data-testid="choose-label" onClick={props.onReadLabel} />
      <button data-testid="choose-meal" onClick={props.onReadMeal} />
    </div>
  ),
}));
jest.mock('@/components/camera/ReadAsMealNotice', () => ({
  ReadAsMealNotice: ({ onChange }: { onChange: () => void }) => (
    <button data-testid="read-as-meal-change" onClick={onChange} />
  ),
}));
jest.mock('@/components/camera/LabelEnergyUnitButton', () => ({
  LabelEnergyUnitButton: mockNull,
}));
jest.mock('@/components/camera/MealDraftButton', () => ({ MealDraftButton: mockNull }));
jest.mock('@/components/camera/MealPhotoDetailsModal', () => ({
  MealPhotoDetailsModal: mockNull,
}));
jest.mock('@/components/modals/useOpticalStreamOffer', () => ({
  useOpticalStreamOffer: ({ detected }: { detected: boolean }) => ({
    isReceiveVisible: false,
    notice: detected ? <div data-testid="transfer-offer" /> : null,
    receiver: null,
  }),
}));
jest.mock('@/components/modals/SmartCameraShell', () => ({
  SmartCameraShell: (props: {
    cameraSlot: ReactNode;
    noticeSlot: ReactNode;
    modeButton?: ReactNode;
    children: ReactNode;
    galleryWithoutCamera?: boolean;
    onShutterPress?: () => void;
    onGalleryPress: () => void;
  }) => (
    <div data-gallery-without-camera={String(props.galleryWithoutCamera)}>
      {props.cameraSlot}
      {props.noticeSlot}
      {props.modeButton}
      {props.onShutterPress ? (
        <button data-testid="shutter" onClick={props.onShutterPress} />
      ) : null}
      <button data-testid="gallery" onClick={props.onGalleryPress} />
      {props.children}
    </div>
  ),
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: (props: {
    barcode: string | null;
    notFoundActions?: { onReadLabel?: () => void; onCreateFood: () => void };
  }) => (
    <div data-testid="food-details">
      <span data-testid="details-barcode">{props.barcode}</span>
      <button data-testid="not-found-label" onClick={props.notFoundActions?.onReadLabel} />
      <button data-testid="not-found-create" onClick={props.notFoundActions?.onCreateFood} />
    </div>
  ),
}));
jest.mock('@/components/modals/CreateCustomFoodModal', () => ({
  __esModule: true,
  default: ({ initialBarcode }: { initialBarcode?: string }) => (
    <div data-testid="create-food">{initialBarcode}</div>
  ),
}));
jest.mock('@/components/modals/AddFoodModal', () => ({ AddFoodModal: mockNull }));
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

function openCamera(mode: CameraSelection = 'auto', isAllInOne = true) {
  return render(
    <SmartCameraModal {...shared} mode={mode} isAllInOne={isAllInOne} permissionGranted={true} />
  );
}

const press = async (testId: string) => {
  await act(async () => {
    fireEvent.click(screen.getByTestId(testId));
  });
};

const liveScan = (data: string, type = 'ean13') => {
  act(() => mockLiveScan?.({ data, type }));
};

describe('all-in-one camera', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDetectImageCodes.mockResolvedValue({ productBarcode: null, qrTexts: [] });
    mockRecognizeText.mockResolvedValue({ text: '' });
    mockReadLabel.mockResolvedValue(undefined);
    mockTakeMealPhoto.mockResolvedValue(undefined);
    mockCapture = jest.fn(async () => undefined);
    mockLiveScan = undefined;
    mockAddingToDraft = false;
    mockPhotos = [];
  });

  it('opens the product for a barcode in the photo without reading its text', async () => {
    mockDetectImageCodes.mockResolvedValue({ productBarcode: BARCODE, qrTexts: [] });
    openCamera();

    await press('gallery');

    expect(screen.getByTestId('details-barcode').textContent).toBe(BARCODE);
    expect(mockRecognizeText).not.toHaveBeenCalled();
    expect(mockReadLabel).not.toHaveBeenCalled();
    expect(mockTakeMealPhoto).not.toHaveBeenCalled();
  });

  it('reads the label of a product that was not found from the same photo', async () => {
    mockDetectImageCodes.mockResolvedValue({ productBarcode: BARCODE, qrTexts: [] });
    openCamera();
    await press('gallery');

    await press('not-found-label');

    expect(mockReadLabel).toHaveBeenCalledWith(PHOTO, expect.anything());
  });

  it('creates a food with the barcode that was not found', async () => {
    openCamera();
    liveScan(BARCODE);

    await press('not-found-create');

    expect(screen.getByTestId('create-food').textContent).toBe(BARCODE);
  });

  it('ignores a QR code that is not from Musclog', () => {
    openCamera();

    liveScan('https://example.com', 'qr');

    expect(screen.queryByTestId('food-details')).toBeNull();
  });

  it('sends a clear label to the label reader with the text already read', async () => {
    mockRecognizeText.mockResolvedValue({ text: LABEL_TEXT });
    openCamera();

    await press('gallery');

    expect(mockReadLabel).toHaveBeenCalledWith(
      PHOTO,
      expect.objectContaining({ text: LABEL_TEXT })
    );
    expect(mockTakeMealPhoto).not.toHaveBeenCalled();
  });

  it('reads a photo with no text as a meal and lets the person change that', async () => {
    openCamera();
    await press('gallery');
    expect(mockTakeMealPhoto).toHaveBeenCalledWith(PHOTO, expect.anything());

    await press('read-as-meal-change');
    expect(screen.getByTestId('choice-reason').textContent).toBe('change');

    await press('choose-label');

    expect(mockReadLabel).toHaveBeenCalledWith(PHOTO, expect.anything());
    expect(screen.queryByTestId('read-as-meal-change')).toBeNull();
  });

  it('asks when unsure and reads nothing until the person chooses', async () => {
    mockRecognizeText.mockResolvedValue({ text: 'Protein 20 g Fat 4 g' });
    openCamera();

    await press('gallery');

    expect(screen.getByTestId('choice-reason').textContent).toBe('unsure');
    expect(mockReadLabel).not.toHaveBeenCalled();
    expect(mockTakeMealPhoto).not.toHaveBeenCalled();
    expect(screen.queryByTestId('camera-view')).toBeNull();

    await press('choose-meal');

    expect(mockTakeMealPhoto).toHaveBeenCalledWith(PHOTO, expect.anything());
  });

  it('asks again with the reason when the meal cannot be read', async () => {
    mockTakeMealPhoto.mockImplementation(async (_uri, { onFailure }) => onFailure('no reply'));
    openCamera();

    await press('gallery');

    expect(screen.getByTestId('choice-reason').textContent).toBe('failed');
  });

  it('adds a photo to an open meal without sorting it or scanning live', async () => {
    mockAddingToDraft = true;
    mockPhotos = ['file:///first.jpg'];
    openCamera();

    await press('gallery');

    expect(mockTakeMealPhoto).toHaveBeenCalledWith(PHOTO);
    expect(mockDetectImageCodes).not.toHaveBeenCalled();

    liveScan(BARCODE);

    expect(screen.queryByTestId('food-details')).toBeNull();
  });

  const showTransferCode = () => {
    liveScan(transferFrame(0), 'qr');
    liveScan(transferFrame(1), 'qr');
  };

  it.each<[string, CameraSelection, boolean]>([
    ['Auto just opened', 'auto', true],
    ['the classic camera just opened', 'barcode-scan', false],
  ])('offers a data transfer with %s', (_, mode, isAllInOne) => {
    openCamera(mode, isAllInOne);

    showTransferCode();

    expect(screen.getByTestId('transfer-offer')).toBeTruthy();
    expect(screen.queryByTestId('food-details')).toBeNull();
  });

  it('offers a data transfer while a meal draft is open', () => {
    mockAddingToDraft = true;
    mockPhotos = ['file:///first.jpg'];
    openCamera();

    showTransferCode();

    expect(screen.getByTestId('transfer-offer')).toBeTruthy();
  });

  it('offers a data transfer while a capture runs', async () => {
    mockCapture = jest.fn(() => new Promise<void>(() => undefined));
    openCamera();
    await press('shutter');

    showTransferCode();

    expect(screen.getByTestId('transfer-offer')).toBeTruthy();
  });

  it('ignores live barcodes and a second press while a capture runs', async () => {
    let finish: () => void = () => undefined;
    mockCapture = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    openCamera();

    await press('shutter');
    await press('shutter');
    liveScan(BARCODE);

    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('food-details')).toBeNull();

    await act(async () => finish());
    liveScan(BARCODE);

    expect(screen.getByTestId('details-barcode').textContent).toBe(BARCODE);
  });

  it('switches mode from the mode button', async () => {
    openCamera();

    await press('camera-mode-button');
    await press('pick-meal-mode');

    expect(screen.getByTestId('camera-mode-button').textContent).toBe('ai-meal-photo');
  });

  it('leaves the three-mode camera as it was when the setting is off', async () => {
    openCamera('barcode-scan', false);

    expect(screen.queryByTestId('camera-mode-button')).toBeNull();
    expect(screen.queryByTestId('shutter')).toBeNull();
    expect(document.querySelector('[data-gallery-without-camera="false"]')).not.toBeNull();

    liveScan(BARCODE);
    await press('not-found-label');

    expect(mockReadLabel).not.toHaveBeenCalled();
    expect(screen.getByTestId('shutter')).toBeTruthy();
  });
});
