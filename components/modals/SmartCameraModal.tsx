import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { BottomRightControl } from '@/components/camera/BottomRightControl';
import { CameraErrorNotice } from '@/components/camera/CameraErrorNotice';
import { CameraModeButton, CameraModeMenu } from '@/components/camera/CameraModeButton';
import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { PhotoRoutingSheet } from '@/components/camera/PhotoRoutingSheet';
import { ReadAsMealNotice } from '@/components/camera/ReadAsMealNotice';
import { useCameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { type ChangeOrigin, usePhotoRouting } from '@/components/camera/usePhotoRouting';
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
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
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
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { defaultMealType } from '@/utils/defaultMealType';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';
import { singleFoodOf } from '@/utils/trackedMealTotals';

import { AddFoodModal } from './AddFoodModal';
import { AILabelContextModal } from './AILabelContextModal';
import { AINutritionTrackingContextModal } from './AINutritionTrackingContextModal';
import { BarcodeTextSearchSheet } from './BarcodeTextSearchSheet';
import CreateCustomFoodModal from './CreateCustomFoodModal';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FoodNotFoundModal } from './FoodNotFoundModal';
import { FoodSearchModal } from './FoodSearchModal';
import { type LogMealData, LogMealModal } from './LogMealModal';
import { SmartCameraShell } from './SmartCameraShell';
import { useOpticalStreamOffer } from './useOpticalStreamOffer';

const getSafeCameraMode = (
  mode: CameraSelection,
  isAiEnabled: boolean,
  isAIVisionEnabled: boolean
): CameraSelection => {
  if (mode === 'auto') {
    return 'auto';
  }

  if (!isAiEnabled) {
    return 'barcode-scan';
  }

  if (!isAIVisionEnabled && mode === 'ai-meal-photo') {
    return 'ai-label-scan';
  }

  return mode;
};

