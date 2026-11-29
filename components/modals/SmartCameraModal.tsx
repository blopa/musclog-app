import { MessageSquareText } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MealDraftButton } from '@/components/camera/MealDraftButton';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { type PhotoNote, useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { CameraView, type CameraViewRef } from '@/components/CameraView';
import ConfettiOverlay from '@/components/ConfettiOverlay';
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
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useTheme } from '@/hooks/useTheme';
import { recognizeText as ocrRecognizeText } from '@/services/OcrService';
import {
  extractMacrosFromLabelPhoto,
  extractMacrosFromLabelText,
  type MacroEstimate,
} from '@/utils/coachAI';
import { readFileAsStringAsync } from '@/utils/file';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

import { AddFoodModal } from './AddFoodModal';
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

const getContextIconColor = (
  cameraMode: CameraMode,
  aiContext: PhotoNote | null,
  colors: { tertiary: string; accent: string; primary: string }
): string => {
  if (cameraMode === 'barcode-scan') {
    return colors.tertiary;
  }

  if (aiContext) {
    return colors.accent;
  }

  return colors.primary;
};

type BottomRightControlProps = {
  aiContext: PhotoNote | null;
  cameraMode: CameraMode;
  hideCameraModePicker: boolean;
  isAiEnabled: boolean;
  onContextPress: () => void;
  onTextSearchPress: () => void;
  showTextSearch: boolean;
  /** The detailed meal flow: the slot reopens the photo sheet instead of the pre-photo context. */
  mealDraft?: { firstPhotoUri: string; count: number; label: string; onPress: () => void } | null;
  collectsMealPhotos: boolean;
};

/**
 * The slot to the right of the shutter. A component rather than a value built in
 * the modal body, so its `useTheme()` resolves where it is rendered.
 */
function BottomRightControl({
  aiContext,
  cameraMode,
  hideCameraModePicker,
  isAiEnabled,
  onContextPress,
  onTextSearchPress,
  showTextSearch,
  mealDraft,
  collectsMealPhotos,
}: BottomRightControlProps) {
  const theme = useTheme();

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
    return (
      <SmartCameraRoundButton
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
          color={getContextIconColor(cameraMode, aiContext, {
            tertiary: theme.colors.text.tertiary,
            accent: theme.colors.text.accent,
            primary: theme.colors.text.primary,
          })}
        />
      </SmartCameraRoundButton>
    );
  }

  return <View className="h-12 w-12" />;
}

