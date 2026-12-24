import { useRouter } from 'expo-router';
import { MessageSquareText } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { CameraModeButton, CameraModeMenu } from '@/components/camera/CameraModeButton';
import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';
import { MealDraftButton } from '@/components/camera/MealDraftButton';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { PhotoChoiceSheet } from '@/components/camera/PhotoChoiceSheet';
import { ReadAsMealNotice } from '@/components/camera/ReadAsMealNotice';
import { useCameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { usePhotoRouting } from '@/components/camera/usePhotoRouting';
import { CameraView, type CameraViewRef, type PermissionResponse } from '@/components/CameraView';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { DraftOffer, DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { SkinBox } from '@/components/skin/SkinBox';
import {
  SmartCameraPlaceholder,
  SmartCameraRoundButton,
  SmartCameraTextSearchButton,
} from '@/components/SmartCameraActions';
import { SMALL_SCREEN_HEIGHT } from '@/components/SmartCameraFrame';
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
import { useTheme } from '@/hooks/useTheme';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { defaultMealType } from '@/utils/defaultMealType';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { hasDraftInput } from '@/utils/mealPhotoDraft';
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

  return mode || 'ai-meal-photo';
};

type BottomRightControlProps = {
  onTextSearchPress?: () => void;
  mealDraft: { photos: readonly string[]; onPress: () => void } | null;
  photoContext: {
    title: string;
    isSet: boolean;
    accessory: ReactNode;
    onPress: () => void;
  } | null;
  isContextButtonHidden: boolean;
};

function BottomRightControl({
  onTextSearchPress,
  mealDraft,
  photoContext,
  isContextButtonHidden,
}: BottomRightControlProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const textSearch = onTextSearchPress ? (
    <SmartCameraTextSearchButton onPress={onTextSearchPress} />
  ) : null;

  if (textSearch && !photoContext) {
    return textSearch;
  }

  if (mealDraft && mealDraft.photos.length > 0) {
    return (
      <MealDraftButton
        uri={mealDraft.photos[0]}
        count={mealDraft.photos.length}
        accessibilityLabel={t('food.mealPhotos.reviewPhotos', { count: mealDraft.photos.length })}
        onPress={mealDraft.onPress}
      />
    );
  }

  if (mealDraft || !photoContext) {
    return <View className="h-12 w-12" />;
  }

  return (
    <View className="flex-row items-center gap-2">
      {photoContext.accessory}
      <SmartCameraRoundButton
        accessibilityLabel={photoContext.title}
        selected={photoContext.isSet}
        size="md"
        onPress={photoContext.onPress}
        opacity={isContextButtonHidden ? 0 : 1}
        tone="orange"
        tilt={3}
      >
        {(ink) => <MessageSquareText size={theme.iconSize.lg} color={ink} />}
      </SmartCameraRoundButton>
      {textSearch}
    </View>
  );
}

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
    (previous) =>
      previous === undefined || mode
        ? getSafeCameraMode(mode, isAiEnabled, isAIVisionEnabled)
        : previous.value,
    [mode, isAiEnabled, isAIVisionEnabled]
  );
  const ai = useCameraAiProcessing(visible);
  const isAuto = cameraMode === 'auto';
  const meal = useMealCameraSession({
    visible,
    cameraMode: isAuto && !isAIVisionEnabled ? 'barcode-scan' : cameraMode,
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
  const reviewUnderChangeRef = useRef(false);
  const shouldShowBarcodeTextSearch =
    showBarcodeTextSearch && (isBarcodeScanning || (isAuto && !meal.draft.photos.length));

  const barcode = useBarcodeScanner({
    visible,
    onBarcodeScanned,
    onClose,
    ignoresForeignQr: isAuto,
    onLookUp: () => label.expectBarcode(null),
  });
  const nested = useCloseAfterNestedModals(onClose);
  const { isSearchingBarcodeRef } = barcode;

  const routing = usePhotoRouting({
    visible,
    canReadLabel: isAiEnabled,
    canReadMeal: isAIVisionEnabled,
    onBarcode: barcode.lookUpBarcode,
    onOptical: barcode.offerOpticalReceiver,
    onLabel: label.takePhoto,
    onMeal: async (uri, options) => {
      label.expectBarcode(null);
      if (meal.draft.photos.length > 0) {
        meal.openSheet();

        return;
      }

      await meal.takePhoto(uri, options);
    },
    onLeaveMeal: () => {
      if (reviewUnderChangeRef.current) {
        reviewUnderChangeRef.current = false;
        meal.startOverReview();
      }

      if (hasDraftInput(meal.draft)) {
        meal.discardDraft();
      } else {
        meal.hideSheet();
      }
    },
  });

  const aiLabelProduct = activeOverlay?.kind === 'aiLabelDetails' ? activeOverlay.product : null;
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

  const handleModeChange = (newMode: CameraSelection) => {
    clearError();
    routing.reset();
    label.expectBarcode(null);
    setCameraMode(newMode);
  };

  const handleFoodDetailsClose = useCallback(() => {
    barcode.handleFoodDetailsClose();
    setActiveOverlay((prev) => (prev?.kind === 'aiLabelDetails' ? null : prev));
  }, [barcode, setActiveOverlay]);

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

  const handleAiCameraPress = useCallback(() => {
    setCameraMode('ai-meal-photo');
  }, [setCameraMode]);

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

  const handleScanBarcodePress = useCallback(() => {
    setCameraMode('barcode-scan');
  }, [setCameraMode]);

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
    const missing = barcode.detectedBarcode;
    const photo = routing.barcodePhotoFor(missing);
    if (isAuto && photo) {
      label.expectBarcode(missing);
      void routing.readLabelFrom(photo);
    } else {
      handleModeChange('ai-label-scan');
      label.expectBarcode(missing);
    }
  };

  const notFoundActions = {
    onReadLabel: isAiEnabled ? readLabelForMissingProduct : undefined,
    onSearchByName: handleSearchFoodPress,
    onCreateFood: () => handleCreateCustomFood(undefined, barcode.detectedBarcode ?? undefined),
  };

  const handleAddMealPhoto = () => {
    routing.reset();
    meal.hideSheet();
  };

  const reopenChangedReview = () => {
    if (!reviewUnderChangeRef.current) {
      return false;
    }

    reviewUnderChangeRef.current = false;
    meal.reopenReview();

    return true;
  };

  const handleChoiceClose = () => {
    if (
      !reopenChangedReview() &&
      routing.choice?.reason.kind === 'change' &&
      meal.draft.photos.length > 0
    ) {
      meal.openSheet();
    }

    routing.closeChoice();
  };

  const handleChoiceReadMeal = () => {
    if (reopenChangedReview()) {
      routing.closeChoice();
    } else {
      routing.chooseMeal();
    }
  };

  const handleChangeFromReview = () => {
    reviewUnderChangeRef.current = true;
    meal.dismissReview();
    routing.openChange();
  };

  const handleChoiceTypeBarcode = () => {
    routing.leave();
    setActiveOverlay({ kind: 'barcodeTextSearch' });
  };

  const handleChoiceSearchFood = () => {
    routing.leave();
    label.expectBarcode(null);
    handleSearchFoodPress();
  };

  const handleChoiceCreateFood = () => {
    routing.leave();
    handleCreateCustomFood(undefined, label.getExpectedBarcode());
    label.expectBarcode(null);
  };

  const handleChoiceOpenAiSettings = () => {
    routing.leave();
    handleClose();
    router.navigate(aiSettingsHref());
  };

  const showsMealGuess =
    isAuto && routing.hasMealGuess && (!meal.collectsPhotos || meal.draft.photos.length === 1);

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
  const showModePicker = !hideCameraModePicker && meal.controls.canChangeMode;
  const isBusy = barcode.isSearchingBarcode || ai.processing || routing.isChecking;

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

  const getSheetNotice = () => {
    if (meal.photoDraftRestored) {
      return <DraftRestoredNotice onStartOver={meal.discardDraft} />;
    }

    return showsMealGuess ? (
      <ReadAsMealNotice
        onChange={() => {
          meal.hideSheet();
          routing.openChange();
        }}
      />
    ) : null;
  };

  const getReviewNotice = () => {
    if (meal.reviewRestored) {
      return <DraftRestoredNotice onStartOver={meal.startOverReview} />;
    }

    return showsMealGuess && !meal.collectsPhotos ? (
      <ReadAsMealNotice onChange={handleChangeFromReview} />
    ) : null;
  };

  const getNotice = () => {
    if (barcodeNotice) {
      return barcodeNotice;
    }

    if ((cameraMode === 'ai-meal-photo' || isAuto) && meal.error) {
      return (
        <SkinBox tone="error" nested className="rounded-control bg-status-error/10 p-3">
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            className="text-sm text-status-error"
          >
            {meal.error}
          </Text>
        </SkinBox>
      );
    }

    return showsMealGuess ? <ReadAsMealNotice onChange={routing.openChange} /> : null;
  };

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
        noticeSlot={getNotice()}
        showModePicker={showModePicker}
        galleryWithoutCamera={isAllInOne}
        modeButton={
          isAllInOne ? (
            <CameraModeButton
              selection={cameraMode}
              disabled={isBusy}
              isSmallScreen={isSmallScreen}
              onPress={() => setActiveOverlay({ kind: 'modeMenu' })}
            />
          ) : undefined
        }
        isAiEnabled={isAiEnabled}
        isAIVisionEnabled={isAIVisionEnabled}
        onModeChange={handleModeChange}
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

          {routing.choice ? (
            <PhotoChoiceSheet
              visible={true}
              reason={routing.choice.reason}
              canReadLabel={isAiEnabled}
              canReadMeal={isAIVisionEnabled}
              onReadLabel={routing.chooseLabel}
              onReadMeal={handleChoiceReadMeal}
              onTypeBarcode={handleChoiceTypeBarcode}
              onSearchFood={handleChoiceSearchFood}
              onCreateFood={handleChoiceCreateFood}
              onRetake={routing.leave}
              onOpenAiSettings={handleChoiceOpenAiSettings}
              onClose={handleChoiceClose}
            />
          ) : null}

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
              notice={getSheetNotice()}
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
              notFoundActions={aiLabelProduct ? undefined : notFoundActions}
            />
          ) : null}

          {barcode.isFoodNotFoundModalVisible ? (
            <FoodNotFoundModal
              visible={barcode.isFoodNotFoundModalVisible}
              onClose={barcode.handleFoodNotFoundClose}
              onTryAiScan={handleAiCameraPress}
              onSearchAgain={handleScanBarcodePress}
              onCreateCustom={() => handleCreateCustomFood()}
              isAiEnabled={isAIVisionEnabled}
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
