import { useRouter } from 'expo-router';
import { MessageSquareText } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  type LabelEnergyControl,
  LabelEnergyUnitButton,
} from '@/components/camera/LabelEnergyUnitButton';
import { MealDraftButton } from '@/components/camera/MealDraftButton';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { CameraView, type CameraViewRef } from '@/components/CameraView';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import {
  SmartCameraPlaceholder,
  SmartCameraRoundButton,
  SmartCameraTextSearchButton,
} from '@/components/SmartCameraActions';
import type { CameraMode } from '@/constants/camera';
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
import { useLabelEnergyUnit } from '@/hooks/useLabelEnergyUnit';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { recognizeText as ocrRecognizeText } from '@/services/OcrService';
import { type AiLabelProduct, macroEstimateToAiLabelProduct } from '@/utils/aiLabelProduct';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { type MacroEstimate } from '@/utils/coachAI';
import { extractMacrosFromLabelPhoto, extractMacrosFromLabelText } from '@/utils/coachFeatures';
import { readFileAsStringAsync } from '@/utils/file';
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
  mode: CameraMode,
  isAiEnabled: boolean,
  isAIVisionEnabled: boolean
): CameraMode => {
  if (!isAiEnabled) {
    return 'barcode-scan';
  }

  if (!isAIVisionEnabled && mode === 'ai-meal-photo') {
    return 'ai-label-scan';
  }

  return mode || 'ai-meal-photo';
};

const getContextButtonOpacity = (
  hideCameraModePicker: boolean,
  cameraMode: CameraMode,
  strongOpacity: number
): number => {
  if (hideCameraModePicker) {
    return 0;
  }

  if (cameraMode === 'barcode-scan') {
    return strongOpacity;
  }

  return 1;
};

type BottomRightControlProps = {
  hasContext: boolean;
  cameraMode: CameraMode;
  hideCameraModePicker: boolean;
  isAiEnabled: boolean;
  onContextPress: () => void;
  onTextSearchPress: () => void;
  showTextSearch: boolean;
  mealDraft?: { firstPhotoUri: string; count: number; label: string; onPress: () => void } | null;
  collectsMealPhotos: boolean;
  labelEnergy: LabelEnergyControl | null;
};

function BottomRightControl({
  hasContext,
  cameraMode,
  hideCameraModePicker,
  isAiEnabled,
  onContextPress,
  onTextSearchPress,
  showTextSearch,
  mealDraft,
  collectsMealPhotos,
  labelEnergy,
}: BottomRightControlProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (showTextSearch) {
    return <SmartCameraTextSearchButton onPress={onTextSearchPress} />;
  }

  if (isAiEnabled && collectsMealPhotos) {
    return mealDraft ? (
      <MealDraftButton
        uri={mealDraft.firstPhotoUri}
        count={mealDraft.count}
        accessibilityLabel={mealDraft.label}
        onPress={mealDraft.onPress}
      />
    ) : (
      <View className="h-12 w-12" />
    );
  }

  if (isAiEnabled && cameraMode !== 'barcode-scan') {
    const contextButton = (
      <SmartCameraRoundButton
        accessibilityLabel={t(
          labelEnergy ? 'food.aiLabelContext.title' : 'food.aiNutritionContext.title'
        )}
        selected={hasContext}
        size="md"
        onPress={onContextPress}
        opacity={getContextButtonOpacity(
          hideCameraModePicker,
          cameraMode,
          theme.colors.opacity.strong
        )}
      >
        <MessageSquareText
          size={theme.iconSize.lg}
          color={hasContext ? theme.colors.text.onAccent : theme.colors.text.alwaysWhite}
        />
      </SmartCameraRoundButton>
    );

    return labelEnergy ? (
      <View className="flex-row items-center gap-2">
        <LabelEnergyUnitButton {...labelEnergy} />
        {contextButton}
      </View>
    ) : (
      contextButton
    );
  }

  return <View className="h-12 w-12" />;
}

type CameraOverlay =
  | { kind: 'context' }
  | { kind: 'barcodeTextSearch' }
  | { kind: 'addFood' }
  | { kind: 'newCustomFood' }
  | { kind: 'foodSearch'; initialTab: 'all' | 'myFoods' | 'openfood' | 'usda' | 'meals' }
  | { kind: 'aiLabelDetails'; product: AiLabelProduct };

type CameraModalProps = {
  visible: boolean;
  onClose: () => void;
  mode?: CameraMode;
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
  onRequestPermission: () => void;
};

