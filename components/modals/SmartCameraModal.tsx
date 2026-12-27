import { useRouter } from 'expo-router';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { BottomRightControl } from '@/components/camera/BottomRightControl';
import { CameraErrorNotice } from '@/components/camera/CameraErrorNotice';
import { CameraModeButton, CameraModeMenu } from '@/components/camera/CameraModeButton';
import {
  cameraModeTraits,
  getSafeCameraMode,
  processingModeFor,
  readsMealPhotos,
} from '@/components/camera/cameraModeTraits';
import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { PhotoRoutingSheet } from '@/components/camera/PhotoRoutingSheet';
import { ReadAsMealNotice } from '@/components/camera/ReadAsMealNotice';
import { useCameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { usePhotoRouting } from '@/components/camera/usePhotoRouting';
import { CameraView, type CameraViewRef, type PermissionResponse } from '@/components/CameraView';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { DraftOffer, DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { SmartCameraPlaceholder } from '@/components/SmartCameraActions';
import { SMALL_SCREEN_HEIGHT } from '@/components/SmartCameraFrame';
import { SmartCameraModePicker } from '@/components/SmartCameraModePicker';
import { aiSettingsHref } from '@/constants/aiSettingsRoute';
import type { CameraSelection } from '@/constants/camera';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type MealType } from '@/database/models';
import { useBarcodeLookup } from '@/hooks/useBarcodeLookup';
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
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';
import { singleFoodOf } from '@/utils/trackedMealTotals';

import { AILabelContextModal } from './AILabelContextModal';
import { AINutritionTrackingContextModal } from './AINutritionTrackingContextModal';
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
  const isFoodDetailsModalVisible = barcode.detectedBarcode !== null || aiLabelProduct !== null;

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

  const runCapture = (capture: () => Promise<void>, context: string) => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    if (captureClaimRef.current || barcode.isClaimed() || ai.isBusy()) {
      return;
    }

    captureClaimRef.current = true;
    inBackground(
      capture().finally(() => {
        captureClaimRef.current = false;
      }),
      context
    );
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
  const photoContext =
    traits.notes === 'label'
      ? {
          title: t('food.aiLabelContext.title'),
          isSet: Boolean(label.note),
          accessory: <LabelEnergyUnitButton {...label.energy} />,
          renderSheet: () => (
            <AILabelContextModal
              visible={true}
              onClose={closeOverlay}
              onApply={label.setNote}
              initialNote={label.note}
              labelEnergy={label.energy}
            />
          ),
        }
      : {
          title: t('food.aiNutritionContext.title'),
          isSet: Boolean(meal.note),
          accessory: null,
          renderSheet: () => (
            <AINutritionTrackingContextModal
              visible={true}
              onClose={closeOverlay}
              onApply={meal.applyNote}
              value={meal.typedNote}
              onChange={meal.setTypedNote}
            />
          ),
        };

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

  const renderModePicker = (disabled: boolean) => {
    if (isAllInOne) {
      return (
        <CameraModeButton
          selection={cameraMode}
          disabled={disabled}
          isSmallScreen={isSmallScreen}
          onPress={() => setActiveOverlay({ kind: 'modeMenu' })}
        />
      );
    }

    return cameraMode !== 'auto' && isAiEnabled ? (
      <SmartCameraModePicker
        cameraMode={cameraMode}
        disabled={disabled}
        isAIVisionEnabled={isAIVisionEnabled}
        isSmallScreen={isSmallScreen}
        onModeChange={handleModeChange}
      />
    ) : null;
  };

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

  const childModals = [
    opticalOffer.receiver ? (
      <Fragment key="opticalReceiver">{opticalOffer.receiver}</Fragment>
    ) : null,
    activeOverlay?.kind === 'modeMenu' ? (
      <CameraModeMenu
        key="modeMenu"
        visible={true}
        selection={cameraMode}
        canReadLabel={isAiEnabled}
        canReadMeal={isAIVisionEnabled}
        onSelect={handleModeChange}
        onClose={() => setActiveOverlay((prev) => (prev?.kind === 'modeMenu' ? null : prev))}
      />
    ) : null,
    routing.choice ? (
      <PhotoRoutingSheet
        key="photoChoice"
        routing={routing}
        canReadLabel={isAiEnabled}
        canReadMeal={isAIVisionEnabled}
        onTypeBarcode={() => setActiveOverlay({ kind: 'barcodeTextSearch' })}
        onSearchFood={handleChoiceSearchFood}
        onCreateFood={handleChoiceCreateFood}
        onOpenAiSettings={handleChoiceOpenAiSettings}
      />
    ) : null,
    meal.isSheetVisible && !routing.choice ? (
      <MealPhotoDetailsModal
        key="mealPhotos"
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
    ) : null,
    activeOverlay?.kind === 'context' ? (
      <Fragment key="context">{photoContext.renderSheet()}</Fragment>
    ) : null,
    activeOverlay?.kind === 'barcodeTextSearch' ? (
      <BarcodeTextSearchSheet
        key="barcodeTextSearch"
        visible={true}
        value={barcodeTextSearchValue}
        onChangeText={setBarcodeTextSearchValue}
        onClose={closeOverlay}
        onSubmit={handleBarcodeTextSearchSubmit}
      />
    ) : null,
    isFoodDetailsModalVisible ? (
      <FoodMealTrackingDetailsModal
        key="foodDetails"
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
    ) : null,
    barcode.missingProduct ? (
      <FoodNotFoundModal
        key="missingProduct"
        {...barcode.missingProduct}
        onRetry={barcode.missingProduct.kind === 'lookupFailed' ? barcode.retryLookUp : undefined}
        visible={true}
        onClose={barcode.closeProduct}
        onReadLabel={isAiEnabled ? readLabelForMissingProduct : undefined}
        onSearchByName={handleSearchFoodPress}
        onCreateCustom={() => handleCreateCustomFood(undefined, barcode.missingProduct?.barcode)}
      />
    ) : null,
    activeOverlay?.kind === 'newCustomFood' ? (
      <CreateCustomFoodModal
        key="newCustomFood"
        visible={true}
        trackFoodAfterSave={true}
        initialName={activeOverlay.name}
        initialBarcode={activeOverlay.barcode}
        onClose={handleNewCustomFoodClose}
        isAiEnabled={isAiEnabled}
        initialMealType={mealTypeForLog}
      />
    ) : null,
    activeOverlay?.kind === 'foodSearch' ? (
      <FoodSearchModal
        key="foodSearch"
        visible={true}
        onClose={closeOverlay}
        mealType={mealTypeForLog}
        initialTab={activeOverlay.initialTab}
        onBarcodeScanPress={handleScanBarcodePress}
        onCreatePress={handleCreateCustomFood}
        isAiEnabled={isAiEnabled}
      />
    ) : null,
    meal.review && !routing.choice ? (
      <LogMealModal
        key="mealReview"
        onClose={meal.dismissReview}
        mealName={meal.review.mealName}
        ingredients={meal.review.ingredients}
        onSubmit={handleLogMeal}
        reviewEdit={{ edit: meal.review.edit, onEdit: meal.editReview }}
        notice={getReviewNotice()}
        initialDate={logDate}
        initialMealType={mealTypeForLog}
      />
    ) : null,
  ];

  const isCameraActive =
    visible &&
    !nested.closing &&
    !barcode.isSearchingBarcode &&
    !ai.processing &&
    !routing.isChecking &&
    !childModals.some(Boolean);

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
        <NestedModalScope closer={nested}>{childModals}</NestedModalScope>
      </SmartCameraShell>
      {showConfetti ? <ConfettiOverlay pose="eating" /> : null}
    </>
  );
}