type CameraOverlay =
  | { kind: 'context' }
  | { kind: 'modeMenu' }
  | { kind: 'barcodeTextSearch' }
  | { kind: 'addFood' }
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
  onOpenFoodSearch?: (mealType: MealType) => void;
  onBarcodeScanned?: (data: string) => void;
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
  onOpenFoodSearch,
  onBarcodeScanned,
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
  const isAuto = cameraMode === 'auto';
  const meal = useMealCameraSession({
    visible,
    isMealPhotoMode: cameraMode === 'ai-meal-photo' || (isAuto && isAIVisionEnabled),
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
  const [pickedMealType, setPickedMealType] = useState<MealType>();
  const cameraMealType = pickedMealType ?? mealTypeForLog;

  const isBarcodeScanning = cameraMode === 'barcode-scan';
  const cameraRef = useRef<CameraViewRef>(null);
  const captureClaimRef = useRef(false);
  const shouldShowBarcodeTextSearch =
    showBarcodeTextSearch && (isBarcodeScanning || (isAuto && !meal.draft.photos.length));

  const barcode = useBarcodeScanner({
    visible,
    onBarcodeScanned,
    onClose,
    ignoresForeignQr: isAuto,
    onLookUp: forgetPendingBarcode,
  });
  const nested = useCloseAfterNestedModals(onClose);
  const { isSearchingBarcodeRef } = barcode;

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

  const { closeAfterNested } = nested;
  const handleClose = useCallback(() => {
    isSearchingBarcodeRef.current = false;
    closeAfterNested();
  }, [isSearchingBarcodeRef, closeAfterNested]);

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

  const isAnyChildModalVisible = [
    meal.isSheetVisible,
    activeOverlay !== null,
    barcode.isFoodNotFoundModalVisible,
    barcode.detectedBarcode !== null,
    meal.review !== null,
    routing.choice !== null,
    opticalOffer.isReceiveVisible,
  ].some(Boolean);

  const isCameraActive =
    visible &&
    !nested.closing &&
    !barcode.isSearchingBarcode &&
    !ai.processing &&
    !routing.isChecking &&
    !isAnyChildModalVisible;

  useEffect(() => {
    if (visible) {
      return;
    }

    isSearchingBarcodeRef.current = false;
    captureClaimRef.current = false;
  }, [visible, isSearchingBarcodeRef]);

  const watchesLiveCodes = isBarcodeScanning || isAuto;
  const pausesProductCodes = isAuto && meal.controls.addingToDraft;
  const isScanningForBarcode =
    watchesLiveCodes && !pausesProductCodes && isCameraActive && permissionGranted === true;

  useKeepScreenAwake(
    'smart-camera',
    visible &&
      (ai.processing || routing.isChecking || barcode.isSearchingBarcode || isScanningForBarcode)
  );

  const { takePhoto: takeMealPhoto, clearError } = meal;
  const { takePhoto: readLabelPhoto } = label;

  const processAiPhoto = async (fileUri: string) => {
    if (isAuto) {
      if (meal.controls.addingToDraft) {
        await takeMealPhoto(fileUri);
      } else {
        await routing.route(fileUri);
      }
    } else if (cameraMode === 'ai-meal-photo') {
      await takeMealPhoto(fileUri);
    } else if (cameraMode === 'ai-label-scan') {
      await readLabelPhoto(fileUri);
    }
  };

  const { takePicture, pickFromGallery } = useCameraCaptureFlow({
    cameraRef,
    quality: isBarcodeScanning ? BARCODE_PHOTO_QUALITY : AI_PHOTO_QUALITY,
    process: isBarcodeScanning ? barcode.processBarcodeImage : processAiPhoto,
    gallerySelectionLimit:
      isAuto && !meal.controls.addingToDraft ? 1 : meal.controls.gallerySelectionLimit,
  });

  const { isDraftFull, openSheet } = meal;

  const runCapture = (capture: () => Promise<void>, context: string) => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    if (captureClaimRef.current || isSearchingBarcodeRef.current || ai.isBusy()) {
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
    if (captureClaimRef.current || pausesProductCodes) {
      barcode.watchForOpticalStream(event.data);
    } else {
      barcode.handleLiveBarcodeScanned(event);
    }
  };

  const shutterPress = isBarcodeScanning ? undefined : handleShutterPress;

  const handleFlashToggle = useCallback(() => {
    setFlashEnabled((prev) => !prev);
  }, []);

  const handleModeChange = (newMode: CameraSelection, barcodeForLabel?: string) => {
    clearError();
    routing.reset();
    setCameraMode(newMode);
    setPendingBarcode(barcodeForLabel);
  };

  const handleFoodDetailsClose = () => {
    barcode.handleFoodDetailsClose();
    if (aiLabelProduct) {
      forgetPendingBarcode();
    }

    setActiveOverlay((prev) => (prev?.kind === 'aiLabelDetails' ? null : prev));
  };

  const handleAddFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, [setActiveOverlay]);

  const handleCreateCustomFood = useCallback(
    (name?: string, productBarcode?: string) => {
      // Close any sibling sub-modal before presenting the new one.
      // On iOS, presenting a modal while a sibling is still active causes the
      // new presentation to be silently dropped (UIViewController hierarchy bug).
      barcode.handleFoodNotFoundClose();
      setActiveOverlay({ kind: 'newCustomFood', name, barcode: productBarcode });
    },
    [barcode, setActiveOverlay]
  );

  const handleNewCustomFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, [setActiveOverlay]);

  const handleTrackCustomMeal = useCallback(() => {
    setActiveOverlay({ kind: 'foodSearch', initialTab: 'meals' });
  }, [setActiveOverlay]);

  const handleAiCameraPress = () => handleModeChange('ai-meal-photo');

  const handleLogMeal = async (data: LogMealData) => {
    try {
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
      closeAfterNested();
    } catch (error) {
      console.error('Error logging meal:', error);
      handleError(error, 'SmartCameraModal.handleLogMeal');
      showSnackbar('error', t('food.aiCamera.mealLoggingFailed'));
      throw error;
    }
  };

  const handleScanBarcodePress = () => handleModeChange('barcode-scan');

  const handleSearchFoodPress = useCallback(() => {
    if (onOpenFoodSearch) {
      onOpenFoodSearch(cameraMealType ?? defaultMealType());
    } else {
      setActiveOverlay({ kind: 'foodSearch', initialTab: 'all' });
    }
  }, [onOpenFoodSearch, cameraMealType, setActiveOverlay]);

  const handleBarcodeTextSearchSubmit = useCallback(() => {
    const value = barcodeTextSearchValue.trim();
    setActiveOverlay(null);
    setBarcodeTextSearchValue('');
    barcode.handleBarcodeTextSearchSubmit(value);
  }, [barcode, barcodeTextSearchValue, setActiveOverlay]);

  const readLabelForMissingProduct = () => {
    const { barcode: missing, photoUri } = barcode.missingProduct ?? {};
    if (isAuto && photoUri) {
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
    cameraMode === 'ai-label-scan'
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
      onTextSearchPress={
        shouldShowBarcodeTextSearch
          ? () => setActiveOverlay({ kind: 'barcodeTextSearch' })
          : undefined
      }
      mealDraft={
        isAiEnabled && meal.collectsPhotos
          ? { photos: meal.draft.photos, onPress: meal.openSheet }
          : null
      }
      photoContext={
        isAiEnabled &&
        !isBarcodeScanning &&
        (!isAuto || (isAIVisionEnabled && !meal.collectsPhotos))
          ? { ...photoContext, onPress: () => setActiveOverlay({ kind: 'context' }) }
          : null
      }
      isContextButtonHidden={hideCameraModePicker}
    />
  );

  if (!visible) {
    return null;
  }

  const barcodeNotice = watchesLiveCodes ? opticalOffer.notice : null;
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

  const getProcessingMode = (): CameraSelection => {
    if (!isAuto || routing.isChecking) {
      return cameraMode;
    }

    if (routing.isReadingLabel) {
      return 'ai-label-scan';
    }

    return ai.processing ? 'ai-meal-photo' : 'barcode-scan';
  };

  const getCancelLoading = () => {
    if (routing.isChecking) {
      return routing.cancel;
    }

    return ai.processing ? ai.cancel : undefined;
  };

  const mealGuessNotice = (origin: ChangeOrigin) =>
    routing.showsMealGuess ? (
      <ReadAsMealNotice onChange={() => routing.openChange(origin)} />
    ) : null;

  const sheetNotice = meal.photoDraftRestored ? (
    <DraftRestoredNotice onStartOver={meal.discardDraft} />
  ) : (
    mealGuessNotice('sheet')
  );

  const getReviewNotice = () => {
    if (meal.reviewRestored) {
      return <DraftRestoredNotice onStartOver={meal.startOverReview} />;
    }

    return meal.collectsPhotos ? null : mealGuessNotice('review');
  };

  const cameraError =
    (cameraMode === 'ai-meal-photo' || isAuto) && meal.error ? (
      <CameraErrorNotice message={meal.error} />
    ) : null;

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
              onBarcodeScanned={watchesLiveCodes ? handleLiveBarcodeScanned : undefined}
              preferProductCodes={isAuto}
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
        processingMode={getProcessingMode()}
        cameraMode={cameraMode}
        flashEnabled={flashEnabled}
        onFlashToggle={handleFlashToggle}
        onGalleryPress={handleGalleryPress}
        onShutterPress={shutterPress}
        bottomRightControl={bottomRightControl}
        noticeSlot={barcodeNotice ?? cameraError ?? mealGuessNotice('camera')}
        renderModePicker={
          !hideCameraModePicker && meal.controls.canChangeMode ? renderModePicker : undefined
        }
        galleryWithoutCamera={isAllInOne}
      >
        <NestedModalScope closer={nested}>
          {opticalOffer.receiver}

          {activeOverlay?.kind === 'modeMenu' ? (
            <CameraModeMenu
              visible={true}
              selection={cameraMode}
              canReadLabel={isAiEnabled}
              canReadMeal={isAIVisionEnabled}
              onSelect={handleModeChange}
              onClose={() => setActiveOverlay((prev) => (prev?.kind === 'modeMenu' ? null : prev))}
            />
          ) : null}

          <PhotoRoutingSheet
            routing={routing}
            canReadLabel={isAiEnabled}
            canReadMeal={isAIVisionEnabled}
            onTypeBarcode={() => setActiveOverlay({ kind: 'barcodeTextSearch' })}
            onSearchFood={handleChoiceSearchFood}
            onCreateFood={handleChoiceCreateFood}
            onOpenAiSettings={handleChoiceOpenAiSettings}
          />

          {meal.isSheetVisible ? (
            <MealPhotoDetailsModal
              visible={meal.isSheetVisible}
              draft={meal.draft}
              dispatch={meal.dispatch}
              photoLimit={meal.photoLimit}
              onAddPhoto={handleAddMealPhoto}
              onEstimate={meal.estimateDraft}
              onDiscard={meal.discardDraft}
              errorMessage={meal.error}
              notice={sheetNotice}
            />
          ) : null}

          {activeOverlay?.kind === 'context' ? photoContext.renderSheet() : null}

          {activeOverlay?.kind === 'barcodeTextSearch' ? (
            <BarcodeTextSearchSheet
              visible={true}
              value={barcodeTextSearchValue}
              onChangeText={setBarcodeTextSearchValue}
              onClose={() => setActiveOverlay(null)}
              onSubmit={handleBarcodeTextSearchSubmit}
            />
          ) : null}

          {isFoodDetailsModalVisible ? (
            <FoodMealTrackingDetailsModal
              visible={isFoodDetailsModalVisible}
              onClose={handleFoodDetailsClose}
              barcode={aiLabelProduct ? null : barcode.detectedBarcode}
              productFromSearch={aiLabelProduct ?? undefined}
              onBarcodeLookupComplete={barcode.handleBarcodeLookupComplete}
              onFoodTracked={handleClose}
              isAiEnabled={isAiEnabled}
              canEdit={!!aiLabelProduct}
              aiOutputKind={aiLabelProduct ? 'import' : undefined}
              initialDate={logDate}
              initialMealType={cameraMealType}
              onFoodNotFound={aiLabelProduct ? undefined : barcode.reportNotFound}
            />
          ) : null}

          {barcode.isFoodNotFoundModalVisible ? (
            <FoodNotFoundModal
              visible={barcode.isFoodNotFoundModalVisible}
              onClose={barcode.handleFoodNotFoundClose}
              isAiEnabled={isAiEnabled}
              onTryAiScan={readLabelForMissingProduct}
              aiScanLabel={t('nutrition.readLabel')}
              aiScanDescription={t('nutrition.readLabelDesc')}
              onSearchAgain={handleSearchFoodPress}
              searchLabel={t('food.addFoodItemToMeal.searchByName')}
              searchDescription={t('food.addFoodItemToMeal.searchByNameDesc')}
              onCreateCustom={() =>
                handleCreateCustomFood(undefined, barcode.missingProduct?.barcode)
              }
            />
          ) : null}

          {activeOverlay?.kind === 'addFood' ? (
            <AddFoodModal
              visible={true}
              onClose={handleAddFoodClose}
              preselectedMealType={cameraMealType}
              onAiCameraPress={
                isAIVisionEnabled
                  ? (mealType) => {
                      setPickedMealType(mealType);
                      handleAiCameraPress();
                    }
                  : undefined
              }
              onScanBarcodePress={(mealType) => {
                setPickedMealType(mealType);
                handleScanBarcodePress();
              }}
              onSearchFoodPress={(mealType) => {
                setPickedMealType(mealType);
                handleSearchFoodPress();
              }}
              onCreateCustomFoodPress={(mealType) => {
                setPickedMealType(mealType);
                handleCreateCustomFood();
              }}
              onTrackCustomMealPress={(mealType) => {
                setPickedMealType(mealType);
                handleTrackCustomMeal();
              }}
            />
          ) : null}

          {activeOverlay?.kind === 'newCustomFood' ? (
            <CreateCustomFoodModal
              visible={true}
              trackFoodAfterSave={true}
              initialName={activeOverlay.name}
              initialBarcode={activeOverlay.barcode}
              onClose={handleNewCustomFoodClose}
              isAiEnabled={isAiEnabled}
              initialMealType={cameraMealType}
            />
          ) : null}

          {activeOverlay?.kind === 'foodSearch' ? (
            <FoodSearchModal
              visible={true}
              onClose={() => setActiveOverlay(null)}
              mealType={cameraMealType}
              initialTab={activeOverlay.initialTab}
              onBarcodeScanPress={handleScanBarcodePress}
              onCreatePress={handleCreateCustomFood}
              isAiEnabled={isAiEnabled}
            />
          ) : null}

          {meal.review ? (
            <LogMealModal
              visible={true}
              onClose={meal.dismissReview}
              meal={meal.review.meal}
              ingredients={meal.review.ingredients}
              onLogMeal={handleLogMeal}
              edit={meal.review.edit}
              onEdit={meal.editReview}
              notice={getReviewNotice()}
              initialDate={logDate}
              initialMealType={cameraMealType}
            />
          ) : null}
        </NestedModalScope>
      </SmartCameraShell>
      {showConfetti ? <ConfettiOverlay pose="eating" /> : null}
    </>
  );
}