type AiLabelProduct = {
  product_name: string;
  nutriments: {
    'energy-kcal_100g': number;
    proteins_100g: number;
    carbohydrates_100g: number;
    fat_100g: number;
  };
  serving_size: number;
};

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
  /** When false, the meal-photo mode button is hidden and the mode falls back to ai-label-scan. */
  isAIVisionEnabled?: boolean;
  useOcrBeforeAi?: boolean;
  /** Shows a manual barcode search entry point while the camera is in barcode mode. */
  showBarcodeTextSearch?: boolean;
  logDate?: Date;
  mealTypeForLog?: MealType;
  /** Called when user wants to open food search. Parent should close camera and open food search to avoid nested modals. */
  onOpenFoodSearch?: (mealType: MealType) => void;
  /**
   * When provided, the camera operates in "return barcode" mode: any detected barcode (live, shutter,
   * or gallery) is forwarded to this callback and the modal closes — the internal food-details and
   * food-not-found flows are bypassed entirely. The parent owns what to do with the barcode value.
   */
  onBarcodeScanned?: (data: string) => void;
  /** Camera permission state managed by SmartCameraContext. null = still checking. */
  permissionGranted: boolean | null;
  /** Request camera permission — called when user taps "Grant Permission". */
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
  const { formatEnergyWithUnit } = useEnergyUnit();
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>(
    getSafeCameraMode(mode, isAiEnabled, isAIVisionEnabled)
  );
  const meal = useMealCameraSession({ visible, cameraMode });
  const { ai } = meal;
  const [activeOverlay, setActiveOverlay] = useState<CameraOverlay | null>(null);
  const [barcodeTextSearchValue, setBarcodeTextSearchValue] = useState('');
  const [selectedMealType, setSelectedMealType] = useState<MealType>('lunch');

  const isBarcodeScanning = cameraMode === 'barcode-scan';
  const cameraRef = useRef<CameraViewRef>(null);
  const shouldShowBarcodeTextSearch = showBarcodeTextSearch && cameraMode === 'barcode-scan';

  const barcode = useBarcodeScanner({ visible, onBarcodeScanned, onClose });
  const { isSearchingBarcodeRef } = barcode;

  const aiLabelProduct = activeOverlay?.kind === 'aiLabelDetails' ? activeOverlay.product : null;
  const isFoodDetailsModalVisible = barcode.detectedBarcode !== null || aiLabelProduct !== null;

  const handleClose = useCallback(() => {
    isSearchingBarcodeRef.current = false;
    onClose();
  }, [isSearchingBarcodeRef, onClose]);

  // The camera's own close (X and Android back). While it is open only to add photos to a
  // draft, closing goes back to the details sheet instead of throwing the draft away. A running
  // estimate keeps the old behaviour (close cancels it), since the sheet cannot start another.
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

  // Every conditionally-rendered child modal in the JSX below MUST have its visibility
  // flag listed here — the camera is active only while none of them covers it. A flag
  // missing from this list leaves the camera feed live behind that modal.
  const isAnyChildModalVisible = [
    meal.isSheetVisible,
    activeOverlay !== null,
    barcode.isFoodNotFoundModalVisible,
    barcode.detectedBarcode !== null,
    meal.review !== null,
    opticalOffer.isReceiveVisible,
  ].some(Boolean);

  const isCameraActive =
    visible && !barcode.isSearchingBarcode && !ai.processing && !isAnyChildModalVisible;

  /** Map AI label macro result to synthetic product for FoodMealTrackingDetailsModal. */
  const macroEstimateToAiLabelProduct = useCallback((result: MacroEstimate): AiLabelProduct => {
    const grams = result.grams ?? 100;
    const scale = 100 / grams;

    return {
      product_name: result.name,
      nutriments: {
        'energy-kcal_100g': result.kcal * scale,
        proteins_100g: result.protein * scale,
        carbohydrates_100g: result.carbs * scale,
        fat_100g: result.fat * scale,
      },
      serving_size: grams,
    };
  }, []);

  // Update camera mode when mode prop changes
  useEffect(() => {
    if (mode) {
      const syncMode = () => {
        const safeMode = getSafeCameraMode(mode, isAiEnabled, isAIVisionEnabled);
        setCameraMode(safeMode);
      };

      syncMode();
    }
  }, [mode, isAiEnabled, isAIVisionEnabled]);

  useEffect(() => {
    if (!visible) {
      const reset = () => {
        setActiveOverlay(null);
        isSearchingBarcodeRef.current = false;
      };

      reset();
    }
  }, [visible, isSearchingBarcodeRef]);

  useKeepScreenAwake(
    'smart-camera-processing',
    visible && (ai.processing || barcode.isSearchingBarcode)
  );

  const { takePhoto, clearError, note } = meal;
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
          let result: MacroEstimate | null = null;

          // On-device meal vision identifies foods. Label scanning uses OCR and text extraction.
          if (useOcrBeforeAi || !isAIVisionEnabled || config.provider === 'on-device') {
            const ocrLanguage = i18n.resolvedLanguage ?? i18n.language;
            const { text } = await ocrRecognizeText(fileUri, ocrLanguage);
            if (signal.aborted) {
              return null;
            }

            if (!text.trim()) {
              return t('food.aiCamera.aiAnalysisFailed');
            }

            result = await extractMacrosFromLabelText(config, text, note ?? undefined);
          } else {
            const base64 = await readFileAsStringAsync(fileUri, {
              encoding: 'base64',
            } as { encoding: 'base64' });
            if (signal.aborted) {
              return null;
            }

            result = await extractMacrosFromLabelPhoto(config, base64, note ?? undefined);
          }

          if (signal.aborted) {
            return null;
          }

          if (!result) {
            return t('food.aiCamera.aiAnalysisFailed');
          }

          showSnackbar(
            'success',
            t('food.aiCamera.analysisSuccess', {
              name: result.name,
              kcal: formatEnergyWithUnit(result.kcal),
              protein: result.protein,
              carbs: result.carbs,
              fat: result.fat,
            })
          );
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
      note,
      formatEnergyWithUnit,
      isAIVisionEnabled,
      i18n.language,
      i18n.resolvedLanguage,
      macroEstimateToAiLabelProduct,
      runCameraAiTask,
      isAiBusy,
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

  // A full draft (added to from the details sheet) has no slot left: the shutter and gallery send
  // the person back to the sheet, where a photo can be removed, instead of taking a photo that
  // the draft would drop.
  const { isDraftFull, openSheet } = meal;

  const handleShutterPress = useCallback(() => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    takePicture();
  }, [isDraftFull, openSheet, takePicture]);

  const handleGalleryPress = useCallback(() => {
    if (isDraftFull) {
      openSheet();

      return;
    }

    pickFromGallery();
  }, [isDraftFull, openSheet, pickFromGallery]);

  // Barcode mode reads the live preview, so it offers no shutter at all; omitting the handler is
  // what hides the button (see SmartCameraShell's `onShutterPress`).
  const shutterPress = isBarcodeScanning ? undefined : handleShutterPress;

  const handleFlashToggle = useCallback(() => {
    setFlashEnabled((prev) => !prev);
  }, []);

  const handleModeChange = useCallback(
    (newMode: CameraMode) => {
      clearError();
      setCameraMode(newMode);
    },
    [clearError]
  );

  const handleFoodDetailsClose = useCallback(() => {
    barcode.handleFoodDetailsClose();
    setActiveOverlay((prev) => (prev?.kind === 'aiLabelDetails' ? null : prev));
  }, [barcode]);

  const handleAddFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, []);

  const handleCreateCustomFood = useCallback(() => {
    // Close any sibling sub-modal before presenting the new one.
    // On iOS, presenting a modal while a sibling is still active causes the
    // new presentation to be silently dropped (UIViewController hierarchy bug).
    barcode.handleFoodNotFoundClose();
    setActiveOverlay({ kind: 'newCustomFood' });
  }, [barcode]);

  const handleNewCustomFoodClose = useCallback(() => {
    setActiveOverlay(null);
  }, []);

  const handleTrackCustomMeal = useCallback(() => {
    setActiveOverlay({ kind: 'foodSearch', initialTab: 'meals' });
  }, []);

  const handleMealTypeSelect = useCallback((mealType: MealType) => {
    setSelectedMealType(mealType);
    setActiveOverlay(null);
  }, []);

  const handleAiCameraPress = useCallback(() => {
    setCameraMode('ai-meal-photo');
  }, []);

  const handleLogMeal = async (data: LogMealData) => {
    try {
      await meal.logReview(data);
      showSnackbar('success', t('food.aiCamera.mealLoggedSuccess'));
      triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG);
      onClose();
    } catch (error) {
      console.error('Error logging meal:', error);
      handleError(error, 'SmartCameraModal.handleLogMeal');
      showSnackbar('error', t('food.aiCamera.mealLoggingFailed'));
      // The review stays open with its draft, so the person can try again.
      throw error;
    }
  };

  const handleScanBarcodePress = useCallback(() => {
    setCameraMode('barcode-scan');
  }, []);

  const handleSearchFoodPress = useCallback(() => {
    if (onOpenFoodSearch) {
      onOpenFoodSearch(selectedMealType);
    } else {
      setActiveOverlay({ kind: 'foodSearch', initialTab: 'all' });
    }
  }, [onOpenFoodSearch, selectedMealType]);

  const handleBarcodeTextSearchSubmit = useCallback(() => {
    const value = barcodeTextSearchValue.trim();
    setActiveOverlay(null);
    setBarcodeTextSearchValue('');
    barcode.handleBarcodeTextSearchSubmit(value);
  }, [barcode, barcodeTextSearchValue]);

  const bottomRightControl = (
    <BottomRightControl
      aiContext={meal.note}
      cameraMode={cameraMode}
      hideCameraModePicker={hideCameraModePicker}
      isAiEnabled={isAiEnabled}
      onContextPress={() => setActiveOverlay({ kind: 'context' })}
      onTextSearchPress={() => setActiveOverlay({ kind: 'barcodeTextSearch' })}
      showTextSearch={shouldShowBarcodeTextSearch}
      collectsMealPhotos={meal.collectsPhotos}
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
  // Switching modes while adding photos to a meal draft would orphan the draft.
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
        // Keep persistent photo errors and barcode notices in the same in-flow slot.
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
        {/* Optical transfer offer — the receive screen must live inside this modal's tree. */}
        {opticalOffer.receiver}

        {/* Detailed meal flow: the photos so far and their optional details. */}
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

        {/* Context Modal */}
        {activeOverlay?.kind === 'context' ? (
          <AINutritionTrackingContextModal
            visible={true}
            onClose={() => setActiveOverlay(null)}
            onApply={meal.applyNote}
            initialDescription={meal.typedNote.description}
            initialTags={meal.typedNote.tags}
            onDraftChange={meal.setTypedNote}
          />
        ) : null}

        {/* Barcode Text Search Sheet */}
        {activeOverlay?.kind === 'barcodeTextSearch' ? (
          <BarcodeTextSearchSheet
            visible={true}
            value={barcodeTextSearchValue}
            onChangeText={setBarcodeTextSearchValue}
            onClose={() => setActiveOverlay(null)}
            onSubmit={handleBarcodeTextSearchSubmit}
          />
        ) : null}

        {/* Food Details Modal */}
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

        {/* Food Not Found Modal */}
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

        {/* Add Food Modal */}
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

        {/* New Custom Food Modal */}
        {activeOverlay?.kind === 'newCustomFood' ? (
          <CreateCustomFoodModal
            visible={true}
            trackFoodAfterSave={true}
            onClose={handleNewCustomFoodClose}
            isAiEnabled={isAiEnabled}
          />
        ) : null}

        {/* Food Search Modal */}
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

        {/* Log Meal Modal */}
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
      </SmartCameraShell>
      {showConfetti ? <ConfettiOverlay pose="eating" /> : null}
    </>
  );
}
