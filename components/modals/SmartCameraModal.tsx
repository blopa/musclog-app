import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { BottomRightControl } from '@/components/camera/BottomRightControl';
import { CameraErrorNotice } from '@/components/camera/CameraErrorNotice';
import { CameraModeMenu } from '@/components/camera/CameraModeButton';
import { CameraModeControl } from '@/components/camera/CameraModeControl';
import {
  cameraModeTraits,
  getSafeCameraMode,
  processingModeFor,
  readsMealPhotos,
} from '@/components/camera/cameraModeTraits';
import {
  cameraPhotoContextMeta,
  CameraPhotoContextSheet,
} from '@/components/camera/CameraPhotoContext';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { PhotoChoiceSheet } from '@/components/camera/PhotoChoiceSheet';
import { ReadAsMealNotice } from '@/components/camera/ReadAsMealNotice';
import { useCameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { type PhotoChoice, usePhotoRouting } from '@/components/camera/usePhotoRouting';
import { CameraView, type CameraViewRef, type PermissionResponse } from '@/components/CameraView';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { DraftOffer, DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { SmartCameraPlaceholder } from '@/components/SmartCameraActions';
import { SMALL_SCREEN_HEIGHT } from '@/components/SmartCameraFrame';
import { aiSettingsHref } from '@/constants/aiSettingsRoute';
import type { CameraSelection } from '@/constants/camera';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type MealType } from '@/database/models';
import { type MissingProduct, useBarcodeLookup } from '@/hooks/useBarcodeLookup';
import {
  AI_PHOTO_QUALITY,
  BARCODE_PHOTO_QUALITY,
  useCameraCaptureFlow,
} from '@/hooks/useCameraCaptureFlow';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import type { TrackedMeal } from '@/services/trackedMealLogging';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';
import { singleFoodOf } from '@/utils/trackedMealTotals';

import { BarcodeTextSearchSheet } from './BarcodeTextSearchSheet';
import CreateCustomFoodModal from './CreateCustomFoodModal';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FoodNotFoundModal } from './FoodNotFoundModal';
import { FoodSearchModal } from './FoodSearchModal';
import { LogMealModal } from './LogMealModal';
import { SmartCameraShell } from './SmartCameraShell';
import { useOpticalStreamOffer } from './useOpticalStreamOffer';

type CameraOverlay =
  | { kind: 'context' }
  | { kind: 'modeMenu' }
  | { kind: 'barcodeTextSearch' }
  | { kind: 'newCustomFood'; name?: string; barcode?: string }
  | { kind: 'foodSearch'; initialTab: 'all' | 'myFoods' | 'openfood' | 'usda' | 'meals' }
  | { kind: 'aiLabelDetails'; product: AiLabelProduct };

type CameraModalProps = {
  visible: boolean;
  onClose: () => void;
  mode?: CameraSelection;
  isAllInOne?: boolean;
  hideCameraModePicker?: boolean;
  isAiEnabled?: boolean;
  isAIVisionEnabled?: boolean;
  useOcrBeforeAi?: boolean;
  showBarcodeTextSearch?: boolean;
  logDate?: Date;
  mealTypeForLog?: MealType;
  permissionGranted: boolean | null;
  permissionStatus?: PermissionResponse['status'];
  onRequestPermission: () => void;
};