export default function SmartCameraModal({
  visible,
  onClose,
  mode = 'barcode-scan',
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
  onRequestPermission,
}: CameraModalProps) {
  const { t, i18n } = useTranslation();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const router = useRouter();
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [cameraMode, setCameraMode] = useKeyedState<CameraMode>(
    (previous) =>
      previous === undefined || mode
        ? getSafeCameraMode(mode, isAiEnabled, isAIVisionEnabled)
        : previous.value,
    [mode, isAiEnabled, isAIVisionEnabled]
  );
  const meal = useMealCameraSession({ visible, cameraMode });
  const { ai } = meal;
  const [activeOverlay, setActiveOverlay] = useSubModalState<CameraOverlay | null>(visible, null);
  const [barcodeTextSearchValue, setBarcodeTextSearchValue] = useState('');
  const [selectedMealType, setSelectedMealType] = useState<MealType>('lunch');

  const isBarcodeScanning = cameraMode === 'barcode-scan';
  const cameraRef = useRef<CameraViewRef>(null);
  const shouldShowBarcodeTextSearch = showBarcodeTextSearch && cameraMode === 'barcode-scan';

  const barcode = useBarcodeScanner({ visible, onBarcodeScanned, onClose });
  const { labelEnergyUnit, setLabelEnergyUnit } = useLabelEnergyUnit();
  const [labelNote, setLabelNote] = useSubModalState(visible, '');
  const nested = useCloseAfterNestedModals(onClose);
  const { isSearchingBarcodeRef } = barcode;

  const aiLabelProduct = activeOverlay?.kind === 'aiLabelDetails' ? activeOverlay.product : null;
  const isFoodDetailsModalVisible = barcode.detectedBarcode !== null || aiLabelProduct !== null;

  const { closeAfterNested } = nested;
  const handleClose = useCallback(() => {
    isSearchingBarcodeRef.current = false;
    closeAfterNested();
  }, [isSearchingBarcodeRef, closeAfterNested]);

  const handleShellClose = () => {
    if (meal.controls.addingToDraft && !ai.processing) {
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
    opticalOffer.isReceiveVisible,
  ].some(Boolean);

  const isCameraActive =
    visible &&
    !nested.closing &&
    !barcode.isSearchingBarcode &&
    !ai.processing &&
    !isAnyChildModalVisible;

  useEffect(() => {
    if (!visible) {
      isSearchingBarcodeRef.current = false;
    }
  }, [visible, isSearchingBarcodeRef]);

  const isScanningForBarcode = isBarcodeScanning && isCameraActive && permissionGranted === true;

  useKeepScreenAwake(
    'smart-camera',
    visible && (ai.processing || barcode.isSearchingBarcode || isScanningForBarcode)
  );

  const { takePhoto, clearError } = meal;
  const { run: runCameraAiTask, isBusy: isAiBusy } = ai;

  const processAiPhoto = useCallback(
    async (fileUri: string) => {
      if (cameraMode === 'ai-meal-photo') {
        await takePhoto(fileUri);

        return;
      }

      if (cameraMode !== 'ai-label-scan' || isAiBusy()) {
        return;
      }

      clearError();

      await runCameraAiTask({
        timerName: 'SmartCamera.aiPhoto',
        logLabel: 'Error processing AI photo',
        onError: (message) => showSnackbar('error', message),
        task: async ({ signal, config }) => {
          const labelContext = { description: labelNote, tags: [] };
          let result: MacroEstimate | null = null;

          if (useOcrBeforeAi || !isAIVisionEnabled || config.provider === 'on-device') {
            const ocrLanguage = i18n.resolvedLanguage ?? i18n.language;
            const { text } = await ocrRecognizeText(fileUri, ocrLanguage);
            if (signal.aborted) {
              return null;
            }

            if (!text.trim()) {
              return t('food.aiCamera.aiAnalysisFailed');
            }

            result = await extractMacrosFromLabelText(config, text, labelContext, labelEnergyUnit);
          } else {
            const base64 = await readFileAsStringAsync(fileUri, {
              encoding: 'base64',
            } as { encoding: 'base64' });
            if (signal.aborted) {
              return null;
            }

            result = await extractMacrosFromLabelPhoto(
              config,
              base64,
              labelContext,
              labelEnergyUnit
            );
          }

          if (signal.aborted) {
            return null;
          }

          if (!result) {
            return t('food.aiCamera.aiAnalysisFailed');
          }

          setActiveOverlay({
            kind: 'aiLabelDetails',
            product: macroEstimateToAiLabelProduct(result),
          });

          return null;
        },
      });
    },
    [
      cameraMode,
      takePhoto,
      clearError,
      setActiveOverlay,
      labelNote,
      isAIVisionEnabled,
      i18n.language,
      i18n.resolvedLanguage,
      runCameraAiTask,
      isAiBusy,
      labelEnergyUnit,
      t,
      useOcrBeforeAi,
    ]
  );

  const { takePicture, pickFromGallery } = useCameraCaptureFlow({
    cameraRef,
    quality: isBarcodeScanning ? BARCODE_PHOTO_QUALITY : AI_PHOTO_QUALITY,
    process: isBarcodeScanning ? barcode.processBarcodeImage : processAiPhoto,
    gallerySelectionLimit: meal.controls.gallerySelectionLimit,
  });

  const { isDraftFull, openSheet } = meal;

  const handleShutterPress = useCallback(() => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    inBackground(takePicture(), 'SmartCameraModal.takePicture');
  }, [isDraftFull, openSheet, takePicture]);

  const handleGalleryPress = useCallback(() => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    inBackground(pickFromGallery(), 'SmartCameraModal.pickFromGallery');
  }, [isDraftFull, openSheet, pickFromGallery]);

  const shutterPress = isBarcodeScanning ? undefined : handleShutterPress;

  const handleFlashToggle = useCallback(() => {
    setFlashEnabled((prev) => !prev);
  }, []);

  const handleModeChange = useCallback(
    (newMode: CameraMode) => {
      clearError();
      setCameraMode(newMode);
    },
    [clearError, setCameraMode]
  );

  const handleFoodDetailsClose = useCallback(() => {
    barcode.handleFoodDetailsClose();
    setActiveOverlay((prev) => (prev?.kind === 'aiLabelDetails' ? null : prev));
  }, [barcode, setActiveOverlay]);

  const handleAddFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, [setActiveOverlay]);

  const handleCreateCustomFood = useCallback(() => {
    // Close any sibling sub-modal before presenting the new one.
    // On iOS, presenting a modal while a sibling is still active causes the
    // new presentation to be silently dropped (UIViewController hierarchy bug).
    barcode.handleFoodNotFoundClose();
    setActiveOverlay({ kind: 'newCustomFood' });
  }, [barcode, setActiveOverlay]);

  const handleNewCustomFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, [setActiveOverlay]);

  const handleTrackCustomMeal = useCallback(() => {
    setActiveOverlay({ kind: 'foodSearch', initialTab: 'meals' });
  }, [setActiveOverlay]);

  const handleMealTypeSelect = useCallback(
    (mealType: MealType) => {
      setSelectedMealType(mealType);
      setActiveOverlay(null);
    },
    [setActiveOverlay]
  );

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
      onOpenFoodSearch(selectedMealType);
    } else {
      setActiveOverlay({ kind: 'foodSearch', initialTab: 'all' });
    }
  }, [onOpenFoodSearch, selectedMealType, setActiveOverlay]);

  const handleBarcodeTextSearchSubmit = useCallback(() => {
    const value = barcodeTextSearchValue.trim();
    setActiveOverlay(null);
    setBarcodeTextSearchValue('');
    barcode.handleBarcodeTextSearchSubmit(value);
  }, [barcode, barcodeTextSearchValue, setActiveOverlay]);

  const labelEnergy =
    cameraMode === 'ai-label-scan' ? { unit: labelEnergyUnit, onChange: setLabelEnergyUnit } : null;

  const bottomRightControl = (
    <BottomRightControl
      hasContext={Boolean(labelEnergy ? labelNote : meal.note)}
      cameraMode={cameraMode}
      hideCameraModePicker={hideCameraModePicker}
      isAiEnabled={isAiEnabled}
      onContextPress={() => setActiveOverlay({ kind: 'context' })}
      onTextSearchPress={() => setActiveOverlay({ kind: 'barcodeTextSearch' })}
      showTextSearch={shouldShowBarcodeTextSearch}
      collectsMealPhotos={meal.collectsPhotos}
      labelEnergy={labelEnergy}
      mealDraft={
        meal.draft.photos.length > 0
          ? {
              firstPhotoUri: meal.draft.photos[0],
              count: meal.draft.photos.length,
              label: t('food.mealPhotos.reviewPhotos', { count: meal.draft.photos.length }),
              onPress: meal.openSheet,
            }
          : null
      }
    />
  );

  if (!visible) {
    return null;
  }

  const barcodeNotice = isBarcodeScanning ? opticalOffer.notice : null;
  const showModePicker = !hideCameraModePicker && !meal.controls.addingToDraft;

  return (
    <>
      <SmartCameraShell
        visible={visible}
        onClose={handleShellClose}
        processingStatus={ai.progress}
        permissionGranted={permissionGranted}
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
              onBarcodeScanned={isBarcodeScanning ? barcode.handleLiveBarcodeScanned : undefined}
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
        isLoading={barcode.isSearchingBarcode || ai.processing}
        onCancelLoading={ai.processing ? ai.cancel : undefined}
        cameraMode={cameraMode}
        flashEnabled={flashEnabled}
        onFlashToggle={handleFlashToggle}
        onGalleryPress={handleGalleryPress}
        onShutterPress={shutterPress}
        bottomRightControl={bottomRightControl}
        noticeSlot={
          cameraMode === 'ai-meal-photo' && meal.error ? (
            <View className="rounded-control bg-status-error/10 p-3">
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="text-sm text-status-error"
              >
                {meal.error}
              </Text>
            </View>
          ) : (
            barcodeNotice
          )
        }
        showModePicker={showModePicker}
        isAiEnabled={isAiEnabled}
        isAIVisionEnabled={isAIVisionEnabled}
        onModeChange={handleModeChange}
      >
        <NestedModalScope closer={nested}>
          {opticalOffer.receiver}

          {meal.isSheetVisible ? (
            <MealPhotoDetailsModal
              visible={meal.isSheetVisible}
              draft={meal.draft}
              dispatch={meal.dispatch}
              photoLimit={meal.photoLimit}
              onAddPhoto={meal.hideSheet}
              onEstimate={meal.estimateDraft}
              onDiscard={meal.discardDraft}
              errorMessage={meal.error}
            />
          ) : null}

          {activeOverlay?.kind === 'context' ? (
            labelEnergy ? (
              <AILabelContextModal
                visible={true}
                onClose={() => setActiveOverlay(null)}
                onApply={setLabelNote}
                initialNote={labelNote}
                labelEnergy={labelEnergy}
              />
            ) : (
              <AINutritionTrackingContextModal
                visible={true}
                onClose={() => setActiveOverlay(null)}
                onApply={meal.applyNote}
                initialDescription={meal.typedNote.description}
                initialTags={meal.typedNote.tags}
                onDraftChange={meal.setTypedNote}
              />
            )
          ) : null}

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
              initialMealType={mealTypeForLog}
            />
          ) : null}

          {barcode.isFoodNotFoundModalVisible ? (
            <FoodNotFoundModal
              visible={barcode.isFoodNotFoundModalVisible}
              onClose={barcode.handleFoodNotFoundClose}
              onTryAiScan={handleAiCameraPress}
              onSearchAgain={handleScanBarcodePress}
              onCreateCustom={handleCreateCustomFood}
              isAiEnabled={isAIVisionEnabled}
            />
          ) : null}

          {activeOverlay?.kind === 'addFood' ? (
            <AddFoodModal
              visible={true}
              onClose={handleAddFoodClose}
              onMealTypeSelect={handleMealTypeSelect}
              onAiCameraPress={isAIVisionEnabled ? handleAiCameraPress : undefined}
              onScanBarcodePress={handleScanBarcodePress}
              onSearchFoodPress={handleSearchFoodPress}
              onCreateCustomFoodPress={handleCreateCustomFood}
              onTrackCustomMealPress={handleTrackCustomMeal}
            />
          ) : null}

          {activeOverlay?.kind === 'newCustomFood' ? (
            <CreateCustomFoodModal
              visible={true}
              trackFoodAfterSave={true}
              onClose={handleNewCustomFoodClose}
              isAiEnabled={isAiEnabled}
            />
          ) : null}

          {activeOverlay?.kind === 'foodSearch' ? (
            <FoodSearchModal
              visible={true}
              onClose={() => setActiveOverlay(null)}
              mealType={selectedMealType}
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
              initialDate={logDate}
            />
          ) : null}
        </NestedModalScope>
      </SmartCameraShell>
      {showConfetti ? <ConfettiOverlay pose="eating" /> : null}
    </>
  );
}
