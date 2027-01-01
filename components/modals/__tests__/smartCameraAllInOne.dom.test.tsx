import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import SmartCameraModal from '@/components/modals/SmartCameraModal';
import type { CameraSelection } from '@/constants/camera';
import type { ProductLookup } from '@/components/modals/FoodMealTrackingDetailsModal';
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
const mockDiscardDraft = jest.fn();
const mockStartOverReview = jest.fn();
let mockOnProduct: (product: { name: string; code?: string }) => void;
let mockName: string;
let mockMealMode: boolean | undefined;
let mockDetailed: boolean;
let mockReviews: boolean;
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
  useLiveLabelReader: () => ({
    reading: { values: {} },
    status: { kind: 'point' },
    hasMacro: false,
    capture: jest.fn(),
    reset: jest.fn(),
  }),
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
  useLabelScanSession: ({ onProduct }: { onProduct: typeof mockOnProduct }) => {
    mockOnProduct = onProduct;

    return { takePhoto: mockReadLabel, energy: { unit: '', onChange: jest.fn() }, note: '' };
  },
}));
jest.mock('@/components/camera/useMealCameraSession', () => {
  const { useState } = jest.requireActual('react');

  return {
    useMealCameraSession: ({ isMealPhotoMode }: { isMealPhotoMode: boolean }) => {
      mockMealMode = isMealPhotoMode;
      const [review, setReview] = useState(null);
      const [hidden, setHidden] = useState(false);

      const reopenReview = () => setHidden(false);

      return {
        takePhoto: async (...args: unknown[]) => {
          await mockTakeMealPhoto(...args);
          if (mockReviews) {
            setReview({ meal: { name: 'Salad' }, ingredients: [] });
          }
        },
        controls: { addingToDraft: mockAddingToDraft, canChangeMode: true },
        collectsPhotos: mockDetailed,
        draft: {
          photos: mockPhotos,
          name: mockName,
          description: '',
          origin: null,
          addedFat: null,
          tags: [],
        },
        discardDraft: mockDiscardDraft,
        dismissReview: () => setHidden(true),
        holdsOnlyThisPhoto: mockName === '' && (!mockDetailed || mockPhotos.length === 1),
        resumeKept: () => {
          if (review !== null) {
            reopenReview();

            return true;
          }

          return mockPhotos.length > 0;
        },
        abandon: () => {
          if (review !== null && !hidden) {
            mockStartOverReview();
            setReview(null);
          }

          if (mockName !== '' || mockPhotos.length > 0) {
            mockDiscardDraft();
          }
        },
        clearError: jest.fn(),
        openSheet: jest.fn(),
        hideSheet: jest.fn(),
        error: null,
        review: hidden ? null : review,
      };
    },
  };
});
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
  SmartCameraRoundButton: ({ accessibilityLabel }: { accessibilityLabel: string }) => (
    <button data-testid="note-button">{accessibilityLabel}</button>
  ),
  SmartCameraTextSearchButton: () => <button data-testid="text-search" />,
}));
jest.mock('@/components/SmartCameraFrame', () => ({ SMALL_SCREEN_HEIGHT: 700 }));
jest.mock('platework/src/skin/SkinBox', () => ({ SkinBox: mockNull }));
jest.mock('@/components/DraftRestoredNotice', () => ({
  DraftOffer: mockNull,
  DraftRestoredNotice: mockNull,
}));
jest.mock('@/components/SmartCameraModePicker', () => ({ SmartCameraModePicker: mockNull }));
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
    onRetake: () => void;
    onCreateFood: () => void;
    onClose: () => void;
  }) => (
    <div data-testid="choice-sheet">
      <button data-testid="choose-retake" onClick={props.onRetake} />
      <button data-testid="choose-create" onClick={props.onCreateFood} />
      <button data-testid="close-choice" onClick={props.onClose} />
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
    renderModePicker?: (disabled: boolean) => ReactNode;
    children: ReactNode;
    galleryWithoutCamera?: boolean;
    bottomRightControl?: ReactNode;
    onShutterPress?: () => void;
    onGalleryPress: () => void;
  }) => (
    <div data-gallery-without-camera={String(props.galleryWithoutCamera)}>
      {props.cameraSlot}
      {props.noticeSlot}
      {props.renderModePicker?.(false)}
      {props.bottomRightControl}
      {props.onShutterPress ? (
        <button data-testid="shutter" onClick={props.onShutterPress} />
      ) : null}
      <button data-testid="gallery" onClick={props.onGalleryPress} />
      {props.children}
    </div>
  ),
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: (props: { lookup?: ProductLookup; onClose: () => void }) => (
    <div data-testid="food-details">
      <span data-testid="details-barcode">{props.lookup?.barcode}</span>
      <span data-testid="label-code">
        {props.lookup?.kind === 'product' ? props.lookup.product?.code : undefined}
      </span>
      <button data-testid="close-details" onClick={props.onClose} />
      <button
        data-testid="report-not-found"
        onClick={() => props.lookup?.kind === 'barcode' && props.lookup.onNotFound('notFound')}
      />
      <button
        data-testid="report-lookup-failed"
        onClick={() => props.lookup?.kind === 'barcode' && props.lookup.onNotFound('lookupFailed')}
      />
    </div>
  ),
}));
jest.mock('@/components/modals/CreateCustomFoodModal', () => ({
  __esModule: true,
  default: ({ initialBarcode }: { initialBarcode?: string }) => (
    <div data-testid="create-food">{initialBarcode}</div>
  ),
}));
jest.mock('@/components/modals/AILabelContextModal', () => ({ AILabelContextModal: mockNull }));
jest.mock('@/components/modals/AINutritionTrackingContextModal', () => ({
  AINutritionTrackingContextModal: mockNull,
}));
jest.mock('@/components/modals/BarcodeTextSearchSheet', () => ({
  BarcodeTextSearchSheet: mockNull,
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({
  FoodNotFoundModal: (props: {
    barcode?: string;
    kind: 'noBarcodeInPhoto' | 'notFound' | 'lookupFailed';
    onRetry: () => void;
    onReadLabel: () => void;
    onCreateCustom: () => void;
    onClose: () => void;
  }) => (
    <div data-testid="not-found">
      <span data-testid="not-found-barcode">{props.barcode}</span>
      {props.kind === 'lookupFailed' ? (
        <button data-testid="not-found-retry" onClick={props.onRetry} />
      ) : null}
      <button
        data-testid="not-found-label"
        onClick={() => {
          props.onReadLabel();
          props.onClose();
        }}
      />
      <button data-testid="not-found-create" onClick={props.onCreateCustom} />
    </div>
  ),
}));
jest.mock('@/components/modals/FoodSearchModal', () => ({ FoodSearchModal: mockNull }));
jest.mock('@/components/modals/LogMealModal', () => ({
  LogMealModal: ({ notice, onClose }: { notice?: ReactNode; onClose: () => void }) => (
    <div data-testid="log-meal">
      {notice}
      <button data-testid="close-review" onClick={onClose} />
    </div>
  ),
}));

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

const missProduct = async (testId: 'not-found-label' | 'not-found-create') => {
  await press('report-not-found');
  await press(testId);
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
    mockName = '';
    mockDetailed = false;
    mockReviews = false;
  });

  it.each<[string, CameraSelection, boolean, boolean]>([
    ['Auto with photo AI', 'auto', true, true],
    ['Auto without photo AI', 'auto', false, false],
    ['the meal mode', 'ai-meal-photo', true, true],
    ['barcode scanning', 'barcode-scan', true, false],
  ])('tells the meal session whether %s reads meals', (_, mode, isAIVisionEnabled, expected) => {
    render(
      <SmartCameraModal
        {...shared}
        mode={mode}
        isAIVisionEnabled={isAIVisionEnabled}
        permissionGranted={true}
      />
    );

    expect(mockMealMode).toBe(expected);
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

    await missProduct('not-found-label');

    expect(mockReadLabel).toHaveBeenCalledWith(PHOTO, expect.anything());
  });

  it('creates a food with the barcode that was not found', async () => {
    openCamera();
    liveScan(BARCODE);

    await missProduct('not-found-create');

    expect(screen.getByTestId('create-food').textContent).toBe(BARCODE);
  });

  it('looks up the same barcode again after a failed lookup', async () => {
    openCamera();
    liveScan(BARCODE);
    await press('report-lookup-failed');

    expect(screen.getByTestId('not-found-barcode').textContent).toBe(BARCODE);

    await press('not-found-retry');

    expect(screen.queryByTestId('not-found')).toBeNull();
    expect(screen.getByTestId('details-barcode').textContent).toBe(BARCODE);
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
      expect.objectContaining({ ocr: { text: LABEL_TEXT } })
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

  const readMealIntoDraft = async (typedName = '') => {
    mockDetailed = true;
    mockTakeMealPhoto.mockImplementation(async () => {
      mockPhotos = [PHOTO];
      mockName = typedName;
    });
    openCamera();
    await press('gallery');
  };

  it('drops the guessed photo when it turns out not to be a meal', async () => {
    await readMealIntoDraft();

    await press('read-as-meal-change');
    await press('choose-retake');

    expect(mockDiscardDraft).toHaveBeenCalledTimes(1);
  });

  it('offers no change once meal details are typed, so none are thrown away', async () => {
    await readMealIntoDraft('Muesli');

    expect(screen.queryByTestId('read-as-meal-change')).toBeNull();
  });

  it('keeps the saved draft when a photo that never reached the meal is replaced', async () => {
    mockRecognizeText.mockResolvedValue({ text: 'Protein 20 g Fat 4 g' });
    openCamera();
    await press('gallery');

    await press('choose-retake');

    expect(mockDiscardDraft).not.toHaveBeenCalled();
  });

  const readProduct = (code?: string) => act(() => mockOnProduct({ name: 'Muesli', code }));

  it('gives the barcode that was not found to the product read from the label', async () => {
    mockDetectImageCodes.mockResolvedValue({ productBarcode: BARCODE, qrTexts: [] });
    openCamera();
    await press('gallery');

    await missProduct('not-found-label');
    readProduct('0000000000000');

    expect(screen.getByTestId('label-code').textContent).toBe(BARCODE);
  });

  it('keeps the barcode when the label is photographed after switching modes', async () => {
    openCamera('barcode-scan', false);
    liveScan(BARCODE);

    await missProduct('not-found-label');
    readProduct();

    expect(screen.getByTestId('label-code').textContent).toBe(BARCODE);
  });

  it('gives the barcode to one product only', async () => {
    openCamera('barcode-scan', false);
    liveScan(BARCODE);
    await missProduct('not-found-label');
    readProduct();

    await press('close-details');
    readProduct();

    expect(screen.getByTestId('label-code').textContent).toBe('');
  });

  it('forgets the barcode when another mode is picked', async () => {
    openCamera();
    liveScan(BARCODE);
    await missProduct('not-found-label');

    await press('camera-mode-button');
    await press('pick-meal-mode');
    readProduct();

    expect(screen.getByTestId('label-code').textContent).toBe('');
  });

  it('keeps the barcode for a food created after the label could not be read', async () => {
    mockDetectImageCodes.mockResolvedValue({ productBarcode: BARCODE, qrTexts: [] });
    mockReadLabel.mockImplementation(async (_uri, { onFailure }) => onFailure('no reply'));
    openCamera();
    await press('gallery');
    await missProduct('not-found-label');

    await press('choose-create');

    expect(screen.getByTestId('create-food').textContent).toBe(BARCODE);
  });

  describe('a label misread as a meal in the quick flow', () => {
    const readMealFromGallery = async () => {
      mockReviews = true;
      openCamera();
      await press('gallery');
      await act(async () => {
        fireEvent.click(within(screen.getByTestId('log-meal')).getByTestId('read-as-meal-change'));
      });
    };

    it('can be changed from the review, which is replaced by the label reading', async () => {
      await readMealFromGallery();
      expect(screen.getByTestId('choice-reason').textContent).toBe('change');

      await press('choose-label');

      expect(mockStartOverReview).toHaveBeenCalledTimes(1);
      expect(mockReadLabel).toHaveBeenCalledWith(PHOTO, expect.anything());
    });

    it('takes the review down while it asks and shows it again when closed', async () => {
      await readMealFromGallery();
      expect(screen.queryByTestId('log-meal')).toBeNull();

      await press('close-choice');

      expect(screen.getByTestId('log-meal')).toBeTruthy();
      expect(mockStartOverReview).not.toHaveBeenCalled();
    });

    it('brings the review back without a second estimate when it was a meal', async () => {
      await readMealFromGallery();

      await press('choose-meal');

      expect(screen.getByTestId('log-meal')).toBeTruthy();
      expect(mockTakeMealPhoto).toHaveBeenCalledTimes(1);
      expect(mockStartOverReview).not.toHaveBeenCalled();
    });

    it('opens the kept review, without a second estimate, when changed from the camera', async () => {
      mockReviews = true;
      openCamera();
      await press('gallery');
      await press('close-review');

      await press('read-as-meal-change');
      await press('choose-meal');

      expect(mockTakeMealPhoto).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('log-meal')).toBeTruthy();
    });

    it('keeps the review closed when the choice made from the camera is closed', async () => {
      mockReviews = true;
      openCamera();
      await press('gallery');
      await press('close-review');

      await press('read-as-meal-change');
      await press('close-choice');

      expect(screen.queryByTestId('log-meal')).toBeNull();
      expect(screen.getByTestId('read-as-meal-change')).toBeTruthy();
    });
  });

  it('offers a note next to the text search before a quick meal photo', () => {
    render(
      <SmartCameraModal
        {...shared}
        mode="auto"
        isAllInOne={true}
        permissionGranted={true}
        showBarcodeTextSearch={true}
      />
    );

    expect(screen.getByTestId('note-button')).toBeTruthy();
    expect(screen.getByTestId('text-search')).toBeTruthy();
  });

  it('shows no note button in Auto when meal photos are collected first', () => {
    mockDetailed = true;
    openCamera();

    expect(screen.queryByTestId('note-button')).toBeNull();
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
    await missProduct('not-found-label');

    expect(mockReadLabel).not.toHaveBeenCalled();
    expect(screen.getByTestId('shutter')).toBeTruthy();
  });
});