export default function SmartCameraModal({
  visible,
  onClose,
  mode = 'barcode-scan',
  isAllInOne = false,
  hideCameraModePicker = false,
  isAiEnabled = true,
  isAIVisionEnabled = true,
  useOcrBeforeAi = false,
  showBarcodeTextSearch = false,
  logDate,
  mealTypeForLog,
  permissionGranted,
  permissionStatus,
  onRequestPermission,
}: CameraModalProps) {
  const { t } = useTranslation();
  const { height: screenHeight } = useWindowDimensions();
  const isSmallScreen = screenHeight < SMALL_SCREEN_HEIGHT;
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const router = useRouter();
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [cameraMode, setCameraMode] = useKeyedState<CameraSelection>(
    () => getSafeCameraMode(mode, isAiEnabled, isAIVisionEnabled),
    [mode, isAiEnabled, isAIVisionEnabled]
  );
  const [pendingBarcode, setPendingBarcode] = useSubModalState<string | undefined>(
    visible,
    undefined
  );
  const forgetPendingBarcode = useCallback(() => setPendingBarcode(undefined), [setPendingBarcode]);
  const ai = useCameraAiProcessing(visible);
  const meal = useMealCameraSession({
    visible,
    isMealPhotoMode: readsMealPhotos(cameraMode, isAIVisionEnabled),
    ai,
  });
  const [activeOverlay, setActiveOverlay] = useSubModalState<CameraOverlay | null>(visible, null);
  const showLabelProduct = useCallback(
    (product: AiLabelProduct) => setActiveOverlay({ kind: 'aiLabelDetails', product }),
    [setActiveOverlay]
  );
  const label = useLabelScanSession({
    visible,
    ai,
    prefersText: useOcrBeforeAi || !isAIVisionEnabled,
    onProduct: showLabelProduct,
  });
  const [barcodeTextSearchValue, setBarcodeTextSearchValue] = useState('');

  const traits = cameraModeTraits({
    mode: cameraMode,
    isAiEnabled,
    isAIVisionEnabled,
    showBarcodeTextSearch,
    collectsPhotos: meal.collectsPhotos,
    draftPhotoCount: meal.draft.photos.length,
    addingToDraft: meal.controls.addingToDraft,
  });
  const readsBarcodePhoto = traits.still === 'barcode';
  const cameraRef = useRef<CameraViewRef>(null);
  const captureClaimRef = useRef(false);

  const barcode = useBarcodeLookup({
    visible,
    ignoresForeignQr: traits.codesAreIncidental,
    onLookUp: forgetPendingBarcode,
  });
  const nested = useCloseAfterNestedModals(onClose);

  const routing = usePhotoRouting({
    visible,
    canReadLabel: isAiEnabled,
    canReadMeal: isAIVisionEnabled,
    meal,
    onBarcode: barcode.lookUpBarcode,
    onOptical: barcode.offerOpticalReceiver,
    onLabel: label.takePhoto,
    onReadingMeal: forgetPendingBarcode,
  });

  const scannedLabel = activeOverlay?.kind === 'aiLabelDetails' ? activeOverlay.product : null;
  const aiLabelProduct = useMemo(
    () =>
      scannedLabel && pendingBarcode ? { ...scannedLabel, code: pendingBarcode } : scannedLabel,
    [scannedLabel, pendingBarcode]
  );

  const { closeAfterNested: handleClose } = nested;

  const handleShellClose = () => {
    if (meal.controls.closeReturnsToSheet && !ai.processing) {
      meal.openSheet();

      return;
    }

    handleClose();
  };

  const opticalOffer = useOpticalStreamOffer({
    detected: barcode.isOpticalStreamDetected,
    hostVisible: visible,
    onDismiss: barcode.dismissOpticalStreamHint,
    onFinished: handleClose,
  });

  useEffect(() => {
    if (!visible) {
      captureClaimRef.current = false;
    }
  }, [visible]);

  const { takePhoto: takeMealPhoto, clearError } = meal;
  const { takePhoto: readLabelPhoto } = label;

  const processStill = {
    barcode: barcode.processBarcodeImage,
    route: routing.route,
    meal: takeMealPhoto,
    label: readLabelPhoto,
  }[traits.still];

  const { takePicture, pickFromGallery } = useCameraCaptureFlow({
    cameraRef,
    quality: readsBarcodePhoto ? BARCODE_PHOTO_QUALITY : AI_PHOTO_QUALITY,
    process: processStill,
    gallerySelectionLimit: traits.still === 'route' ? 1 : meal.controls.gallerySelectionLimit,
  });

  const { isDraftFull, openSheet } = meal;

  const runCapture = async (capture: () => Promise<void>, context: string) => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    if (captureClaimRef.current || barcode.isClaimed() || ai.isBusy()) {
      return;
    }

    captureClaimRef.current = true;
    try {
      await capture();
    } catch (error) {
      handleError(error, context, { showSnackbar: false });
    } finally {
      captureClaimRef.current = false;
    }
  };

  const handleShutterPress = () => runCapture(takePicture, 'SmartCameraModal.takePicture');

  const handleGalleryPress = () => runCapture(pickFromGallery, 'SmartCameraModal.pickFromGallery');

  const handleLiveBarcodeScanned = (event: { data: string; type?: string }) => {
    if (captureClaimRef.current || traits.pausesProductCodes) {
      barcode.watchForOpticalStream(event.data);
    } else {
      barcode.handleLiveBarcodeScanned(event);
    }
  };

  const shutterPress = readsBarcodePhoto ? undefined : handleShutterPress;

  const handleFlashToggle = useCallback(() => {
    setFlashEnabled((prev) => !prev);
  }, []);

  const handleModeChange = (newMode: CameraSelection, barcodeForLabel?: string) => {
    clearError();
    routing.reset();
    setCameraMode(newMode);
    setPendingBarcode(barcodeForLabel);
  };

  const { closeProduct } = barcode;
  const handleFoodDetailsClose = useCallback(() => {
    closeProduct();
    if (aiLabelProduct) {
      forgetPendingBarcode();
    }

    setActiveOverlay((prev) => (prev?.kind === 'aiLabelDetails' ? null : prev));
  }, [closeProduct, aiLabelProduct, forgetPendingBarcode, setActiveOverlay]);

  const handleCreateCustomFood = (name?: string, productBarcode?: string) => {
    // iOS silently drops a modal presented while a sibling modal is still active.
    barcode.closeProduct();
    setActiveOverlay({ kind: 'newCustomFood', name, barcode: productBarcode });
  };

  const handleNewCustomFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, [setActiveOverlay]);

  const handleLogMeal = async (data: TrackedMeal) => {
    await meal.logReview(data);
    showSnackbar(
      'success',
      singleFoodOf(data.ingredients)
        ? t('food.estimateReview.logged')
        : t('food.aiCamera.mealLoggedSuccess'),
      {
        action: t('snackbar.view'),
        onAction: () =>
          router.navigate({
            pathname: NAV_DESTINATIONS.food.route,
            params: { date: formatLocalCalendarDayIso(data.date) },
          }),
      }
    );
    triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG);
    handleClose();
  };

  const handleScanBarcodePress = () => handleModeChange('barcode-scan');

  const handleSearchFoodPress = useCallback(() => {
    setActiveOverlay({ kind: 'foodSearch', initialTab: 'all' });
  }, [setActiveOverlay]);

  const handleBarcodeTextSearchSubmit = () => {
    const value = barcodeTextSearchValue.trim();
    setActiveOverlay(null);
    setBarcodeTextSearchValue('');
    barcode.handleBarcodeTextSearchSubmit(value);
  };

  const readLabelForMissingProduct = () => {
    const { barcode: missing, photoUri } = barcode.missingProduct ?? {};
    if (traits.codesAreIncidental && photoUri) {
      setPendingBarcode(missing);
      void routing.readLabelFrom(photoUri);
    } else {
      handleModeChange('ai-label-scan', missing);
    }
  };

  const handleAddMealPhoto = () => {
    routing.reset();
    meal.hideSheet();
  };

  const handleChoiceSearchFood = () => {
    forgetPendingBarcode();
    handleSearchFoodPress();
  };

  const handleChoiceCreateFood = () => {
    handleCreateCustomFood(undefined, pendingBarcode);
    forgetPendingBarcode();
  };

  const handleChoiceOpenAiSettings = () => {
    handleClose();
    router.navigate(aiSettingsHref());
  };

  const closeOverlay = () => setActiveOverlay(null);
  const photoContext = cameraPhotoContextMeta({ notes: traits.notes, label, meal }, t);

  const bottomRightControl = (
    <BottomRightControl
      slot={traits.bottomSlot}
      onTextSearchPress={() => setActiveOverlay({ kind: 'barcodeTextSearch' })}
      draftPhotos={meal.draft.photos}
      onDraftPress={meal.openSheet}
      photoContext={{ ...photoContext, onPress: () => setActiveOverlay({ kind: 'context' }) }}
      isContextButtonHidden={hideCameraModePicker}
    />
  );

  const barcodeNotice = traits.watchesCodes ? opticalOffer.notice : null;
  const isBusy = barcode.isSearchingBarcode || ai.processing || routing.isChecking;

  const renderModePicker = (disabled: boolean) => (
    <CameraModeControl
      isAllInOne={isAllInOne}
      cameraMode={cameraMode}
      disabled={disabled}
      isSmallScreen={isSmallScreen}
      isAiEnabled={isAiEnabled}
      isAIVisionEnabled={isAIVisionEnabled}
      onModeChange={handleModeChange}
      onOpenMenu={() => setActiveOverlay({ kind: 'modeMenu' })}
    />
  );

  const getCancelLoading = () => {
    if (routing.isChecking) {
      return routing.cancel;
    }

    return ai.processing ? ai.cancel : undefined;
  };

  const mealGuessNotice = routing.showsMealGuess ? (
    <ReadAsMealNotice onChange={routing.openChange} />
  ) : null;

  const sheetNotice = meal.photoDraftRestored ? (
    <DraftRestoredNotice onStartOver={meal.discardDraft} />
  ) : (
    mealGuessNotice
  );

  const getReviewNotice = () => {
    if (meal.reviewRestored) {
      return <DraftRestoredNotice onStartOver={meal.startOverReview} />;
    }

    return meal.collectsPhotos ? null : mealGuessNotice;
  };

  type ActiveModal =
    | { kind: 'opticalReceiver' }
    | { kind: 'photoChoice'; choice: PhotoChoice }
    | Exclude<CameraOverlay, { kind: 'aiLabelDetails' }>
    | { kind: 'foodDetails' }
    | { kind: 'missingProduct'; product: MissingProduct }
    | { kind: 'mealPhotos' }
    | { kind: 'mealReview'; review: NonNullable<typeof meal.review> };

  const activeModal: ActiveModal | null = (() => {
    if (opticalOffer.isReceiveVisible) {
      return { kind: 'opticalReceiver' };
    }

    if (routing.choice) {
      return { kind: 'photoChoice', choice: routing.choice };
    }

    if (activeOverlay) {
      return activeOverlay.kind === 'aiLabelDetails' ? { kind: 'foodDetails' } : activeOverlay;
    }

    if (barcode.detectedBarcode !== null) {
      return { kind: 'foodDetails' };
    }

    if (barcode.missingProduct) {
      return { kind: 'missingProduct', product: barcode.missingProduct };
    }

    if (meal.isSheetVisible) {
      return { kind: 'mealPhotos' };
    }

    if (meal.review) {
      return { kind: 'mealReview', review: meal.review };
    }

    return null;
  })();

  const leaveChoiceFor = (next: () => void) => () => {
    routing.leave();
    next();
  };

  const renderActiveModal = (modal: ActiveModal) => {
    switch (modal.kind) {
      case 'opticalReceiver':
        return opticalOffer.receiver;
      case 'modeMenu':
        return (
          <CameraModeMenu
            visible={true}
            selection={cameraMode}
            canReadLabel={isAiEnabled}
            canReadMeal={isAIVisionEnabled}
            onSelect={handleModeChange}
            onClose={() => setActiveOverlay((prev) => (prev?.kind === 'modeMenu' ? null : prev))}
          />
        );
      case 'photoChoice':
        return (
          <PhotoChoiceSheet
            visible={true}
            reason={modal.choice.reason}
            canReadLabel={isAiEnabled}
            canReadMeal={isAIVisionEnabled}
            onReadLabel={routing.chooseLabel}
            onReadMeal={routing.chooseMeal}
            onTypeBarcode={leaveChoiceFor(() => setActiveOverlay({ kind: 'barcodeTextSearch' }))}
            onSearchFood={leaveChoiceFor(handleChoiceSearchFood)}
            onCreateFood={leaveChoiceFor(handleChoiceCreateFood)}
            onRetake={routing.leave}
            onOpenAiSettings={leaveChoiceFor(handleChoiceOpenAiSettings)}
            onClose={routing.closeChoice}
          />
        );
      case 'mealPhotos':
        return (
          <MealPhotoDetailsModal
            visible={true}
            draft={meal.draft}
            dispatch={meal.dispatch}
            photoLimit={meal.photoLimit}
            onAddPhoto={handleAddMealPhoto}
            onEstimate={meal.estimateDraft}
            onDiscard={meal.discardDraft}
            errorMessage={meal.error}
            notice={sheetNotice}
          />
        );
      case 'context':
        return (
          <CameraPhotoContextSheet
            notes={traits.notes}
            label={label}
            meal={meal}
            onClose={closeOverlay}
          />
        );
      case 'barcodeTextSearch':
        return (
          <BarcodeTextSearchSheet
            visible={true}
            value={barcodeTextSearchValue}
            onChangeText={setBarcodeTextSearchValue}
            onClose={closeOverlay}
            onSubmit={handleBarcodeTextSearchSubmit}
          />
        );
      case 'foodDetails':
        return (
          <FoodMealTrackingDetailsModal
            visible={true}
            onClose={handleFoodDetailsClose}
            lookup={
              aiLabelProduct
                ? { kind: 'product', product: aiLabelProduct }
                : {
                    kind: 'barcode',
                    barcode: barcode.detectedBarcode,
                    onNotFound: barcode.reportNotFound,
                  }
            }
            onBarcodeLookupComplete={barcode.handleBarcodeLookupComplete}
            onFoodTracked={handleClose}
            isAiEnabled={isAiEnabled}
            canEdit={!!aiLabelProduct}
            aiOutputKind={aiLabelProduct ? 'import' : undefined}
            initialDate={logDate}
            initialMealType={mealTypeForLog}
          />
        );
      case 'missingProduct':
        return (
          <FoodNotFoundModal
            {...modal.product}
            onRetry={modal.product.kind === 'lookupFailed' ? barcode.retryLookUp : undefined}
            visible={true}
            onClose={barcode.closeProduct}
            onReadLabel={isAiEnabled ? readLabelForMissingProduct : undefined}
            onSearchByName={handleSearchFoodPress}
            onCreateCustom={() => handleCreateCustomFood(undefined, modal.product.barcode)}
          />
        );
      case 'newCustomFood':
        return (
          <CreateCustomFoodModal
            visible={true}
            trackFoodAfterSave={true}
            initialName={modal.name}
            initialBarcode={modal.barcode}
            onClose={handleNewCustomFoodClose}
            isAiEnabled={isAiEnabled}
            initialMealType={mealTypeForLog}
          />
        );
      case 'foodSearch':
        return (
          <FoodSearchModal
            visible={true}
            onClose={closeOverlay}
            mealType={mealTypeForLog}
            initialTab={modal.initialTab}
            onBarcodeScanPress={handleScanBarcodePress}
            onCreatePress={handleCreateCustomFood}
            isAiEnabled={isAiEnabled}
          />
        );
      case 'mealReview':
        return (
          <LogMealModal
            onClose={meal.dismissReview}
            mealName={modal.review.mealName}
            ingredients={modal.review.ingredients}
            onSubmit={handleLogMeal}
            reviewEdit={{ edit: modal.review.edit, onEdit: meal.editReview }}
            notice={getReviewNotice()}
            initialDate={logDate}
            initialMealType={mealTypeForLog}
          />
        );
    }
  };

  const isCameraActive =
    visible &&
    !nested.closing &&
    !barcode.isSearchingBarcode &&
    !ai.processing &&
    !routing.isChecking &&
    activeModal === null;

  const isScanningForBarcode =
    traits.watchesCodes &&
    !traits.pausesProductCodes &&
    isCameraActive &&
    permissionGranted === true;

  useKeepScreenAwake(
    'smart-camera',
    visible &&
      (ai.processing || routing.isChecking || barcode.isSearchingBarcode || isScanningForBarcode)
  );

  if (!visible) {
    return null;
  }

  const cameraError =
    traits.showsMealError && meal.error ? <CameraErrorNotice message={meal.error} /> : null;

  return (
    <>
      <SmartCameraShell
        visible={visible}
        onClose={handleShellClose}
        topCenterSlot={meal.draftOffer ? <DraftOffer draft={meal.draftOffer} compact /> : null}
        processingStatus={ai.progress}
        permissionGranted={permissionGranted}
        permissionStatus={permissionStatus}
        onRequestPermission={onRequestPermission}
        cameraSlot={
          isCameraActive ? (
            <CameraView
              key={`camera-${barcode.cameraResumeKey}`}
              ref={cameraRef}
              style={{ flex: 1 }}
              facing="back"
              enableTorch={flashEnabled}
              active={true}
              onBarcodeScanned={traits.watchesCodes ? handleLiveBarcodeScanned : undefined}
              preferProductCodes={traits.codesAreIncidental}
              barcodeScannerSettings={{
                barcodeTypes: [
                  'qr',
                  'ean13',
                  'ean8',
                  'upc_a',
                  'upc_e',
                  'code128',
                  'code39',
                  'code93',
                ],
              }}
            />
          ) : (
            <SmartCameraPlaceholder />
          )
        }
        isLoading={isBusy}
        onCancelLoading={getCancelLoading()}
        processingMode={processingModeFor(cameraMode, {
          isChecking: routing.isChecking,
          isReadingLabel: routing.isReadingLabel,
          isProcessing: ai.processing,
        })}
        cameraMode={cameraMode}
        flashEnabled={flashEnabled}
        onFlashToggle={handleFlashToggle}
        onGalleryPress={handleGalleryPress}
        onShutterPress={shutterPress}
        bottomRightControl={bottomRightControl}
        noticeSlot={barcodeNotice ?? cameraError ?? mealGuessNotice}
        renderModePicker={
          !hideCameraModePicker && meal.controls.canChangeMode ? renderModePicker : undefined
        }
        galleryWithoutCamera={isAllInOne}
      >
        <NestedModalScope closer={nested}>
          {activeModal ? renderActiveModal(activeModal) : null}
        </NestedModalScope>
      </SmartCameraShell>
      {showConfetti ? <ConfettiOverlay pose="eating" /> : null}
    </>
  );
}
