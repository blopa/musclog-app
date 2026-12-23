import { PlusCircle, ScanLine } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import {
  type FoodDetailsNutritionSectionMode,
  FoodNutritionSectionCard,
} from '@/components/cards/FoodNutritionSectionCard';
import { FoodSourceCredit } from '@/components/FoodSourceCredit';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { Button } from '@/components/theme/Button';
import type { MicrosData } from '@/database/models';
import type Food from '@/database/models/Food';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';
import { useAlternateBarcodeSource } from '@/hooks/useAlternateBarcodeSource';
import { useFoodProductDetails } from '@/hooks/useFoodProductDetails';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import { isSuccessFoodDetailProductState } from '@/types/guards/openFoodFacts';
import {
  areCoreMacrosEffectivelyZero,
  EMPTY_PRODUCT_NUTRITION,
  getExternalProductDisplayQuality,
  getProductBarcodeFromSearchProduct,
  inferBarcodeNutritionSource,
  microsFromNutrition,
  parseProductNutritionPer100g,
  parseServingSizeFromProduct,
} from '@/utils/externalFoodProduct';
import { type FoodAmountValue, sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { applyDisplayQualityToFoodRecord } from '@/utils/foodDisplayQuality';
import type { FoodEditSource, FoodEditUpdates } from '@/utils/foodEditForm';
import { handleError } from '@/utils/handleError';
import {
  applyInferredCaloriesFromMacrosIfNeeded,
  inferCaloriesFromMacrosPer100g,
  toFiniteMacro,
} from '@/utils/inferCaloriesFromMacros';
import { getProductName } from '@/utils/openFoodFactsMapper';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

import EditFoodModal from './EditFoodModal';
import { FoodNotFoundModal } from './FoodNotFoundModal';

type ScannedFoodDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  barcode: string;
  onAddFood?: (food: { food: Food } & FoodAmountValue) => void;
  onSearchAgain?: () => void;
  onCreateCustom?: () => void;
};

