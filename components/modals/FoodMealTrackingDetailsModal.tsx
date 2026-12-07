import {
  AlignLeft,
  BarChart,
  BookmarkPlus,
  Cookie,
  Droplet,
  Dumbbell,
  Edit3,
  Leaf,
  Pencil,
  PlusCircle,
  RefreshCcwDot,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { type AiOutputKind } from '@/components/ai/aiOutputNoticeCopy';
import { BarcodeInput } from '@/components/BarcodeInput';
import { BottomPopUp } from '@/components/BottomPopUp';
import {
  type FoodDetailsNutritionSectionMode,
  FoodNutritionSectionCard,
} from '@/components/cards/FoodNutritionSectionCard';
import { MealIngredient } from '@/components/cards/MealNutritionHighlightCard';
import { FilterTabs } from '@/components/FilterTabs';
import { FoodSourceCredit } from '@/components/FoodSourceCredit';
import { MacroInput } from '@/components/MacroInput';
import {
  micronutrientFormStringsFromMicros,
  MicronutrientsExpandableSection,
} from '@/components/MicronutrientsExpandableSection';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { Button } from '@/components/theme/Button';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import type { Units } from '@/constants/settings';
import { useSnackbar } from '@/context/SnackbarContext';
import type { DecryptedNutritionLogSnapshot, MealType, MicrosData } from '@/database/models';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import type { FoodMealTrackingActionTarget } from '@/database/services/FoodMealTrackingActionService';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import { useAlternateBarcodeSource } from '@/hooks/useAlternateBarcodeSource';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodEditForm } from '@/hooks/useFoodEditForm';
import { useFoodMealTrackingActions } from '@/hooks/useFoodMealTrackingActions';
import { useFoodProductDetails } from '@/hooks/useFoodProductDetails';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  isMappedNutriments,
  isSuccessFoodDetailProductState,
  isSuccessStatus,
} from '@/types/guards/openFoodFacts';
import {
  calendarDateFromRecordDay,
  localCalendarDayDate,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import {
  areCoreMacrosEffectivelyZero,
  EMPTY_PRODUCT_NUTRITION,
  getExternalProductDisplayQuality,
  getProductBarcodeFromSearchProduct,
  inferBarcodeNutritionSource,
  microsFromNutrition,
  parsePlainNutrimentsNutritionPer100g,
  parseProductNutritionPer100g,
  parseServingSizeFromProduct,
  type ProductNutritionPer100g,
} from '@/utils/externalFoodProduct';
import { type FoodAmountValue, sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { foodRecordDisplayQuality } from '@/utils/foodDisplayQuality';
import { parseVolumeUnit, type VolumeEntry } from '@/utils/foodVolume';
import { formatAppRoundedDecimal } from '@/utils/formatAppNumber';
import { formatDisplayGrams } from '@/utils/formatDisplayWeight';
import {
  applyInferredCaloriesFromMacrosIfNeeded,
  inferCaloriesFromMacrosPer100g,
  toFiniteMacro,
} from '@/utils/inferCaloriesFromMacros';
import { getDecimalSeparator } from '@/utils/localizedDecimalInput';
import { getNutrimentsWithFallback, mapOpenFoodFactsProduct } from '@/utils/openFoodFactsMapper';
import { getProductName } from '@/utils/productName';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { getMassUnitLabel } from '@/utils/unitConversion';
import { mapUSDAFoodToUnified, mapUSDANutritient } from '@/utils/usdaMapper';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FoodNotFoundModal } from './FoodNotFoundModal';
import { FullScreenModal } from './FullScreenModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';
import { useBarcodeCameraModal } from './useBarcodeCameraModal';

function computeMealScaleFactor(
  meal:
    | {
        resolvedNutritionBasis: 'per_recipe' | 'per_serving' | 'per_gram';
        recipeServingsCount?: number;
        servingGrams?: number;
      }
    | null
    | undefined,
  mealAmountGrams: number,
  effectiveMealAmountGrams: number,
  totalMealGrams: number
): number {
  if (!meal) {
    return 1;
  }

  const clamped = Math.max(0.01, mealAmountGrams);

  if (meal.resolvedNutritionBasis === 'per_serving') {
    return clamped / Math.max(1, meal.recipeServingsCount ?? 1);
  }

  if (meal.resolvedNutritionBasis === 'per_gram') {
    return totalMealGrams > 0
      ? (clamped * Math.max(1, meal.servingGrams ?? 1)) / totalMealGrams
      : 1;
  }

  return totalMealGrams > 0 ? Math.max(0.01, effectiveMealAmountGrams) / totalMealGrams : 1;
}

function formatTimezoneLabel(timezone?: string): string | undefined {
  return timezone ? `UTC${timezone}` : undefined;
}

type FoodDetailsModalProps = {
  visible: boolean;
  foodLog?: NutritionLog;
  onClose: () => void;
  barcode?: string | null;
  productFromSearch?: any;
  food?: Food | null;
  meal?: Meal | null;
  initialMealType?: MealType;
  initialDate?: Date;
  initialServingSize?: number;
  source?: 'openfood' | 'usda' | 'local' | 'ai' | 'foundation';
  onAddFood?: (data: { servingSize: number; meal: string; date: Date }) => void;
  onLogMeal?: (data: { meal: string; date: Date }) => void;
  onBarcodeLookupComplete?: () => void;
  onFoodTracked?: () => void;
  onNutritionLogTracked?: () => void;
  isAiEnabled?: boolean;
  canEdit?: boolean;
  aiOutputKind?: AiOutputKind;
};

export function FoodMealTrackingDetailsModal({
  visible,
  onClose,
  barcode,
  productFromSearch,
  food,
  meal,
  initialMealType,
  initialDate,
  initialServingSize,
  source: initialSource,
  onAddFood,
  onLogMeal,
  foodLog,
  onBarcodeLookupComplete,
  onFoodTracked,
  onNutritionLogTracked,
  isAiEnabled = true,
  canEdit = false,
  aiOutputKind,
}: FoodDetailsModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const locale = useMemo(
    () => i18n.resolvedLanguage ?? i18n.language,
    [i18n.resolvedLanguage, i18n.language]
  );
  const decimalSeparator = useMemo(() => getDecimalSeparator(locale), [locale]);
  const { energyUnit, unitLabel, toDisplay } = useEnergyUnit();
  const { showSnackbar } = useSnackbar();
  const { units, alwaysAllowFoodEditing, intuitiveEatingMode } = useSettings();
  const scrollViewRef = useRef<KeyboardAwareScrollViewRef>(null);

  const inferMealTypeFromTime = (): MealType => {
    const currentHour = new Date().getHours();

    if (currentHour >= 5 && currentHour < 11) {
      return 'breakfast';
    } else if (currentHour >= 11 && currentHour < 15) {
      return 'lunch';
    } else if (currentHour >= 15 && currentHour < 21) {
      return 'dinner';
    } else {
      return 'snack';
    }
  };

  const initialServingWhileOpen =
    visible && initialServingSize && !foodLog ? initialServingSize : null;
  const [servingSize, setServingSize] = useKeyedState<number>(
    (previous) => {
      if (previous !== undefined) {
        return initialServingWhileOpen ?? previous.value;
      }

      if (initialServingSize) {
        return initialServingSize;
      }

      if (productFromSearch) {
        return parseServingSizeFromProduct(productFromSearch) || 100;
      }

      return 100;
    },
    [initialServingWhileOpen]
  );

  const hasInitializedServingSizeRef = useRef(false);

  const [totalMealGrams, setTotalMealGrams] = useKeyedState<number>(
    (previous) => (previous === undefined || !meal ? 0 : previous.value),
    [meal]
  );
  const [mealAmountGrams, setMealAmountGrams] = useKeyedState<number>(
    (previous) => (previous === undefined || !meal ? 0 : previous.value),
    [meal]
  );
  const [selectedMeal, setSelectedMeal] = useKeyedState<MealType>(
    (previous) => {
      if (foodLog) {
        return foodLog.type || 'other';
      }

      return previous?.value ?? initialMealType ?? inferMealTypeFromTime();
    },
    [foodLog]
  );
  const initialDateWhileOpen = visible && initialDate && !foodLog ? initialDate : null;
  const [selectedDate, setSelectedDate] = useKeyedState<Date>(
    (previous) => {
      if (foodLog && foodLog !== previous?.deps[0]) {
        return calendarDateFromRecordDay(foodLog.date, foodLog.timezone);
      }

      if (initialDateWhileOpen && initialDateWhileOpen !== previous?.deps[1]) {
        return localCalendarDayDate(new Date(initialDateWhileOpen));
      }

      return (
        previous?.value ?? localCalendarDayDate(initialDate ? new Date(initialDate) : new Date())
      );
    },
    [foodLog, initialDateWhileOpen]
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [isTimePristine, setIsTimePristine] = useKeyedState<boolean>(
    (previous) => {
      if (previous === undefined) {
        return !foodLog;
      }

      if (!visible && previous.deps[1]) {
        return true;
      }

      if (foodLog && foodLog !== previous.deps[0]) {
        return false;
      }

      return previous.value;
    },
    [foodLog, visible]
  );
  const pristineDate = isTimePristine ? selectedDate : null;
  const [selectedTime, setSelectedTime] = useKeyedState<Date>(
    (previous) => {
      if (previous === undefined) {
        return foodLog ? wallClockDateInTimezone(foodLog.date, foodLog.timezone) : new Date();
      }

      if (!visible && previous.deps[1]) {
        return new Date();
      }

      if (foodLog && foodLog !== previous.deps[0]) {
        return wallClockDateInTimezone(foodLog.date, foodLog.timezone);
      }

      if (pristineDate && pristineDate !== previous.deps[2]) {
        return new Date();
      }

      return previous.value;
    },
    [foodLog, visible, pristineDate]
  );
  const [isTimePickerVisible, setIsTimePickerVisible] = useState(false);
  const [isFoodNotFoundModalVisible, setIsFoodNotFoundModalVisible] = useState(false);
  const hasDetailsSource = !!productFromSearch || !!meal || !!food || !!foodLog;
  const [isFoodDetailsModalVisible, setIsFoodDetailsModalVisible] = useKeyedState<boolean>(
    (previous) => hasDetailsSource || (previous?.value ?? false),
    [hasDetailsSource]
  );

  const [isFavorite, setIsFavorite] = useState(false);
  const [mealNutrients, setMealNutrients] = useKeyedState<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  } | null>((previous) => (previous === undefined || !meal ? null : previous.value), [meal]);
  const [mealIngredientLabels, setMealIngredientLabels] = useKeyedState<MealIngredient[]>(
    (previous) => (previous === undefined || !meal ? [] : previous.value),
    [meal]
  );

  const [isLoadingMealNutrients, setIsLoadingMealNutrients] = useState(false);
  const [foodLogDecrypted, setFoodLogDecrypted] =
    useKeyedState<DecryptedNutritionLogSnapshot | null>(
      (previous) => (previous === undefined || !foodLog ? null : previous.value),
      [foodLog]
    );
  const [servingUnitLabel, setServingUnitLabel] = useState<string>('');
  const [localFood, setLocalFood] = useKeyedState<Food | null>(
    () => null,
    [barcode, food, meal, productFromSearch]
  );
  const [hasCheckedLocalFood, setHasCheckedLocalFood] = useKeyedState<boolean>(
    () => false,
    [barcode, food, meal, productFromSearch]
  );
  const [matchedPortion, setMatchedPortion] = useKeyedState<FoodPortion | null>(
    () => null,
    [barcode, food, meal, productFromSearch, visible]
  );

  const getMode = (): FoodDetailsNutritionSectionMode => {
    if (meal) {
      return 'meal';
    }

    if (foodLog) {
      return 'foodLog';
    }

    if (food) {
      return 'food';
    }

    if (barcode || productFromSearch) {
      return 'externalProduct';
    }

    return null;
  };

  const mode = getMode();
  const resolvedFoodServingMode = foodLog
    ? foodLogDecrypted?.snapshotBasis === 'per_serving'
    : food?.resolvedNutritionBasis === 'per_serving' ||
      localFood?.resolvedNutritionBasis === 'per_serving';
  const resolvedMealServingMode =
    meal?.resolvedNutritionBasis === 'per_serving' || meal?.resolvedNutritionBasis === 'per_gram';

  const volumeFood = mode === 'meal' || resolvedFoodServingMode ? null : (food ?? localFood);
  const [volumeEntry, setVolumeEntry] = useKeyedState<VolumeEntry | null>(() => {
    const entry = sanitizeVolumeEntry({
      enteredUnit: parseVolumeUnit(foodLog?.enteredUnit),
      enteredAmount: foodLog?.enteredAmount,
    });

    return entry.enteredUnit ? entry : null;
  }, [foodLog]);
  const handleAmountEntryChange = useCallback(
    (next: FoodAmountValue) => {
      setServingSize(next.amount);
      setVolumeEntry({
        enteredUnit: next.enteredUnit,
        enteredAmount: next.enteredAmount,
        gramsPerMl: next.gramsPerMl,
      });
    },
    [setServingSize, setVolumeEntry]
  );

  const allowsEditing = alwaysAllowFoodEditing && mode !== 'meal' ? true : canEdit;
  const [localCanEdit, setLocalCanEdit] = useKeyedState<boolean>(
    () => allowsEditing,
    [canEdit, alwaysAllowFoodEditing, mode, visible]
  );

  useEffect(() => {
    const checkLocalFood = async () => {
      if (barcode && !food && !meal && !productFromSearch) {
        try {
          const foundFood = await FoodService.getFoodByBarcode(barcode);
          if (foundFood) {
            setLocalFood(foundFood);
            onBarcodeLookupComplete?.();
          }
        } catch (error) {
          console.error('Error checking local food by barcode:', error);
        }
      } else {
        setLocalFood(null);
      }

      setHasCheckedLocalFood(true);
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    checkLocalFood();
  }, [
    barcode,
    food,
    meal,
    productFromSearch,
    onBarcodeLookupComplete,
    setHasCheckedLocalFood,
    setLocalFood,
  ]);

  const barcodeForHook =
    barcode &&
    !food &&
    !meal &&
    !productFromSearch &&
    (!localFood || !localFood.name?.trim()) &&
    hasCheckedLocalFood
      ? barcode
      : null;

  const usdaIdForHook =
    !barcode &&
    !food &&
    !meal &&
    productFromSearch?.fdcId &&
    !localFood &&
    (productFromSearch?.source === 'usda' || initialSource === 'usda')
      ? productFromSearch.fdcId
      : null;

  const {
    data: productDetails,
    isLoading: isLoadingDetails,
    isLoadingError: didDetailsLookupFail,
  } = useFoodProductDetails(barcodeForHook, usdaIdForHook);

  const enableEditing = useCallback(() => setLocalCanEdit(true), [setLocalCanEdit]);

  const {
    refetchedProductDetails,
    isRefetchingSource,
    alternateSourceLookupFailed,
    tryAnotherSource: handleTryAnotherSource,
  } = useAlternateBarcodeSource({
    visible,
    barcode,
    productDetails,
    productFromSearch,
    errorContext: 'FoodMealTrackingDetailsModal.handleTryAnotherSource',
    onExhausted: enableEditing,
  });

  const hasNoNutrition = useMemo(() => {
    const isOpenfoodSource =
      productFromSearch?.source === 'openfood' ||
      (isSuccessFoodDetailProductState(productDetails) &&
        (productDetails as any).source !== 'usda' &&
        (productDetails as any).source !== 'musclog');

    if (!isOpenfoodSource) {
      return false;
    }

    const product = isSuccessFoodDetailProductState(productDetails)
      ? productDetails.product
      : productFromSearch;

    if (!product) {
      return false;
    }

    return (
      product.no_nutrition_data === 'on' ||
      product.no_nutrition_data === '1' ||
      !product.nutriments ||
      Object.keys(product.nutriments).length === 0
    );
  }, [productFromSearch, productDetails]);

  const generatePortionName = useCallback(
    (servingSizeGrams: number, unitsParam: Units): string => {
      const amount = formatDisplayGrams(locale, unitsParam, servingSizeGrams);
      const unitLabel = getMassUnitLabel(unitsParam);
      return `${amount}${unitLabel}`;
    },
    [locale]
  );

  const matchServingSizeToPortion = useCallback(
    async (servingSizeGrams: number) => {
      try {
        const allPortions = await FoodPortionService.getAllPortions();

        const exactMatch = allPortions.find((p) => p.gramWeight === servingSizeGrams);
        if (exactMatch) {
          return exactMatch;
        }

        const closeMatch = allPortions.find(
          (p) => p.gramWeight != null && Math.abs(p.gramWeight - servingSizeGrams) <= 5
        );
        if (closeMatch) {
          return closeMatch;
        }

        const portionName = generatePortionName(servingSizeGrams, units);

        const newPortion = await FoodPortionService.createFoodPortion(
          portionName,
          servingSizeGrams,
          undefined,
          'custom',
          { kind: 'mass', scope: 'private' }
        );

        return newPortion;
      } catch (error) {
        console.warn('Error matching serving size to portion:', error);
        return null;
      }
    },
    [generatePortionName, units]
  );

  const getDefaultServingSize = useCallback(async () => {
    const productData = isSuccessFoodDetailProductState(productDetails)
      ? productDetails.product
      : productFromSearch;

    const servingSizeGrams = parseServingSizeFromProduct(productData) || 100;

    if (!food && !localFood && (productFromSearch || productDetails)) {
      const portion = await matchServingSizeToPortion(servingSizeGrams);
      setMatchedPortion(portion);
    }

    return servingSizeGrams;
  }, [
    productDetails,
    productFromSearch,
    food,
    localFood,
    matchServingSizeToPortion,
    setMatchedPortion,
  ]);

  useEffect(() => {
    const resolveVisibility = () => {
      if (meal) {
        setIsFoodDetailsModalVisible(true);
        setIsFavorite(meal.isFavorite);
        return;
      }

      if (food) {
        setIsFoodDetailsModalVisible(true);
        return;
      }

      if (localFood) {
        setIsFoodDetailsModalVisible(true);
        setIsFavorite(localFood.isFavorite);
        return;
      }

      const nutriments = productFromSearch ? getNutrimentsWithFallback(productFromSearch) : null;
      const isUSDASearchResult = productFromSearch?.source === 'usda';

      if (getProductName(productFromSearch).found && (nutriments || isUSDASearchResult)) {
        setIsFoodDetailsModalVisible(true);
        onBarcodeLookupComplete?.();
        return;
      }

      if (productDetails || didDetailsLookupFail) {
        if (!isSuccessStatus(productDetails?.status) && !productFromSearch && !food && !meal) {
          setIsFoodNotFoundModalVisible(true);
        } else if (isSuccessStatus(productDetails?.status)) {
          setIsFoodDetailsModalVisible(true);
        }

        onBarcodeLookupComplete?.();
      }
    };

    // eslint-disable-next-line local/no-set-state-in-effect-wrapper, react-you-might-not-need-an-effect/no-derived-state -- reacts to barcode lookups arriving and reports via onBarcodeLookupComplete, which must run after commit
    resolveVisibility();
  }, [
    productDetails,
    didDetailsLookupFail,
    productFromSearch,
    food,
    localFood,
    meal,
    getDefaultServingSize,
    onBarcodeLookupComplete,
    initialServingSize,
    setIsFoodDetailsModalVisible,
  ]);

  useEffect(() => {
    if (!meal) {
      return;
    }

    const loadMealNutrients = async () => {
      setIsLoadingMealNutrients(true);
      try {
        const [nutrients, resolved] = await Promise.all([
          meal.getTotalNutrients(),
          MealService.resolveMeal(meal.id),
        ]);

        setMealNutrients({
          calories: roundToDecimalPlaces(nutrients.calories),
          protein: roundToDecimalPlaces(nutrients.protein),
          carbs: roundToDecimalPlaces(nutrients.carbs),
          fat: roundToDecimalPlaces(nutrients.fat),
          fiber: roundToDecimalPlaces(nutrients.fiber),
        });

        if (resolved) {
          const rawGrams = resolved.rawGrams;
          const [foodLabels, subrecipeLabels] = await Promise.all([
            Promise.all(
              resolved.foodRows.map(async (mf): Promise<MealIngredient> => {
                const [gramWeight, mfNutrients] = await Promise.all([
                  mf.getReferenceGramWeight(),
                  mf.getNutrients(),
                ]);

                let ingredientName = t('food.unknownFood');
                try {
                  const ingredientFood = await mf.food;
                  if (ingredientFood?.name?.trim()) {
                    ingredientName = ingredientFood.name.trim();
                  }
                } catch (error) {
                  console.warn('Error loading meal ingredient food:', error);
                }

                return {
                  name: ingredientName,
                  grams: roundToDecimalPlaces(gramWeight),
                  kcal: roundToDecimalPlaces(mfNutrients.calories),
                  protein: roundToDecimalPlaces(mfNutrients.protein),
                  carbs: roundToDecimalPlaces(mfNutrients.carbs),
                  fat: roundToDecimalPlaces(mfNutrients.fat),
                };
              })
            ),
            Promise.all(
              resolved.subrecipeRows.map(async (row): Promise<MealIngredient> => {
                const summary = await MealService.getSubrecipeSummary(row);
                return {
                  name: t('food.recipe.ingredientName', {
                    name: summary.meal?.name?.trim() || t('food.recipe.deletedName'),
                  }),
                  grams: roundToDecimalPlaces(row.amountG),
                  kcal: roundToDecimalPlaces(summary.nutrients.calories),
                  protein: roundToDecimalPlaces(summary.nutrients.protein),
                  carbs: roundToDecimalPlaces(summary.nutrients.carbs),
                  fat: roundToDecimalPlaces(summary.nutrients.fat),
                };
              })
            ),
          ]);

          setMealIngredientLabels([...foodLabels, ...subrecipeLabels]);
          const referenceGrams = Math.round(meal.preparedWeightGrams ?? rawGrams);
          setTotalMealGrams(referenceGrams);
          if (meal.resolvedNutritionBasis === 'per_recipe') {
            setMealAmountGrams(referenceGrams > 0 ? referenceGrams : 100);
          } else {
            setMealAmountGrams(1);
          }
        } else {
          setMealIngredientLabels([]);
          setTotalMealGrams(0);
          setMealAmountGrams(meal.resolvedNutritionBasis === 'per_recipe' ? 100 : 1);
        }
      } catch (error) {
        console.error('Error loading meal nutrients:', error);
        setMealNutrients({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
        setMealIngredientLabels([]);
        setTotalMealGrams(0);
        setMealAmountGrams(meal.resolvedNutritionBasis === 'per_recipe' ? 100 : 1);
      } finally {
        setIsLoadingMealNutrients(false);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    loadMealNutrients();
  }, [
    locale,
    meal,
    setMealAmountGrams,
    setMealIngredientLabels,
    setMealNutrients,
    setTotalMealGrams,
    t,
    units,
  ]);

  useEffect(() => {
    if (!foodLog) {
      return;
    }

    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    foodLog.getDecryptedSnapshot().then((snap: DecryptedNutritionLogSnapshot) => {
      if (!cancelled) {
        setFoodLogDecrypted(snap);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [foodLog, setFoodLogDecrypted]);

  const getNutritionalData = useCallback((): ProductNutritionPer100g => {
    if (meal && mealNutrients) {
      return {
        ...EMPTY_PRODUCT_NUTRITION,
        calories: mealNutrients.calories,
        protein: mealNutrients.protein,
        carbs: mealNutrients.carbs,
        fat: mealNutrients.fat,
        fiber: mealNutrients.fiber,
      };
    }

    const hasSnapshot =
      foodLogDecrypted &&
      typeof foodLogDecrypted.loggedCalories === 'number' &&
      !Number.isNaN(foodLogDecrypted.loggedCalories);
    if (foodLog && !food && hasSnapshot && foodLogDecrypted) {
      return {
        calories: foodLogDecrypted.loggedCalories ?? 0,
        protein: foodLogDecrypted.loggedProtein ?? 0,
        carbs: foodLogDecrypted.loggedCarbs ?? 0,
        fat: foodLogDecrypted.loggedFat ?? 0,
        fiber: foodLogDecrypted.loggedFiber ?? 0,
        sugar: foodLogDecrypted.loggedMicros?.sugar ?? 0,
        saturatedFat: foodLogDecrypted.loggedMicros?.saturatedFat ?? 0,
        sodium: foodLogDecrypted.loggedMicros?.sodium ?? 0,
        alcohol: foodLogDecrypted.loggedMicros?.alcohol ?? 0,
        potassium: foodLogDecrypted.loggedMicros?.potassium ?? 0,
        magnesium: foodLogDecrypted.loggedMicros?.magnesium ?? 0,
        zinc: foodLogDecrypted.loggedMicros?.zinc ?? 0,
      };
    }

    if (food || localFood) {
      const foodData = food || localFood;
      return {
        calories: foodData!.calories || 0,
        protein: foodData!.protein || 0,
        carbs: foodData!.carbs || 0,
        fat: foodData!.fat || 0,
        fiber: foodData!.fiber || 0,
        sugar: foodData!.micros?.sugar || 0,
        saturatedFat: foodData!.micros?.saturatedFat || 0,
        sodium: foodData!.micros?.sodium || 0,
        alcohol: foodData!.micros?.alcohol || 0,
        potassium: foodData!.micros?.potassium || 0,
        magnesium: foodData!.micros?.magnesium || 0,
        zinc: foodData!.micros?.zinc || 0,
      };
    }

    const effectiveProductDetails = refetchedProductDetails ?? productDetails;

    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      const detailsSource =
        inferBarcodeNutritionSource(effectiveProductDetails, null) ?? 'openfood';
      return parseProductNutritionPer100g(detailsSource, effectiveProductDetails.product);
    }

    if (productFromSearch && productFromSearch.source === 'usda') {
      const mappedProduct = mapUSDAFoodToUnified(productFromSearch as any);
      const nutrients = (productFromSearch as any).foodNutrients as any[];
      // USDA Branded foods report nutrients per serving, not per 100g. Normalize to per-100g
      // so that the modal's scaleFactor (servingSize / 100) produces correct values.
      const rawServingSize = (productFromSearch as any).servingSize;
      const isBranded = (productFromSearch as any).dataType === 'Branded';
      const normFactor =
        isBranded && rawServingSize && rawServingSize > 0 ? 100 / rawServingSize : 1;

      return {
        calories: (mappedProduct.calories ?? 0) * normFactor,
        protein: (mappedProduct.protein ?? 0) * normFactor,
        carbs: (mappedProduct.carbs ?? 0) * normFactor,
        fat: (mappedProduct.fat ?? 0) * normFactor,
        fiber: (mappedProduct.fiber ?? 0) * normFactor,
        sugar:
          (mapUSDANutritient(nutrients, '2000') ??
            mapUSDANutritient(nutrients, '269') ??
            mapUSDANutritient(nutrients, 'sugars') ??
            0) * normFactor,
        saturatedFat:
          (mapUSDANutritient(nutrients, '1258') ?? mapUSDANutritient(nutrients, '606') ?? 0) *
          normFactor,
        // Sodium is reported in MG by USDA; convert to grams for storage
        sodium:
          ((mapUSDANutritient(nutrients, '1093') ?? mapUSDANutritient(nutrients, '307') ?? 0) /
            1000) *
          normFactor,
        alcohol:
          (mapUSDANutritient(nutrients, '1018') ?? mapUSDANutritient(nutrients, '221') ?? 0) *
          normFactor,
        potassium:
          ((mapUSDANutritient(nutrients, '1092') ?? mapUSDANutritient(nutrients, '306') ?? 0) /
            1000) *
          normFactor,
        magnesium:
          ((mapUSDANutritient(nutrients, '1090') ?? mapUSDANutritient(nutrients, '304') ?? 0) /
            1000) *
          normFactor,
        zinc:
          ((mapUSDANutritient(nutrients, '1095') ?? mapUSDANutritient(nutrients, '309') ?? 0) /
            1000) *
          normFactor,
      };
    }

    if (productFromSearch && productFromSearch.source === 'openfood') {
      const mappedProduct = mapOpenFoodFactsProduct(productFromSearch);
      const nut = mappedProduct.nutriments;
      let sugar = 0,
        saturatedFat = 0,
        sodium = 0,
        alcohol = 0,
        potassium = 0,
        magnesium = 0,
        zinc = 0;
      if (isMappedNutriments(nut)) {
        sugar = nut.macronutrients?.sugars ?? 0;
        saturatedFat = nut.macronutrients?.saturatedFat ?? 0;
        sodium = nut.minerals?.sodium ?? nut.other?.salt ?? 0;
        alcohol = nut.macronutrients?.alcohol ?? 0;
        potassium = nut.minerals?.potassium ?? 0;
        magnesium = nut.minerals?.magnesium ?? 0;
        zinc = nut.minerals?.zinc ?? 0;
      }

      return {
        calories: mappedProduct.calories || 0,
        protein: mappedProduct.protein || 0,
        carbs: mappedProduct.carbs || 0,
        fat: mappedProduct.fat || 0,
        fiber: mappedProduct.fiber || 0,
        sugar,
        saturatedFat,
        sodium,
        alcohol,
        potassium,
        magnesium,
        zinc,
      };
    }

    if (productFromSearch) {
      const plainNutrition = parsePlainNutrimentsNutritionPer100g(productFromSearch);
      if (plainNutrition) {
        return plainNutrition;
      }
    }

    return {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      saturatedFat: 0,
      sodium: 0,
      alcohol: 0,
      potassium: 0,
      magnesium: 0,
      zinc: 0,
    };
  }, [
    productDetails,
    refetchedProductDetails,
    productFromSearch,
    food,
    localFood,
    foodLog,
    foodLogDecrypted,
    meal,
    mealNutrients,
  ]);

  const rawNutritionalData = getNutritionalData();
  const baseNutritionalData = applyInferredCaloriesFromMacrosIfNeeded(rawNutritionalData);

  const baseMicrosPer100g = useMemo((): MicrosData => {
    if (food || localFood) {
      return { ...((food || localFood)!.micros ?? {}) };
    }

    if (
      foodLog &&
      foodLogDecrypted?.loggedMicros &&
      Object.keys(foodLogDecrypted.loggedMicros).length > 0
    ) {
      return { ...foodLogDecrypted.loggedMicros };
    }

    return microsFromNutrition(rawNutritionalData);
  }, [food, localFood, foodLog, foodLogDecrypted, rawNutritionalData]);

  const inferredCaloriesPer100g = useMemo(() => {
    return inferCaloriesFromMacrosPer100g(
      rawNutritionalData.protein,
      rawNutritionalData.carbs,
      rawNutritionalData.fat,
      rawNutritionalData.fiber,
      rawNutritionalData.alcohol
    );
  }, [
    rawNutritionalData.protein,
    rawNutritionalData.carbs,
    rawNutritionalData.fat,
    rawNutritionalData.fiber,
    rawNutritionalData.alcohol,
  ]);

  const {
    editedOverrides,
    editForm,
    setEditForm,
    isEditPopUpVisible,
    editMicroOpen,
    setEditMicroOpen,
    openEditPopUp,
    closeEditPopUp,
    saveEditPopUp: handleSaveEditPopUp,
    acceptInferredCalories: handleAcceptInferredCalories,
    handleEditFormNumericChange,
  } = useFoodEditForm({ visible, decimalSeparator, energyUnit, inferredCaloriesPer100g });

  const { openScanner, scanner } = useBarcodeCameraModal(visible, (data) =>
    setEditForm((prev) => (prev ? { ...prev, barcode: data } : null))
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
      mode === 'externalProduct' &&
      rawCal > 0 &&
      inferredCaloriesPer100g > 0 &&
      (rawCal < inferredCaloriesPer100g * 0.7 || rawCal > inferredCaloriesPer100g * 1.3) &&
      editedOverrides?.calories == null
    );
  }, [rawNutritionalData.calories, inferredCaloriesPer100g, mode, editedOverrides]);

  const nutritionQuality = useMemo(() => {
    if (food || localFood) {
      return foodRecordDisplayQuality(food ?? localFood);
    }

    if (productFromSearch?.source === 'openfood') {
      return foodRecordDisplayQuality(mapOpenFoodFactsProduct(productFromSearch));
    }

    const effectiveDetails = refetchedProductDetails ?? productDetails;
    return getExternalProductDisplayQuality(
      inferBarcodeNutritionSource(effectiveDetails, null),
      effectiveDetails
    );
  }, [food, localFood, productFromSearch, productDetails, refetchedProductDetails]);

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
      return typeof v === 'number' && Number.isFinite(v) ? v : macroBase[key];
    };

    const pickMicro2 = (key: 'alcohol' | 'potassium' | 'magnesium' | 'zinc') => {
      const v = effectiveMicrosPer100g[key];
      return typeof v === 'number' && Number.isFinite(v) ? v : (macroBase[key] ?? 0);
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
    if (mode !== 'externalProduct' || refetchedProductDetails) {
      return false;
    }

    if (barcode && !hasCheckedLocalFood) {
      return false;
    }

    if (barcodeForHook && isLoadingDetails) {
      return false;
    }

    if (!areCoreMacrosEffectivelyZero(baseNutritionalData)) {
      return false;
    }

    const hasProductPayload =
      !!food ||
      !!localFood ||
      !!productFromSearch ||
      isSuccessFoodDetailProductState(productDetails) ||
      isSuccessFoodDetailProductState(refetchedProductDetails);

    if (!hasProductPayload) {
      return false;
    }

    return true;
  }, [
    mode,
    refetchedProductDetails,
    barcode,
    hasCheckedLocalFood,
    barcodeForHook,
    isLoadingDetails,
    baseNutritionalData,
    food,
    localFood,
    productFromSearch,
    productDetails,
  ]);

  const foodMealName = useMemo(() => {
    if (editedOverrides?.name != null && editedOverrides.name.trim() !== '') {
      return editedOverrides.name.trim();
    }

    if (meal) {
      return meal.name || t('meals.history.unknownMeal');
    }

    if (food) {
      return food.name || t('food.unknownFood');
    }

    if (localFood?.name?.trim()) {
      return localFood.name;
    }

    if (foodLogDecrypted?.loggedFoodName?.trim()) {
      return foodLogDecrypted.loggedFoodName.trim();
    }

    const effectiveProductDetails = refetchedProductDetails ?? productDetails;
    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      return getProductName(effectiveProductDetails).name;
    }

    if (productFromSearch) {
      return getProductName(productFromSearch).name;
    }

    return t('food.unknownFood');
  }, [
    editedOverrides,
    food,
    foodLogDecrypted,
    localFood,
    meal,
    productDetails,
    productFromSearch,
    refetchedProductDetails,
    t,
  ]);

  const getProductCategory = useCallback(() => {
    if (meal) {
      return meal.description || t('meals.customMeal');
    }

    if (food || localFood) {
      const foodData = food || localFood;
      return foodData!.brand || '';
    }

    if (foodLog && !food) {
      return '';
    }

    if (productFromSearch) {
      if (productFromSearch.source === 'usda') {
        const brand = productFromSearch.brandOwner || productFromSearch.brandName;
        const category = productFromSearch.foodCategory;
        if (brand && category) {
          return `${brand} • ${category}`;
        }

        return brand || category || '';
      }

      const brand = productFromSearch.brands;
      const categories = productFromSearch.categories;
      if (brand && categories) {
        return `${brand} • ${categories}`;
      }

      if (brand) {
        return brand;
      }

      if (categories) {
        return categories;
      }

      return '';
    }

    const effectiveProductDetails = refetchedProductDetails ?? productDetails;
    if (isSuccessFoodDetailProductState(effectiveProductDetails)) {
      const product = effectiveProductDetails.product;
      if ((effectiveProductDetails as any).source === 'musclog') {
        return (product as any).brand || '';
      }

      if ((effectiveProductDetails as any).source === 'usda') {
        const usdaBrand = (product as any).brandOwner || (product as any).brandName;
        const usdaCategory = (product as any).foodCategory;
        if (usdaBrand && usdaCategory) {
          return `${usdaBrand} • ${usdaCategory}`;
        }

        return usdaBrand || usdaCategory || '';
      }

      const product2 = effectiveProductDetails.product;
      const brand = product2.brands;
      const categories = product2.categories;

      if (brand && categories) {
        return `${brand} • ${categories}`;
      }

      if (brand) {
        return brand;
      }

      if (categories) {
        return categories;
      }
    }

    return '';
  }, [
    productDetails,
    refetchedProductDetails,
    productFromSearch,
    food,
    localFood,
    foodLog,
    meal,
    t,
  ]);

  useEffect(() => {
    if (hasInitializedServingSizeRef.current) {
      return;
    }

    if (productFromSearch || productDetails || food || localFood || foodLog) {
      const loadDefaultSize = async () => {
        if (foodLog) {
          try {
            const displayAmount = await foodLog.getDisplayAmount();
            if (typeof displayAmount.value === 'number' && !Number.isNaN(displayAmount.value)) {
              setServingSize(Math.round(displayAmount.value * 1000) / 1000);
              hasInitializedServingSizeRef.current = true;
            }
          } catch (e) {}
        } else if (food || localFood) {
          const targetFood = food || localFood;
          if (targetFood?.resolvedNutritionBasis === 'per_serving') {
            setServingSize(initialServingSize || 1);
          } else if (initialServingSize) {
            setServingSize(initialServingSize);
          } else {
            try {
              const defaultPortion = await targetFood?.getDefaultPortionAsync();
              if (defaultPortion?.gramWeight && defaultPortion.gramWeight > 0) {
                setServingSize(defaultPortion.gramWeight);
              } else {
                setServingSize(100);
              }
            } catch {
              setServingSize(100);
            }
          }

          hasInitializedServingSizeRef.current = true;
        } else {
          const defaultSize = await getDefaultServingSize();
          setServingSize(defaultSize);
          hasInitializedServingSizeRef.current = true;
        }
      };

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      loadDefaultSize();
    }
  }, [
    productFromSearch,
    productDetails,
    getDefaultServingSize,
    food,
    localFood,
    foodLog,
    initialServingSize,
    setServingSize,
  ]);

  const parsedProductServingSize = useMemo(() => {
    if (productFromSearch?.source === 'usda') {
      return undefined;
    }

    const servingStr = productFromSearch?.serving_size;
    if (!servingStr) {
      return undefined;
    }

    const match = String(servingStr).match(/\((\d+)\s*g\)/);
    if (match) {
      const g = parseInt(match[1], 10);
      if (g > 0) {
        return g;
      }
    }

    const num = String(servingStr).match(/(\d+)/);
    if (num) {
      const g = parseInt(num[1], 10);
      if (g > 0) {
        return g;
      }
    }

    return undefined;
  }, [productFromSearch?.source, productFromSearch?.serving_size]);

  const parsedProductMeasures = useMemo(() => {
    const result: { name: string; gramWeight: number }[] = [];

    // foodMeasures from search results (Survey FNDDS foods)
    if (productFromSearch?.source === 'usda') {
      const measures: { disseminationText?: string; gramWeight?: number }[] =
        (productFromSearch as any)._raw?.foodMeasures ?? [];
      for (const m of measures) {
        if (m.gramWeight && m.gramWeight > 0 && m.disseminationText) {
          result.push({ name: m.disseminationText, gramWeight: m.gramWeight });
        }
      }
    }

    // foodPortions from detailed food response (Foundation / Survey FNDDS)
    const detailProduct =
      (productDetails as any)?.source === 'usda' ? (productDetails as any).product : null;
    if (detailProduct?.foodPortions) {
      const portions: { gramWeight?: number; portionDescription?: string; modifier?: string }[] =
        detailProduct.foodPortions;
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
    }

    return result.length > 0 ? result : undefined;
  }, [productFromSearch, productDetails]);

  useEffect(() => {
    let cancelled = false;

    const loadServingUnit = async () => {
      if (
        meal?.resolvedNutritionBasis === 'per_serving' ||
        meal?.resolvedNutritionBasis === 'per_gram'
      ) {
        if (!cancelled) {
          setServingUnitLabel(meal.defaultPortionName || t('food.foodDetails.serving'));
        }

        return;
      }

      if (foodLog?.snapshotBasis === 'per_serving') {
        try {
          const portion = foodLog.portionId ? await foodLog.portion : null;
          if (!cancelled) {
            setServingUnitLabel(portion?.name || t('food.foodDetails.serving'));
          }
        } catch {
          if (!cancelled) {
            setServingUnitLabel(t('food.foodDetails.serving'));
          }
        }

        return;
      }

      const targetFood = food || localFood;
      if (targetFood?.resolvedNutritionBasis === 'per_serving') {
        try {
          const portion = await targetFood.getDefaultPortionAsync();
          if (!cancelled) {
            setServingUnitLabel(portion?.name || t('food.foodDetails.serving'));
          }
        } catch {
          if (!cancelled) {
            setServingUnitLabel(t('food.foodDetails.serving'));
          }
        }

        return;
      }

      if (!cancelled) {
        setServingUnitLabel(getMassUnitLabel(units));
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    loadServingUnit();
    return () => {
      cancelled = true;
    };
  }, [meal, foodLog, food, localFood, t, units]);

  const effectiveMealAmountGrams = Math.max(1, mealAmountGrams);
  const mealScaleFactor = computeMealScaleFactor(
    meal,
    mealAmountGrams,
    effectiveMealAmountGrams,
    totalMealGrams
  );

  const getScaledNutrition = useCallback(() => {
    if (meal && mealNutrients) {
      return {
        name: foodMealName,
        category: getProductCategory(),
        calories: roundToDecimalPlaces(mealNutrients.calories * mealScaleFactor),
        protein: roundToDecimalPlaces(mealNutrients.protein * mealScaleFactor),
        carbs: roundToDecimalPlaces(mealNutrients.carbs * mealScaleFactor),
        fat: roundToDecimalPlaces(mealNutrients.fat * mealScaleFactor),
      };
    }

    const scaleFactor = resolvedFoodServingMode ? servingSize : servingSize / 100;

    const effectiveProductDetails = refetchedProductDetails ?? productDetails;
    let dataSource: 'openfood' | 'usda' | 'local' | 'ai' | 'musclog' | undefined;
    if (food || localFood) {
      dataSource = 'local';
    } else if (initialSource === 'ai') {
      dataSource = 'ai';
    } else if ((effectiveProductDetails as any)?.source === 'musclog') {
      dataSource = 'musclog';
    } else if (
      (effectiveProductDetails as any)?.source === 'usda' ||
      productFromSearch?.source === 'usda' ||
      initialSource === 'usda'
    ) {
      dataSource = 'usda';
    } else if (
      effectiveProductDetails ||
      productFromSearch?.source === 'openfood' ||
      initialSource === 'openfood'
    ) {
      dataSource = 'openfood';
    }

    return {
      name: foodMealName,
      category: getProductCategory(),
      calories: roundToDecimalPlaces(nutritionalData.calories * scaleFactor),
      protein: roundToDecimalPlaces(nutritionalData.protein * scaleFactor),
      carbs: roundToDecimalPlaces(nutritionalData.carbs * scaleFactor),
      fat: roundToDecimalPlaces(nutritionalData.fat * scaleFactor),
      source: dataSource,
    };
  }, [
    meal,
    mealNutrients,
    servingSize,
    food,
    localFood,
    initialSource,
    productDetails,
    refetchedProductDetails,
    productFromSearch?.source,
    foodMealName,
    getProductCategory,
    nutritionalData.calories,
    nutritionalData.protein,
    nutritionalData.carbs,
    nutritionalData.fat,
    mealScaleFactor,
    resolvedFoodServingMode,
  ]);

  const scaledFood = getScaledNutrition();

  const mealTabs: { id: MealType; label: string }[] = [
    { id: 'breakfast', label: t('food.meals.breakfast') },
    { id: 'lunch', label: t('food.meals.lunch') },
    { id: 'dinner', label: t('food.meals.dinner') },
    { id: 'snack', label: t('food.meals.snacks') },
    { id: 'other', label: t('food.meals.other') },
  ];

  const handleOpenEditPopUp = useCallback(() => {
    const productCode = getProductBarcodeFromSearchProduct(productFromSearch);

    const currentBarcode =
      editedOverrides?.barcode ??
      food?.barcode ??
      localFood?.barcode ??
      barcode ??
      productCode ??
      '';

    const currentDescription =
      editedOverrides?.description ??
      food?.description ??
      (productFromSearch as any)?.ingredients_text ??
      (productFromSearch as any)?.ingredients ??
      '';

    openEditPopUp({
      name: foodMealName,
      barcode: currentBarcode,
      description: currentDescription,
      calories: formatAppRoundedDecimal(locale, toDisplay(nutritionalData.calories), 2),
      protein: formatAppRoundedDecimal(locale, nutritionalData.protein, 2),
      carbs: formatAppRoundedDecimal(locale, nutritionalData.carbs, 2),
      fat: formatAppRoundedDecimal(locale, nutritionalData.fat, 2),
      fiber: formatAppRoundedDecimal(locale, nutritionalData.fiber, 2),
      micronutrients: micronutrientFormStringsFromMicros(effectiveMicrosPer100g, locale),
    });
  }, [
    productFromSearch,
    editedOverrides?.barcode,
    editedOverrides?.description,
    food?.barcode,
    food?.description,
    localFood?.barcode,
    barcode,
    foodMealName,
    locale,
    toDisplay,
    nutritionalData.calories,
    nutritionalData.protein,
    nutritionalData.carbs,
    nutritionalData.fat,
    nutritionalData.fiber,
    effectiveMicrosPer100g,
    openEditPopUp,
  ]);

  const actionTarget = useMemo<FoodMealTrackingActionTarget>(() => {
    if (meal) {
      return { kind: 'meal', meal };
    }

    if (foodLog) {
      return { kind: 'foodLog', foodLog };
    }

    const existingFood = food ?? localFood;
    if (existingFood) {
      return {
        kind: 'existingFood',
        food: existingFood,
        localFood,
        productDetails,
        refetchedProductDetails,
      };
    }

    return {
      kind: 'externalProduct',
      productDetails,
      refetchedProductDetails,
      productFromSearch,
      barcode,
      matchedPortion,
    };
  }, [
    meal,
    foodLog,
    food,
    localFood,
    productDetails,
    refetchedProductDetails,
    productFromSearch,
    barcode,
    matchedPortion,
  ]);

  const { isAddingFood, handleAddFood } = useFoodMealTrackingActions({
    target: actionTarget,
    errorContext: 'FoodMealTrackingDetailsModal.handleAddFood',
    selection: {
      selectedDate,
      selectedTime,
      selectedMeal,
      servingSize,
      isFavorite,
      mealScaleFactor,
      resolvedFoodServingMode,
      volume: volumeFood && volumeEntry?.enteredUnit ? volumeEntry : undefined,
    },
    nutrition: {
      nutritionalData,
      effectiveMicrosPer100g,
      editedOverrides,
    },
    callbacks: {
      onAddFood,
      onLogMeal,
      onClose,
      onFoodTracked,
      onNutritionLogTracked,
    },
    feedback: {
      showSnackbar,
      t,
    },
  });

  const handleFoodNotFoundClose = useCallback(() => {
    setIsFoodNotFoundModalVisible(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!visible) {
      hasInitializedServingSizeRef.current = false;
    }
  }, [visible]);

  if (!visible) {
    return null;
  }

  if (isFoodNotFoundModalVisible) {
    return (
      <FoodNotFoundModal
        visible={isFoodNotFoundModalVisible}
        onClose={handleFoodNotFoundClose}
        onTryAiScan={handleFoodNotFoundClose}
        onSearchAgain={handleFoodNotFoundClose}
        onCreateCustom={handleFoodNotFoundClose}
        isAiEnabled={isAiEnabled}
      />
    );
  }

  const getActionLabel = (): string => {
    if (meal) {
      return t('meals.logMeal');
    }

    if (foodLog) {
      return t('food.foodDetails.updateFood');
    }

    return t('food.foodDetails.addFood');
  };

  const actionLabel = getActionLabel();

  return (
    <>
      <FullScreenModal
        visible={isFoodDetailsModalVisible}
        onClose={onClose}
        title={meal ? t('food.foodDetails.mealTitle') : t('food.foodDetails.foodTitle')}
        scrollable={true}
        scrollViewRef={scrollViewRef}
        headerRight={
          mode !== 'meal' ? (
            <Pressable
              onPress={() => setIsFavorite(!isFavorite)}
              className="flex-row items-center gap-1"
            >
              <BookmarkPlus
                size={theme.iconSize.sm}
                color={theme.colors.accent.primary}
                fill={isFavorite ? theme.colors.accent.primary : 'none'}
              />
              <Text className="text-sm font-medium text-accent-primary">
                {t('food.foodDetails.addFavorite')}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => setIsFavorite(!isFavorite)}
              className="flex-row items-center gap-1"
            >
              <BookmarkPlus
                size={theme.iconSize.sm}
                color={theme.colors.accent.primary}
                fill={isFavorite ? theme.colors.accent.primary : 'none'}
              />
              <Text className="text-sm font-medium text-accent-primary">
                {t('food.foodDetails.addFavorite')}
              </Text>
            </Pressable>
          )
        }
        footer={
          <View className="pb-6">
            <Button
              label={actionLabel}
              icon={foodLog ? RefreshCcwDot : PlusCircle}
              variant="gradientCta"
              size="sm"
              width="full"
              onPress={handleAddFood}
              disabled={
                isAddingFood ||
                (mode === 'meal' && mealAmountGrams < (resolvedMealServingMode ? 0.5 : 1)) ||
                (isLoadingDetails && (mode === 'externalProduct' || mode === null)) ||
                (isLoadingMealNutrients && mode === 'meal')
              }
              loading={isAddingFood}
            />
          </View>
        }
      >
        <View className="flex-1 px-4 pb-6">
          {aiOutputKind ? <AiOutputNotice kind={aiOutputKind} /> : null}
          <FoodNutritionSectionCard
            nutritionQuality={nutritionQuality}
            food={scaledFood}
            canEdit={localCanEdit || hasNoNutrition}
            mode={mode}
            showIncompleteWarning={hasNoNutrition}
            onEditPress={handleOpenEditPopUp}
            nutritionalData={nutritionalData}
            servingSize={servingSize}
            servingBasis={resolvedFoodServingMode ? 'per_serving' : 'per_100g'}
            isLoadingDetails={isLoadingDetails}
            onTryAnotherSource={
              hasAllZeroMacros && !alternateSourceLookupFailed ? handleTryAnotherSource : undefined
            }
            isRefetchingSource={isRefetchingSource}
            alternateSourceNotFound={alternateSourceLookupFailed ? hasAllZeroMacros : false}
            caloriesTooLowWarning={
              showCaloriesTooLowWarning
                ? {
                    inferredCalories: roundToDecimalPlaces(inferredCaloriesPer100g, 2),
                    onAccept: handleAcceptInferredCalories,
                  }
                : undefined
            }
            intuitiveMode={intuitiveEatingMode}
            ingredients={mode === 'meal' ? mealIngredientLabels : undefined}
          />
          <FoodSourceCredit
            source={
              (food ?? localFood)?.source ??
              productFromSearch?.source ??
              inferBarcodeNutritionSource(refetchedProductDetails ?? productDetails, null)
            }
          />

          <View className="mt-6 gap-6">
            {mode !== 'meal' ? (
              resolvedFoodServingMode ? (
                <View className="rounded-card border border-border-light bg-bg-card p-4">
                  <StepperInput
                    label={t('food.foodDetails.servings')}
                    value={servingSize}
                    step={0.5}
                    maxFractionDigits={2}
                    onIncrement={() => setServingSize((prev) => prev + 0.5)}
                    onDecrement={() => setServingSize((prev) => Math.max(0.5, prev - 0.5))}
                    onChangeValue={setServingSize}
                    unit={servingUnitLabel || t('food.foodDetails.serving')}
                  />
                </View>
              ) : (
                <View className="gap-3">
                  {volumeFood && volumeEntry ? (
                    <View className="rounded-card border border-border-light bg-bg-card p-4">
                      <FoodAmountInput
                        label={t('food.addFoodItemToMeal.amount')}
                        foodName={volumeFood.name ?? foodMealName}
                        basis="per_100g"
                        value={{ amount: servingSize, ...volumeEntry }}
                        foodGramsPerMl={volumeFood.gramsPerMl}
                        onChange={handleAmountEntryChange}
                        testID="food-details-amount"
                      />
                    </View>
                  ) : (
                    <ServingSizeSelector
                      value={servingSize}
                      onChange={setServingSize}
                      food={food || localFood || undefined}
                      productServingSize={parsedProductServingSize}
                      productMeasures={parsedProductMeasures}
                      showPortionSelector={Boolean(food || localFood)}
                    />
                  )}
                  {volumeFood ? (
                    <TextButton
                      label={
                        volumeEntry ? t('food.volume.usePortions') : t('food.volume.useVolume')
                      }
                      onPress={() => setVolumeEntry(volumeEntry ? null : {})}
                      testID="food-details-volume-toggle"
                    />
                  ) : null}
                </View>
              )
            ) : resolvedMealServingMode ? (
              <View className="rounded-card border border-border-light bg-bg-card p-4">
                <StepperInput
                  label={t('food.foodDetails.servings')}
                  value={mealAmountGrams}
                  step={0.5}
                  maxFractionDigits={2}
                  onIncrement={() => setMealAmountGrams((prev) => prev + 0.5)}
                  onDecrement={() => setMealAmountGrams((prev) => Math.max(0.5, prev - 0.5))}
                  onChangeValue={setMealAmountGrams}
                  unit={servingUnitLabel || t('food.foodDetails.serving')}
                />
              </View>
            ) : (
              <ServingSizeSelector
                value={mealAmountGrams}
                onChange={(v) => setMealAmountGrams(Math.round(v))}
                quickSizes={
                  totalMealGrams > 0
                    ? [
                        { label: '½×', value: Math.round(totalMealGrams * 0.5) },
                        { label: '1×', value: totalMealGrams },
                        { label: '1½×', value: Math.round(totalMealGrams * 1.5) },
                        { label: '2×', value: totalMealGrams * 2 },
                      ]
                    : []
                }
              />
            )}

            <View>
              <Text className="mb-3 text-xs font-semibold text-text-secondary">
                {t('food.foodDetails.meal')}
              </Text>
              <FilterTabs
                tabs={mealTabs}
                activeTab={selectedMeal}
                onTabChange={(tabId) => setSelectedMeal(tabId as MealType)}
                showContainer={false}
                scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
              />
            </View>

            <DatePickerInput
              selectedDate={selectedDate}
              onPress={() => setIsDatePickerVisible(true)}
              variant="default"
            />

            <TimePickerInput
              selectedTime={selectedTime}
              onPress={() => setIsTimePickerVisible(true)}
              variant="default"
              timezoneLabel={formatTimezoneLabel(foodLog?.timezone)}
            />
          </View>
        </View>

        {isDatePickerVisible ? (
          <DatePickerModal
            visible={isDatePickerVisible}
            onClose={() => setIsDatePickerVisible(false)}
            selectedDate={selectedDate}
            onDateSelect={(date) => {
              setSelectedDate(localCalendarDayDate(date));
              setIsDatePickerVisible(false);
            }}
          />
        ) : null}

        <TimePickerModal
          visible={isTimePickerVisible}
          onClose={() => setIsTimePickerVisible(false)}
          selectedTime={selectedTime}
          title={t('timePicker.selectTime')}
          onTimeSelect={(time) => {
            setSelectedTime(time);
            setIsTimePristine(false);
          }}
        />
        <BottomPopUp
          visible={isEditPopUpVisible ? editForm !== null : false}
          onClose={closeEditPopUp}
          title={t('food.foodDetails.editFoodInfo')}
          subtitle={t('food.foodDetails.editFoodInfoSubtitle')}
          headerIcon={
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.colors.status.purple20 }}
            >
              <Edit3 size={theme.iconSize.md} color={theme.colors.accent.primary} />
            </View>
          }
          footer={
            <Button
              label={t('common.save')}
              variant="gradientCta"
              size="sm"
              width="full"
              onPress={handleSaveEditPopUp}
            />
          }
        >
          {editForm ? (
            <View className="gap-5">
              <TextInput
                label={t('food.foodDetails.foodName')}
                value={editForm.name}
                onChangeText={(text) =>
                  setEditForm((prev) => (prev ? { ...prev, name: text } : null))
                }
                placeholder={t('food.foodDetails.foodNamePlaceholder')}
                icon={<Pencil size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
              />

              <BarcodeInput
                label={t('food.foodDetails.barcode')}
                value={editForm.barcode}
                onChangeText={(text) =>
                  setEditForm((prev) => (prev ? { ...prev, barcode: text } : null))
                }
                placeholder={t('food.foodDetails.barcodePlaceholder')}
                onScanPress={openScanner}
              />

              <TextInput
                label={t('food.foodDetails.description')}
                value={editForm.description}
                onChangeText={(text) =>
                  setEditForm((prev) => (prev ? { ...prev, description: text } : null))
                }
                placeholder={t('food.foodDetails.descriptionPlaceholder')}
                icon={<AlignLeft size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
                multiline
              />

              <View className="flex-row items-center gap-2">
                <BarChart size={theme.iconSize.lg} color={theme.colors.accent.primary} />
                <Text className="text-xl font-bold text-text-primary">
                  {t('food.newCustomFood.macronutrients')}
                </Text>
              </View>

              <Text className="text-xs font-semibold text-text-secondary">
                {t('food.foodDetails.macrosPer100g')}
              </Text>

              <MacroInput
                label={t('food.newCustomFood.calories')}
                value={editForm.calories}
                onChange={handleEditFormNumericChange('calories')}
                allowDecimals
                topRightElement={
                  <View
                    className="rounded-full px-2"
                    style={{
                      paddingVertical: theme.spacing.padding.xsHalf,
                      backgroundColor: theme.colors.accent.primary10,
                    }}
                  >
                    <Text className="text-xs font-medium text-accent-primary">{unitLabel}</Text>
                  </View>
                }
                variant="default"
                size="full"
              />

              <View className="flex-row flex-wrap gap-4">
                <MacroInput
                  label={t('food.newCustomFood.protein')}
                  value={editForm.protein}
                  onChange={handleEditFormNumericChange('protein')}
                  allowDecimals
                  topRightElement={
                    <Dumbbell size={theme.iconSize.sm} color={theme.colors.status.brandBright} />
                  }
                  variant="success"
                  size="half"
                />
                <MacroInput
                  label={t('food.newCustomFood.carbs')}
                  value={editForm.carbs}
                  onChange={handleEditFormNumericChange('carbs')}
                  allowDecimals
                  topRightElement={
                    <Cookie size={theme.iconSize.sm} color={theme.colors.status.amber} />
                  }
                  variant="warning"
                  size="half"
                />
                <MacroInput
                  label={t('food.newCustomFood.fat')}
                  value={editForm.fat}
                  onChange={handleEditFormNumericChange('fat')}
                  allowDecimals
                  topRightElement={
                    <Droplet size={theme.iconSize.sm} color={theme.colors.status.errorLight} />
                  }
                  variant="error"
                  size="half"
                />
                <MacroInput
                  label={t('food.macros.fiber')}
                  value={editForm.fiber}
                  onChange={handleEditFormNumericChange('fiber')}
                  allowDecimals
                  topRightElement={
                    <Leaf size={theme.iconSize.sm} color={theme.colors.accent.primary} />
                  }
                  variant="success"
                  size="half"
                />
              </View>
              <MicronutrientsExpandableSection
                microOpen={editMicroOpen}
                onToggleMicro={() => setEditMicroOpen((o) => !o)}
                values={editForm.micronutrients}
                decimalSeparator={decimalSeparator}
                onMicronutrientChange={(key, value) =>
                  setEditForm((prev) =>
                    prev
                      ? {
                          ...prev,
                          micronutrients: { ...prev.micronutrients, [key]: value },
                        }
                      : null
                  )
                }
              />
            </View>
          ) : null}
          {scanner}
        </BottomPopUp>
      </FullScreenModal>
    </>
  );
}