export function ScannedFoodDetailsModal({
  visible,
  onClose,
  barcode,
  onAddFood,
  onSearchAgain,
  onCreateCustom,
}: ScannedFoodDetailsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { intuitiveEatingMode, alwaysAllowFoodEditing } = useSettings();
  const [amountValue, setAmountValue] = useSubModalState<FoodAmountValue>(visible, { amount: 100 });
  const amount = amountValue.amount;
  const [localCanEdit, setLocalCanEdit] = useKeyedState(
    () => alwaysAllowFoodEditing,
    [alwaysAllowFoodEditing, visible]
  );

  const { data: productData, isLoading, isError, refetch } = useFoodProductDetails(barcode);

  const enableEditing = useCallback(() => setLocalCanEdit(true), [setLocalCanEdit]);

  const {
    refetchedProductDetails,
    isRefetchingSource,
    alternateSourceLookupFailed,
    tryAnotherSource: handleTryAnotherSource,
  } = useAlternateBarcodeSource({
    visible,
    barcode,
    productDetails: productData,
    errorContext: 'ScannedFoodDetailsModal.handleTryAnotherSource',
    onExhausted: enableEditing,
  });

  const effectiveProductDetails = refetchedProductDetails ?? productData;
  const currentSource = inferBarcodeNutritionSource(effectiveProductDetails, null);
  const mode: FoodDetailsNutritionSectionMode = 'externalProduct';
  const scaleFactor = amount / 100;

  const isScannedProductSuccess = Boolean(
    effectiveProductDetails &&
    (isSuccessFoodDetailProductState(effectiveProductDetails) ||
      (effectiveProductDetails as any)?.source === 'usda' ||
      (effectiveProductDetails as any)?.source === 'musclog')
  );

  const rawNutritionalData = useMemo(() => {
    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      const detailsSource =
        inferBarcodeNutritionSource(effectiveProductDetails, null) ?? 'openfood';
      return parseProductNutritionPer100g(detailsSource, effectiveProductDetails.product);
    }

    return { ...EMPTY_PRODUCT_NUTRITION };
  }, [effectiveProductDetails]);

  const baseNutritionalData = useMemo(
    () => applyInferredCaloriesFromMacrosIfNeeded(rawNutritionalData),
    [rawNutritionalData]
  );

  const baseMicrosPer100g = useMemo(
    (): MicrosData => microsFromNutrition(rawNutritionalData),
    [rawNutritionalData]
  );

  const inferredCaloriesPer100g = useMemo(
    () =>
      inferCaloriesFromMacrosPer100g(
        rawNutritionalData.protein,
        rawNutritionalData.carbs,
        rawNutritionalData.fat,
        rawNutritionalData.fiber,
        rawNutritionalData.alcohol
      ),
    [
      rawNutritionalData.protein,
      rawNutritionalData.carbs,
      rawNutritionalData.fat,
      rawNutritionalData.fiber,
      rawNutritionalData.alcohol,
    ]
  );

  const [isEditPopUpVisible, setIsEditPopUpVisible] = useSubModalVisibility(visible);
  const [editedOverrides, setEditedOverrides] = useSubModalState<EditedFoodOverrides | null>(
    visible,
    null
  );

  const handleAcceptInferredCalories = useCallback(() => {
    setEditedOverrides((prev) => ({
      ...prev,
      calories: roundToDecimalPlaces(inferredCaloriesPer100g, 2),
    }));
  }, [inferredCaloriesPer100g, setEditedOverrides]);

  const handleSaveDraft = useCallback(
    (updates: FoodEditUpdates) => {
      if (Object.keys(updates).length > 0) {
        setEditedOverrides((prev) => ({
          ...(prev ?? {}),
          ...updates,
        }));
      }
    },
    [setEditedOverrides]
  );

  const effectiveMicrosPer100g = useMemo(
    () => ({
      ...baseMicrosPer100g,
      ...(editedOverrides?.micros ?? {}),
    }),
    [baseMicrosPer100g, editedOverrides?.micros]
  );

  const showCaloriesTooLowWarning = useMemo(() => {
    const rawCal = toFiniteMacro(rawNutritionalData.calories);
    return (
      rawCal > 0 &&
      inferredCaloriesPer100g > 0 &&
      (rawCal < inferredCaloriesPer100g * 0.7 || rawCal > inferredCaloriesPer100g * 1.3) &&
      editedOverrides?.calories == null
    );
  }, [rawNutritionalData.calories, inferredCaloriesPer100g, editedOverrides?.calories]);

  const nutritionalData = useMemo(() => {
    const macroBase =
      editedOverrides &&
      (editedOverrides.calories != null ||
        editedOverrides.protein != null ||
        editedOverrides.carbs != null ||
        editedOverrides.fat != null ||
        editedOverrides.fiber != null)
        ? {
            ...baseNutritionalData,
            calories: editedOverrides.calories ?? baseNutritionalData.calories,
            protein: editedOverrides.protein ?? baseNutritionalData.protein,
            carbs: editedOverrides.carbs ?? baseNutritionalData.carbs,
            fat: editedOverrides.fat ?? baseNutritionalData.fat,
            fiber: editedOverrides.fiber ?? baseNutritionalData.fiber,
          }
        : baseNutritionalData;

    const pickMicro = (key: 'sugar' | 'saturatedFat' | 'sodium') => {
      const v = effectiveMicrosPer100g[key];
      return typeof v === 'number' && Number.isFinite(v) ? v : (macroBase as any)[key];
    };

    const pickMicro2 = (key: 'alcohol' | 'potassium' | 'magnesium' | 'zinc') => {
      const v = effectiveMicrosPer100g[key];
      return typeof v === 'number' && Number.isFinite(v) ? v : ((macroBase as any)[key] ?? 0);
    };

    return {
      ...macroBase,
      sugar: pickMicro('sugar'),
      saturatedFat: pickMicro('saturatedFat'),
      sodium: pickMicro('sodium'),
      alcohol: pickMicro2('alcohol'),
      potassium: pickMicro2('potassium'),
      magnesium: pickMicro2('magnesium'),
      zinc: pickMicro2('zinc'),
    };
  }, [baseNutritionalData, editedOverrides, effectiveMicrosPer100g]);

  const hasAllZeroMacros = useMemo(() => {
    if (refetchedProductDetails || isLoading || !effectiveProductDetails) {
      return false;
    }

    return areCoreMacrosEffectivelyZero(baseNutritionalData);
  }, [refetchedProductDetails, isLoading, effectiveProductDetails, baseNutritionalData]);

  const hasNoNutrition = useMemo(() => {
    if (currentSource !== 'openfood' || !isSuccessFoodDetailProductState(effectiveProductDetails)) {
      return false;
    }

    const product = effectiveProductDetails.product;
    return (
      product.no_nutrition_data === 'on' ||
      product.no_nutrition_data === '1' ||
      !product.nutriments ||
      Object.keys(product.nutriments).length === 0
    );
  }, [currentSource, effectiveProductDetails]);

  const currentName = useMemo(() => {
    if (editedOverrides?.name?.trim()) {
      return editedOverrides.name.trim();
    }

    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      return getProductName(effectiveProductDetails);
    }

    if ((effectiveProductDetails as any)?.source === 'musclog') {
      return (effectiveProductDetails as any).product?.name || t('food.unknownFood');
    }

    if ((effectiveProductDetails as any)?.source === 'usda') {
      return (effectiveProductDetails as any).product?.description || t('food.unknownFood');
    }

    return t('food.unknownFood');
  }, [editedOverrides, effectiveProductDetails, t]);

  const getCurrentBrand = useCallback(() => {
    if (editedOverrides?.brand !== undefined) {
      return editedOverrides.brand?.trim() || '';
    }

    if ((effectiveProductDetails as any)?.source === 'musclog') {
      return (effectiveProductDetails as any).product?.brand || '';
    }

    if ((effectiveProductDetails as any)?.source === 'usda') {
      const product = (effectiveProductDetails as any).product;
      return product?.brandOwner || product?.brandName || '';
    }

    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      return effectiveProductDetails.product?.brands || '';
    }

    return '';
  }, [editedOverrides, effectiveProductDetails]);

  const getCurrentCategory = useCallback(() => {
    const hasBrandOverride = editedOverrides?.brand !== undefined;
    const overrideBrand = editedOverrides?.brand?.trim() ?? '';

    if ((effectiveProductDetails as any)?.source === 'musclog') {
      return (
        (hasBrandOverride ? overrideBrand : (effectiveProductDetails as any).product?.brand) ||
        t('food.generic')
      );
    }

    if ((effectiveProductDetails as any)?.source === 'usda') {
      const product = (effectiveProductDetails as any).product;
      const brand = hasBrandOverride ? overrideBrand : product?.brandOwner || product?.brandName;
      const category = product?.foodCategory || product?.dataType;
      if (brand && category) {
        return t('common.joinBullet', { first: brand, second: category });
      }

      return brand || category || t('food.generic');
    }

    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      const product = effectiveProductDetails.product;
      const brand = hasBrandOverride ? overrideBrand : product?.brands;
      const categories = product?.categories;
      if (brand && categories) {
        return t('common.joinBullet', { first: brand, second: categories });
      }

      return brand || categories || t('food.generic');
    }

    return (hasBrandOverride ? overrideBrand : '') || t('food.generic');
  }, [editedOverrides, effectiveProductDetails, t]);

  const currentDescription = useMemo(() => {
    if (editedOverrides?.description !== undefined) {
      return editedOverrides.description?.trim() ?? '';
    }

    if ((effectiveProductDetails as any)?.source === 'musclog') {
      return (effectiveProductDetails as any).product?.description || '';
    }

    if ((effectiveProductDetails as any)?.source === 'usda') {
      return (effectiveProductDetails as any).product?.ingredients || '';
    }

    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      return (effectiveProductDetails.product as any)?.ingredients_text || '';
    }

    return '';
  }, [editedOverrides, effectiveProductDetails]);

  const parsedProductServingSize = useMemo(() => {
    if (!isScannedProductSuccess) {
      return undefined;
    }

    const product = (effectiveProductDetails as any)?.product;
    return parseServingSizeFromProduct(product);
  }, [effectiveProductDetails, isScannedProductSuccess]);

  const parsedProductMeasures = useMemo(() => {
    if ((effectiveProductDetails as any)?.source !== 'usda') {
      return undefined;
    }

    const product = (effectiveProductDetails as any).product;
    const result: { name: string; gramWeight: number }[] = [];
    const measures: { disseminationText?: string; gramWeight?: number }[] =
      product?.foodMeasures ?? product?._raw?.foodMeasures ?? [];
    for (const m of measures) {
      if (m.gramWeight && m.gramWeight > 0 && m.disseminationText) {
        result.push({ name: m.disseminationText, gramWeight: m.gramWeight });
      }
    }

    const portions: { gramWeight?: number; portionDescription?: string; modifier?: string }[] =
      product?.foodPortions ?? [];
    for (const p of portions) {
      if (!p.gramWeight || p.gramWeight <= 0) {
        continue;
      }

      const name = p.portionDescription || p.modifier;
      if (!name) {
        continue;
      }

      if (!result.some((r) => r.gramWeight === p.gramWeight)) {
        result.push({ name, gramWeight: p.gramWeight });
      }
    }

    return result.length > 0 ? result : undefined;
  }, [effectiveProductDetails]);

  const nutritionQuality = useMemo(
    () =>
      isScannedProductSuccess
        ? getExternalProductDisplayQuality(currentSource, effectiveProductDetails)
        : undefined,
    [currentSource, effectiveProductDetails, isScannedProductSuccess]
  );

  const scaledFood = useMemo(
    () => ({
      name: currentName,
      category: getCurrentCategory(),
      calories: roundToDecimalPlaces(nutritionalData.calories * scaleFactor),
      protein: roundToDecimalPlaces(nutritionalData.protein * scaleFactor),
      carbs: roundToDecimalPlaces(nutritionalData.carbs * scaleFactor),
      fat: roundToDecimalPlaces(nutritionalData.fat * scaleFactor),
      source: currentSource ?? undefined,
    }),
    [
      currentName,
      getCurrentCategory,
      nutritionalData.calories,
      nutritionalData.protein,
      nutritionalData.carbs,
      nutritionalData.fat,
      scaleFactor,
      currentSource,
    ]
  );

  const currentBarcode = useMemo(() => {
    if (editedOverrides?.barcode !== undefined) {
      return editedOverrides.barcode?.trim() || undefined;
    }

    const productCode = getProductBarcodeFromSearchProduct(
      (effectiveProductDetails as any)?.product
    );
    return barcode || productCode || undefined;
  }, [editedOverrides, effectiveProductDetails, barcode]);

  const currentImageUrl = useMemo(() => {
    if (editedOverrides?.imageUrl !== undefined) {
      return editedOverrides.imageUrl?.trim() || undefined;
    }

    return (effectiveProductDetails as any)?.product?.image_url || undefined;
  }, [editedOverrides, effectiveProductDetails]);

  const currentIsFavorite = editedOverrides?.isFavorite ?? false;

  const editSource = useMemo<FoodEditSource>(
    () => ({
      name: currentName,
      brand: getCurrentBrand() || undefined,
      description: currentDescription || undefined,
      barcode: currentBarcode,
      imageUrl: currentImageUrl,
      isFavorite: currentIsFavorite,
      calories: nutritionalData.calories,
      protein: nutritionalData.protein,
      carbs: nutritionalData.carbs,
      fat: nutritionalData.fat,
      fiber: nutritionalData.fiber,
      micros: effectiveMicrosPer100g,
    }),
    [
      currentName,
      getCurrentBrand,
      currentDescription,
      currentBarcode,
      currentImageUrl,
      currentIsFavorite,
      nutritionalData.calories,
      nutritionalData.protein,
      nutritionalData.carbs,
      nutritionalData.fat,
      nutritionalData.fiber,
      effectiveMicrosPer100g,
    ]
  );

  const handleAddFood = useCallback(async () => {
    if (!isScannedProductSuccess) {
      return;
    }

    const saveBarcode =
      editedOverrides?.barcode !== undefined ? editedOverrides.barcode?.trim() || '' : barcode;
    const addedAmount: FoodAmountValue = {
      amount: amountValue.amount,
      ...sanitizeVolumeEntry(amountValue),
    };

    try {
      const existingFood = saveBarcode ? await FoodService.getFoodByBarcode(saveBarcode) : null;
      if (existingFood) {
        if (editedOverrides || refetchedProductDetails) {
          await existingFood.update((record: any) => {
            record.name = currentName;
            record.barcode = saveBarcode;
            record.description = currentDescription;
            record.brand = getCurrentBrand();
            if (editedOverrides?.imageUrl !== undefined) {
              record.imageUrl = editedOverrides.imageUrl?.trim() || undefined;
            } else if (currentImageUrl) {
              record.imageUrl = currentImageUrl;
            }

            if (editedOverrides?.isFavorite !== undefined) {
              record.isFavorite = editedOverrides.isFavorite;
            }

            record.calories = nutritionalData.calories;
            record.protein = nutritionalData.protein;
            record.carbs = nutritionalData.carbs;
            record.fat = nutritionalData.fat;
            record.fiber = nutritionalData.fiber;
            record.micros = effectiveMicrosPer100g;
            if (currentSource) {
              record.source = currentSource;
            }

            applyDisplayQualityToFoodRecord(record, nutritionQuality);
          });
        }

        onAddFood?.({ food: existingFood, ...addedAmount });
        onClose();
        return;
      }

      const newFood = await FoodMealTrackingActionService.createFoodFromExternalProduct({
        productDetails: productData,
        refetchedProductDetails,
        barcode,
        matchedPortion: null,
        nutrition: {
          nutritionalData,
          effectiveMicrosPer100g,
          editedOverrides,
        },
        isFavorite: currentIsFavorite,
      });

      onAddFood?.({ food: newFood, ...addedAmount });
      onClose();
    } catch (saveError) {
      handleError(saveError, 'ScannedFoodDetailsModal.handleAddFood', {
        showSnackbar: false,
      });
    }
  }, [
    isScannedProductSuccess,
    editedOverrides,
    barcode,
    amountValue,
    productData,
    refetchedProductDetails,
    currentName,
    currentDescription,
    getCurrentBrand,
    currentImageUrl,
    currentIsFavorite,
    nutritionalData,
    effectiveMicrosPer100g,
    currentSource,
    onAddFood,
    onClose,
    nutritionQuality,
  ]);

  if (!visible) {
    return null;
  }

  const didLookupFail = isError && !productData && !refetchedProductDetails;

  if (!isLoading && !didLookupFail && productData && !isScannedProductSuccess) {
    return (
      <FoodNotFoundModal
        visible={visible}
        onClose={onClose}
        onSearchAgain={onSearchAgain}
        onCreateCustom={onCreateCustom}
        isAiEnabled={false}
        searchLabel={t('food.addFoodItemToMeal.searchByName')}
        searchDescription={t('food.addFoodItemToMeal.searchByNameDesc')}
      />
    );
  }

  const renderMainContent = () => {
    if (isLoading && !refetchedProductDetails) {
      return (
        <View className="flex-1 items-center justify-center py-8">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          <Text
            style={{
              marginTop: theme.spacing.padding.md,
              fontSize: theme.typography.fontSize.sm,
              color: theme.colors.text.tertiary,
            }}
          >
            {t('common.loading')}
          </Text>
        </View>
      );
    }

    if (!isScannedProductSuccess) {
      return (
        <View className="flex-1 items-center justify-center py-8">
          <Text className="mb-4 text-center text-base text-text-secondary">
            {t('food.addFoodItemToMeal.lookupFailed')}
          </Text>
          <Button
            label={t('common.tryAgain')}
            variant="outline"
            size="sm"
            onPress={() => void refetch()}
          />
        </View>
      );
    }

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: theme.spacing.padding.lg }}
      >
        <FoodNutritionSectionCard
          food={scaledFood}
          canEdit={localCanEdit || hasNoNutrition}
          mode={mode}
          showIncompleteWarning={hasNoNutrition}
          onEditPress={() => setIsEditPopUpVisible(true)}
          nutritionalData={nutritionalData}
          servingSize={amount}
          isLoadingDetails={isLoading}
          onTryAnotherSource={
            hasAllZeroMacros && !alternateSourceLookupFailed ? handleTryAnotherSource : undefined
          }
          isRefetchingSource={isRefetchingSource}
          alternateSourceNotFound={alternateSourceLookupFailed ? hasAllZeroMacros : false}
          nutritionQuality={nutritionQuality}
          caloriesTooLowWarning={
            showCaloriesTooLowWarning
              ? {
                  inferredCalories: roundToDecimalPlaces(inferredCaloriesPer100g, 2),
                  onAccept: handleAcceptInferredCalories,
                }
              : undefined
          }
          intuitiveMode={intuitiveEatingMode}
        />
        <FoodSourceCredit source={currentSource} />

        <View pointerEvents="none" style={{ height: theme.spacing.padding.base }} />

        <FoodAmountInput
          basis="per_100g"
          foodName={currentName}
          value={amountValue}
          onChange={setAmountValue}
          productServingSize={parsedProductServingSize}
          productMeasures={parsedProductMeasures}
          showUnitSelector
          allowVolume
          framed
          testID="scanned-food-amount"
        />
      </ScrollView>
    );
  };

  return (
    <>
      <BottomPopUp
        visible={visible}
        onClose={onClose}
        title={t('food.addFoodItemToMeal.scannedFoodDetails')}
        subtitle={barcode}
        headerIcon={<ScanLine size={theme.iconSize.lg} color={theme.colors.accent.primary} />}
        footer={
          isScannedProductSuccess ? (
            <Button
              label={t('food.addFoodItemToMeal.addFoodToMeal')}
              variant="gradientCta"
              size="md"
              width="full"
              icon={PlusCircle}
              onPress={handleAddFood}
            />
          ) : null
        }
        maxHeight="88%"
      >
        {renderMainContent()}

        {isEditPopUpVisible ? (
          <EditFoodModal
            mode="draft"
            fields="full"
            visible={isEditPopUpVisible}
            food={editSource}
            servingBasis="per_100g"
            onClose={() => setIsEditPopUpVisible(false)}
            onSaveDraft={handleSaveDraft}
          />
        ) : null}
      </BottomPopUp>
    </>
  );
}
