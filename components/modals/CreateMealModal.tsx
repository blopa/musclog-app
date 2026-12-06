import type { TFunction } from 'i18next';
import { Apple, BookOpen, Camera, Check, CheckCircle2, Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Pressable, Switch, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { FilterTabs } from '@/components/FilterTabs';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { OptionsSelector } from '@/components/OptionsSelector';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { Button } from '@/components/theme/Button';
import { MenuButton } from '@/components/theme/MenuButton';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextInput } from '@/components/theme/TextInput';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import {
  type FoodDensityUpdate,
  MealService,
  RecipeNestingError,
  type SaveMealIngredient,
} from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { syncMealPortionFromForm } from '@/database/services/syncMealPortionFromForm';
import {
  createIngredientLocalId,
  type FoodIngredient,
  type Ingredient,
  type SubrecipeIngredient,
  useEditMealIngredients,
} from '@/hooks/useEditMealIngredients';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { localCalendarDayDate, withCurrentTimeOnDay } from '@/utils/calendarDate';
import { deleteMealImage, saveMealImage } from '@/utils/file';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import type { VolumeEntry } from '@/utils/foodVolume';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';
import { displayToGrams, getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

import { type AddedFood, type AddedRecipe, AddFoodItemToMealModal } from './AddFoodItemToMealModal';
import { ConfirmationModal } from './ConfirmationModal';
import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { IngredientAmountSheet } from './IngredientAmountSheet';

type CreateMealModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave?: () => void;
  meal?: Meal;
  mode?: 'create' | 'quickTrack';
  logDate?: Date;
  onTracked?: () => void;
  initialFoods?: { food: Food; amount: number }[];
  initialMealType?: MealType;
  onFirstNutritionLog?: () => void;
  onFirstMealCreated?: () => void;
};

async function buildIngredientFromFood(
  food: Food,
  amount: number,
  t: TFunction,
  volume?: VolumeEntry
): Promise<FoodIngredient> {
  const volumeFields = {
    enteredUnit: volume?.enteredUnit,
    enteredAmount: volume?.enteredAmount,
    gramsPerMl: volume?.gramsPerMl,
    foodGramsPerMl: food.gramsPerMl ?? null,
  };
  if (food.resolvedNutritionBasis === 'per_serving') {
    const nutrients = food.getNutrientsForServingCount(amount);
    const baseGrams = await food.getBaseGramWeight();
    return {
      kind: 'food',
      ...volumeFields,
      localId: createIngredientLocalId(food.id),
      foodId: food.id,
      name: food.name ?? t('meals.unknownFood'),
      amount,
      referenceGrams: amount * baseGrams,
      isPerServing: true,
      calories: nutrients.calories,
      protein: nutrients.protein,
      carbs: nutrients.carbs,
      fat: nutrients.fat,
      fiber: nutrients.fiber,
      sugar: (food.micros?.sugar ?? 0) * amount,
      saturatedFat: (food.micros?.saturatedFat ?? 0) * amount,
      sodium: (food.micros?.sodium ?? 0) * amount,
      alcohol: (food.micros?.alcohol ?? 0) * amount,
      potassium: (food.micros?.potassium ?? 0) * amount,
      magnesium: (food.micros?.magnesium ?? 0) * amount,
      zinc: (food.micros?.zinc ?? 0) * amount,
    };
  }

  const multiplier = amount / 100;
  return {
    kind: 'food',
    ...volumeFields,
    localId: createIngredientLocalId(food.id),
    foodId: food.id,
    name: food.name ?? t('meals.unknownFood'),
    amount,
    referenceGrams: amount,
    isPerServing: false,
    calories: food.calories * multiplier,
    protein: food.protein * multiplier,
    carbs: food.carbs * multiplier,
    fat: food.fat * multiplier,
    fiber: food.fiber * multiplier,
    sugar: (food.micros?.sugar ?? 0) * multiplier,
    saturatedFat: (food.micros?.saturatedFat ?? 0) * multiplier,
    sodium: (food.micros?.sodium ?? 0) * multiplier,
    alcohol: (food.micros?.alcohol ?? 0) * multiplier,
    potassium: (food.micros?.potassium ?? 0) * multiplier,
    magnesium: (food.micros?.magnesium ?? 0) * multiplier,
    zinc: (food.micros?.zinc ?? 0) * multiplier,
  };
}

const NESTING_ERROR_KEYS = {
  cycle: 'food.recipe.nestingErrors.cycle',
  depth: 'food.recipe.nestingErrors.depth',
  missing: 'food.recipe.nestingErrors.missing',
} as const satisfies Record<RecipeNestingError['reason'], string>;

async function buildIngredientFromRecipe(
  meal: Meal,
  amountGrams: number
): Promise<SubrecipeIngredient> {
  const [totals, referenceGrams] = await Promise.all([
    meal.getTotalNutrients(),
    meal.getReferenceGrams(),
  ]);
  const scale = referenceGrams > 0 ? amountGrams / referenceGrams : 0;

  return {
    kind: 'subrecipe',
    localId: createIngredientLocalId(meal.id),
    subrecipeMealId: meal.id,
    name: meal.name ?? '',
    isDeleted: false,
    amount: amountGrams,
    referenceGrams: amountGrams,
    recipeReferenceGrams: referenceGrams,
    recipeBasis: meal.resolvedNutritionBasis,
    recipeServingsCount: meal.recipeServingsCount ?? 1,
    servingGrams: meal.servingGrams ?? undefined,
    calories: totals.calories * scale,
    protein: totals.protein * scale,
    carbs: totals.carbs * scale,
    fat: totals.fat * scale,
    fiber: totals.fiber * scale,
  };
}

function toSaveIngredients(ingredients: readonly Ingredient[]): {
  items: SaveMealIngredient[];
  densities: FoodDensityUpdate[];
} {
  const densities = new Map<string, number>();
  const items = ingredients.map((ingredient): SaveMealIngredient => {
    if (ingredient.kind === 'subrecipe') {
      return {
        kind: 'subrecipe',
        subrecipeRowId: ingredient.subrecipeRowId,
        subrecipeMealId: ingredient.subrecipeMealId,
        amountGrams: ingredient.amount,
      };
    }

    if (ingredient.gramsPerMl !== undefined) {
      densities.set(ingredient.foodId, ingredient.gramsPerMl);
    }

    return {
      kind: 'food',
      mealFoodId: ingredient.mealFoodId,
      foodId: ingredient.foodId,
      amount: ingredient.amount,
      portionId: ingredient.portionId,
      enteredUnit: ingredient.enteredUnit,
      enteredAmount: ingredient.enteredAmount,
    };
  });

  return {
    items,
    densities: [...densities].map(([foodId, gramsPerMl]) => ({ foodId, gramsPerMl })),
  };
}

export function CreateMealModal({
  visible,
  onClose,
  onSave,
  meal,
  mode = 'create',
  logDate,
  onTracked,
  initialFoods,
  initialMealType = 'lunch',
  onFirstNutritionLog,
  onFirstMealCreated,
}: CreateMealModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { formatMass } = useFoodMass();
  const { units, intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const massUnit = getMassUnitLabel(units);
  const stepDisplay = units === 'imperial' ? 0.5 : 10;
  const stepAmount = units === 'imperial' ? displayToGrams(0.5, units) : 10;
  const { showSnackbar } = useSnackbar();
  const [mealName, setMealName] = useKeyedState<string>(() => meal?.name ?? '', [meal]);
  const [mealDescription, setMealDescription] = useKeyedState<string>(
    () => meal?.description ?? '',
    [meal]
  );
  const [imageUrl, setImageUrl] = useKeyedState<string | undefined>(
    () => meal?.imageUrl ?? undefined,
    [meal]
  );
  const isQuickTrack = mode === 'quickTrack';
  const quickLogDate = visible && isQuickTrack && logDate ? logDate : undefined;
  const [isAddFoodVisible, setIsAddFoodVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmationModalVisible, setIsConfirmationModalVisible] = useState(false);
  const [mealOptionsMenuVisible, setMealOptionsMenuVisible] = useSubModalVisibility(visible);
  const [deleteMealConfirmVisible, setDeleteMealConfirmVisible] = useSubModalVisibility(visible);
  const [isDeletingMeal, setIsDeletingMeal] = useState(false);
  const [ingredientToRemoveId, setIngredientToRemoveId] = useState<string | null>(null);
  const [editingIngredientId, setEditingIngredientId] = useState<string | null>(null);
  const [recipesUsingMeal, setRecipesUsingMeal] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useKeyedState<Date>(
    (previous) => {
      if (previous === undefined) {
        return localCalendarDayDate(logDate ?? new Date());
      }

      if (quickLogDate) {
        return localCalendarDayDate(quickLogDate);
      }

      return previous.value;
    },
    [quickLogDate]
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedMealType, setSelectedMealType] = useState<MealType>(initialMealType);
  const [saveToMyMeals, setSaveToMyMeals] = useState(false);
  const [preparedWeightGrams, setPreparedWeightGrams] = useKeyedState<number | undefined>(
    () => meal?.preparedWeightGrams ?? undefined,
    [meal]
  );
  const [nutritionBasis, setNutritionBasis] = useKeyedState<
    'per_recipe' | 'per_serving' | 'per_gram'
  >(() => meal?.nutritionBasis ?? 'per_recipe', [meal]);
  const [recipeServingsCount, setRecipeServingsCount] = useKeyedState<number>(
    () => meal?.recipeServingsCount ?? 1,
    [meal]
  );
  const [defaultPortionName, setDefaultPortionName] = useKeyedState<string>(
    () => meal?.defaultPortionName ?? '',
    [meal]
  );
  const [servingGrams, setServingGrams] = useKeyedState<number>(
    () => meal?.servingGrams ?? 100,
    [meal]
  );

  const { ingredients, setIngredients } = useEditMealIngredients(isQuickTrack ? undefined : meal);

  useEffect(() => {
    if (visible && !meal) {
      if (!initialFoods || initialFoods.length === 0) {
        setIngredients([]);
        return;
      }

      let cancelled = false;

      Promise.all(
        initialFoods.map((item: { food: Food; amount: number }) =>
          buildIngredientFromFood(item.food, item.amount, t)
        )
      )
        .then((newIngredients) => {
          if (!cancelled) {
            setIngredients(newIngredients);
          }
        })
        .catch((error) => {
          // eslint-disable-next-line @typescript-eslint/no-floating-promises
          handleError(error, 'CreateMealModal.prefillIngredients', {
            showSnackbar: false,
          });
        });

      return () => {
        cancelled = true;
      };
    }
  }, [visible, initialFoods, meal, setIngredients, t]);

  const totalMacros = useMemo(() => {
    return ingredients.reduce(
      (acc, ingredient) => ({
        calories: acc.calories + ingredient.calories,
        protein: acc.protein + ingredient.protein,
        carbs: acc.carbs + ingredient.carbs,
        fat: acc.fat + ingredient.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [ingredients]);

  const totalAdditionalNutrition = useMemo(() => {
    return ingredients.reduce(
      (acc, ingredient) => ({
        fiber: acc.fiber + ingredient.fiber,
        sugar: acc.sugar + (ingredient.sugar ?? 0),
        saturatedFat: acc.saturatedFat + (ingredient.saturatedFat ?? 0),
        sodium: acc.sodium + (ingredient.sodium ?? 0),
        alcohol: acc.alcohol + (ingredient.alcohol ?? 0),
        potassium: acc.potassium + (ingredient.potassium ?? 0),
        magnesium: acc.magnesium + (ingredient.magnesium ?? 0),
        zinc: acc.zinc + (ingredient.zinc ?? 0),
      }),
      {
        fiber: 0,
        sugar: 0,
        saturatedFat: 0,
        sodium: 0,
        alcohol: 0,
        potassium: 0,
        magnesium: 0,
        zinc: 0,
      }
    );
  }, [ingredients]);

  const totalMealGrams = useMemo(
    () => ingredients.reduce((sum, ing) => sum + ing.referenceGrams, 0),
    [ingredients]
  );

  const referenceMealGrams = preparedWeightGrams ?? totalMealGrams;

  const quickTrackMealKey = isQuickTrack ? `${nutritionBasis}:${referenceMealGrams}` : undefined;
  const [mealAmountGrams, setMealAmountGrams] = useKeyedState<number>(
    (previous) => {
      if (previous === undefined) {
        if (mode !== 'quickTrack') {
          return 0;
        }

        return (meal?.nutritionBasis ?? 'per_recipe') === 'per_recipe'
          ? (meal?.preparedWeightGrams ?? 0)
          : 1;
      }

      if (quickTrackMealKey === undefined) {
        return previous.value;
      }

      return nutritionBasis === 'per_recipe' ? referenceMealGrams : 1;
    },
    [quickTrackMealKey]
  );

  const quickTrackScale = useMemo(() => {
    if (!isQuickTrack) {
      return 1;
    }

    if (nutritionBasis === 'per_serving') {
      return Math.max(0.01, mealAmountGrams) / Math.max(1, recipeServingsCount);
    }

    if (nutritionBasis === 'per_gram') {
      return referenceMealGrams > 0
        ? (Math.max(0.01, mealAmountGrams) * Math.max(1, servingGrams)) / referenceMealGrams
        : 1;
    }

    return referenceMealGrams > 0 ? mealAmountGrams / referenceMealGrams : 1;
  }, [
    isQuickTrack,
    mealAmountGrams,
    nutritionBasis,
    recipeServingsCount,
    referenceMealGrams,
    servingGrams,
  ]);

  const displayedMealTotals = useMemo(() => {
    if (isQuickTrack) {
      return {
        calories: totalMacros.calories * quickTrackScale,
        protein: totalMacros.protein * quickTrackScale,
        carbs: totalMacros.carbs * quickTrackScale,
        fat: totalMacros.fat * quickTrackScale,
      };
    }

    return totalMacros;
  }, [isQuickTrack, quickTrackScale, totalMacros]);

  const displayedAdditionalNutrition = useMemo(() => {
    if (isQuickTrack) {
      return {
        fiber: totalAdditionalNutrition.fiber * quickTrackScale,
        sugar: totalAdditionalNutrition.sugar * quickTrackScale,
        saturatedFat: totalAdditionalNutrition.saturatedFat * quickTrackScale,
        sodium: totalAdditionalNutrition.sodium * quickTrackScale,
        alcohol: totalAdditionalNutrition.alcohol * quickTrackScale,
        potassium: totalAdditionalNutrition.potassium * quickTrackScale,
        magnesium: totalAdditionalNutrition.magnesium * quickTrackScale,
        zinc: totalAdditionalNutrition.zinc * quickTrackScale,
      };
    }

    return totalAdditionalNutrition;
  }, [isQuickTrack, quickTrackScale, totalAdditionalNutrition]);

  const mealNutritionCardFood = useMemo(
    () => ({
      name: mealName.trim() || t('food.createMeal.totalNutrition'),
      category:
        mealDescription.trim() || t('food.createMeal.ingredients', { count: ingredients.length }),
      calories: displayedMealTotals.calories,
      protein: displayedMealTotals.protein,
      carbs: displayedMealTotals.carbs,
      fat: displayedMealTotals.fat,
    }),
    [displayedMealTotals, ingredients.length, mealDescription, mealName, t]
  );

  const ingredientAmountLabel = (item: Ingredient): string => {
    if (item.kind === 'subrecipe') {
      return formatMass(item.amount);
    }

    if (item.isPerServing) {
      return `${formatRoundedDecimal(item.amount, 2)} ${t('food.foodDetails.serving')}`;
    }

    if (item.enteredUnit && item.enteredAmount) {
      return `${formatRoundedDecimal(item.enteredAmount, 2)} ${t(VOLUME_UNIT_LABEL_KEYS[item.enteredUnit])} · ${formatMass(item.amount)}`;
    }

    return formatMass(item.amount);
  };

  const handleRemoveIngredient = (ingredientId: string) => {
    setIngredientToRemoveId(ingredientId);
    setIsConfirmationModalVisible(true);
  };

  const confirmRemoveIngredient = () => {
    if (ingredientToRemoveId) {
      removeIngredient(ingredientToRemoveId);
      setIngredientToRemoveId(null);
      setIsConfirmationModalVisible(false);
    }
  };

  const cancelRemoveIngredient = () => {
    setIngredientToRemoveId(null);
    setIsConfirmationModalVisible(false);
  };

  const openDeleteConfirmation = async () => {
    if (!meal) {
      return;
    }

    try {
      const parents = await MealService.getRecipesUsing(meal.id);
      setRecipesUsingMeal(parents.map((parent) => parent.name ?? '').filter(Boolean));
    } catch (error) {
      await handleError(error, 'CreateMealModal.loadRecipesUsing', { showSnackbar: false });
      setRecipesUsingMeal([]);
    }

    setDeleteMealConfirmVisible(true);
  };

  const handleConfirmDeleteMeal = async () => {
    if (!meal) {
      return;
    }

    setIsDeletingMeal(true);
    try {
      if (meal.imageUrl) {
        await deleteMealImage(meal.imageUrl);
      }

      await MealService.deleteMeal(meal.id);
      onSave?.();
      nested.closeAfterNested();
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CreateMealModal.handleDeleteMeal', {
        snackbarMessage: t('common.deleteFailed'),
      });
    } finally {
      setIsDeletingMeal(false);
    }
  };

  const syncMealPortion = async (targetMeal: Meal) => {
    await syncMealPortionFromForm(targetMeal.id, {
      defaultPortionName,
      fallbackPortionName: t('food.foodDetails.serving'),
      mealName,
      nutritionBasis,
      servingGrams,
    });
  };

  const handleTrack = async () => {
    if (ingredients.length === 0) {
      showSnackbar('error', t('food.quickTrackMeal.addOneIngredient'));
      return;
    }

    if (saveToMyMeals && !mealName.trim()) {
      showSnackbar('error', t('food.quickTrackMeal.mealNameRequired'));
      return;
    }

    setIsSaving(true);
    try {
      if (saveToMyMeals) {
        const { items, densities } = toSaveIngredients(ingredients);
        const savedMeal = await MealService.saveMeal(
          null,
          {
            name: mealName.trim(),
            description: mealDescription.trim(),
            nutritionBasis,
            recipeServingsCount,
            defaultPortionName:
              nutritionBasis === 'per_recipe' ? undefined : defaultPortionName.trim(),
            servingGrams: nutritionBasis === 'per_gram' ? Math.max(1, servingGrams) : undefined,
          },
          items,
          densities
        );
        await syncMealPortion(savedMeal);
      }

      const loggedDateTime = withCurrentTimeOnDay(selectedDate);
      for (const ing of ingredients) {
        if (ing.kind !== 'food') {
          continue;
        }

        await NutritionService.logFood(
          ing.foodId,
          loggedDateTime,
          selectedMealType,
          ing.amount * quickTrackScale,
          undefined,
          undefined,
          undefined,
          undefined,
          ing.enteredUnit && ing.enteredAmount
            ? {
                enteredUnit: ing.enteredUnit,
                enteredAmount: ing.enteredAmount * quickTrackScale,
                gramsPerMl: ing.gramsPerMl,
              }
            : { gramsPerMl: ing.gramsPerMl }
        );
      }

      onTracked?.();
      onFirstNutritionLog?.();
      if (saveToMyMeals) {
        onFirstMealCreated?.();
      }

      onClose();
      showSnackbar('success', t('food.quickTrackMeal.successMessage'));
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CreateMealModal.handleTrack', {
        snackbarMessage: t('food.quickTrackMeal.errorMessage'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const croppedPath = await pickAndCropImageFromGallery();
      if (!croppedPath) {
        return;
      }

      const permanentUri = await saveMealImage(croppedPath, imageUrl);
      setImageUrl(permanentUri);
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CreateMealModal.handlePickImage', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleRemoveImage = async () => {
    if (imageUrl) {
      await deleteMealImage(imageUrl);
    }

    setImageUrl(undefined);
  };

  const handleSave = async () => {
    if (!mealName.trim()) {
      showSnackbar('error', t('food.createMeal.mealNameRequired'));
      return;
    }

    if (ingredients.length === 0) {
      showSnackbar('error', t('food.createMeal.ingredientsRequired'));
      return;
    }

    setIsSaving(true);
    try {
      const { items, densities } = toSaveIngredients(ingredients);
      const savedMeal = await MealService.saveMeal(
        meal?.id ?? null,
        {
          name: mealName.trim(),
          description: mealDescription.trim(),
          imageUrl: imageUrl || null,
          preparedWeightGrams: preparedWeightGrams || null,
          nutritionBasis,
          recipeServingsCount,
          defaultPortionName: nutritionBasis === 'per_recipe' ? null : defaultPortionName.trim(),
          servingGrams: nutritionBasis === 'per_gram' ? Math.max(1, servingGrams) : null,
        },
        items,
        densities
      );

      await syncMealPortion(savedMeal);

      onFirstMealCreated?.();

      onSave?.();

      onClose();
    } catch (error) {
      if (error instanceof RecipeNestingError) {
        showSnackbar('error', t(NESTING_ERROR_KEYS[error.reason]));
        return;
      }

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CreateMealModal.handleSave', {
        snackbarMessage: t('food.createMeal.saveFailed'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const removeIngredient = (ingredientId: string) => {
    setIngredients((prev) => prev.filter((item) => item.localId !== ingredientId));
  };

  const getSaveLabel = () => {
    if (isSaving) {
      return t('common.saving');
    }

    if (isQuickTrack) {
      return t('food.quickTrackMeal.trackMeal');
    }

    if (meal) {
      return t('common.save');
    }

    return t('food.createMeal.saveMeal');
  };

  const getTitle = () => {
    if (isQuickTrack) {
      return t('food.quickTrackMeal.title');
    }

    if (meal) {
      return t('food.meals.manageMealData.editMeal');
    }

    return t('food.createMeal.title');
  };

  const getSaveIcon = () => {
    if (isSaving) {
      return undefined;
    }

    if (isQuickTrack) {
      return Check;
    }

    return CheckCircle2;
  };

  const mealTypeOptions = useMemo(() => getMealTypeOptions(theme, t), [theme, t]);

  const handleAddRecipes = async (selectedRecipes: AddedRecipe[]) => {
    try {
      const newIngredients = await Promise.all(
        selectedRecipes.map((item) => buildIngredientFromRecipe(item.meal, item.amountGrams))
      );
      setIngredients((prev) => [...prev, ...newIngredients]);
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CreateMealModal.handleAddRecipes', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleSaveIngredientAmount = (next: Ingredient) => {
    setIngredients((prev) => prev.map((item) => (item.localId === next.localId ? next : item)));
    setEditingIngredientId(null);
  };

  const handleAddFoods = async (selectedFoods: AddedFood[]) => {
    try {
      const newIngredients = await Promise.all(
        selectedFoods.map((item) =>
          buildIngredientFromFood(item.food, item.amount, t, {
            enteredUnit: item.enteredUnit,
            enteredAmount: item.enteredAmount,
            gramsPerMl: item.gramsPerMl,
          })
        )
      );
      setIngredients((prev) => [...prev, ...newIngredients]);
      setIsAddFoodVisible(false);
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CreateMealModal.handleAddFoods', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={getTitle()}
      headerRight={
        !isQuickTrack && meal ? (
          <MenuButton size="md" className="p-2" onPress={() => setMealOptionsMenuVisible(true)} />
        ) : undefined
      }
      footer={
        <View className="px-4 pb-8 pt-2">
          <Button
            label={getSaveLabel()}
            variant="gradientCta"
            size="md"
            width="full"
            icon={getSaveIcon()}
            onPress={isQuickTrack ? handleTrack : handleSave}
            disabled={
              isSaving ||
              (isQuickTrack &&
                (ingredients.length === 0 ||
                  mealAmountGrams < (nutritionBasis === 'per_recipe' ? 1 : 0.5)))
            }
          />
          {isSaving ? (
            <View
              style={{
                position: 'absolute',
                right: theme.spacing.padding.xl,
                top: theme.spacing.padding.lg,
              }}
            >
              <ActivityIndicator size="small" color={theme.colors.text.onAccent} />
            </View>
          ) : null}
        </View>
      }
    >
      <View className="flex-1 px-4 py-6">
        {!isQuickTrack ? (
          <View className="mb-6">
            <TextInput
              label={t('food.createMeal.mealName')}
              value={mealName}
              onChangeText={setMealName}
              placeholder={t('food.createMeal.mealNamePlaceholder')}
            />

            <View style={{ marginTop: theme.spacing.margin.lg }}>
              <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
                {t('common.photo')}
              </Text>
              {imageUrl ? (
                <View className="relative h-48 w-full overflow-hidden rounded-card">
                  <Image source={{ uri: imageUrl }} className="h-full w-full" resizeMode="cover" />
                  <View className="absolute bottom-2 right-2 flex-row gap-2">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('common.a11y.choosePhoto')}
                      onPress={handlePickImage}
                      style={{
                        width: 40,
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: theme.borderRadius.lg,
                        backgroundColor: theme.colors.background.tint,
                        borderWidth: theme.borderWidth.thin,
                        borderColor: theme.colors.border.default,
                      }}
                    >
                      <Camera size={theme.iconSize.sm} color={theme.colors.accent.primary} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('common.a11y.removeImage')}
                      onPress={handleRemoveImage}
                      style={{
                        width: 40,
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: theme.borderRadius.lg,
                        backgroundColor: theme.colors.background.tint,
                        borderWidth: theme.borderWidth.thin,
                        borderColor: theme.colors.border.default,
                      }}
                    >
                      <Trash2 size={theme.iconSize.sm} color={theme.colors.status.error} />
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={handlePickImage}
                  className="h-32 w-full flex-col items-center justify-center rounded-card border-2 border-dashed border-ink/10 bg-ink/5"
                >
                  <Camera size={theme.iconSize.xl} color={theme.colors.text.tertiary} />
                  <Text className="mt-2 text-sm text-text-tertiary">
                    {t('food.createMeal.addPhoto')}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={{ marginTop: theme.spacing.margin.lg }}>
              <TextInput
                label={t('common.description')}
                value={mealDescription}
                onChangeText={setMealDescription}
                placeholder={t('food.createMeal.mealDescriptionPlaceholder')}
                multiline
                numberOfLines={4}
                selectTextOnFocus={false}
              />
            </View>
          </View>
        ) : null}

        <FoodNutritionSectionCard
          food={mealNutritionCardFood}
          canEdit={false}
          mode="meal"
          nutritionalData={displayedAdditionalNutrition}
          servingSize={100}
          isLoadingDetails={false}
          intuitiveMode={intuitiveEatingMode}
          showName={false}
        />

        <View className="mb-6 mt-6 gap-4">
          <Text className="text-sm font-medium text-text-secondary">
            {t('food.foodDetails.serving')}
          </Text>
          <FilterTabs
            tabs={[
              {
                id: 'per_recipe',
                label: t('food.foodDetails.perRecipe'),
              },
              {
                id: 'per_serving',
                label: t('food.foodDetails.perServing'),
              },
              {
                id: 'per_gram',
                label: t('food.foodDetails.byGrams'),
              },
            ]}
            activeTab={nutritionBasis}
            onTabChange={(id) => setNutritionBasis(id as 'per_recipe' | 'per_serving' | 'per_gram')}
            showContainer={false}
          />
          {nutritionBasis === 'per_serving' || nutritionBasis === 'per_gram' ? (
            <>
              <TextInput
                label={t('food.foodDetails.servingName')}
                value={defaultPortionName}
                onChangeText={setDefaultPortionName}
                placeholder={t('food.foodDetails.servingNamePlaceholder')}
              />
              {nutritionBasis === 'per_serving' ? (
                <StepperInput
                  label={t('food.foodDetails.recipeServings')}
                  value={recipeServingsCount}
                  maxFractionDigits={0}
                  onIncrement={() => setRecipeServingsCount((prev) => prev + 1)}
                  onDecrement={() => setRecipeServingsCount((prev) => Math.max(1, prev - 1))}
                  onChangeValue={(value) => setRecipeServingsCount(Math.max(1, Math.round(value)))}
                />
              ) : (
                <StepperInput
                  label={t('food.foodDetails.servingWeight', {
                    unit: massUnit,
                  })}
                  value={gramsToDisplay(servingGrams, units)}
                  onIncrement={() =>
                    setServingGrams((prev) => Math.max(1, Math.round(prev + stepAmount)))
                  }
                  onDecrement={() =>
                    setServingGrams((prev) => Math.max(1, Math.round(prev - stepAmount)))
                  }
                  onChangeValue={(displayVal) =>
                    setServingGrams(Math.max(1, Math.round(displayToGrams(displayVal, units))))
                  }
                  unit={massUnit}
                  step={stepDisplay}
                  maxFractionDigits={units === 'imperial' ? 1 : 0}
                />
              )}
            </>
          ) : null}
        </View>

        <View className="mb-6 mt-6">
          <View className="mb-3 flex-row items-end justify-between px-1">
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.secondary,
              }}
            >
              {t('food.createMeal.ingredients', { count: ingredients.length })}
            </Text>
          </View>

          <View style={{ gap: theme.spacing.gap.md }}>
            {ingredients.length === 0 ? (
              <View
                style={{
                  padding: theme.spacing.padding.xl,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.text.tertiary,
                    textAlign: 'center',
                  }}
                >
                  {t('food.createMeal.noIngredients')}
                </Text>
              </View>
            ) : (
              ingredients.map((item) => (
                <View
                  key={item.localId}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: theme.colors.background.card,
                    padding: theme.spacing.padding.md,
                    borderRadius: theme.borderRadius.md,
                    borderWidth: theme.borderWidth.thin,
                    borderColor: theme.colors.border.light,
                  }}
                >
                  <View
                    style={{
                      width: theme.iconSize['5xl'],
                      height: theme.iconSize['5xl'],
                      borderRadius: theme.spacing.padding['2half'],
                      backgroundColor: theme.colors.background.card,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: theme.borderWidth.thin,
                      borderColor: theme.colors.border.light,
                      marginRight: theme.spacing.padding.md,
                    }}
                  >
                    {item.kind === 'subrecipe' ? (
                      <BookOpen size={theme.iconSize.lg} color={theme.colors.accent.primary} />
                    ) : (
                      <Apple size={theme.iconSize.lg} color={theme.colors.text.secondary} />
                    )}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('food.createMeal.editAmount', { name: item.name })}
                    onPress={() => setEditingIngredientId(item.localId)}
                    style={{ flex: 1 }}
                    testID={`ingredient-row-${item.localId}`}
                  >
                    <Text
                      style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.bold,
                        color: theme.colors.text.primary,
                      }}
                    >
                      {item.name}
                    </Text>
                    {item.kind === 'subrecipe' ? (
                      <Text
                        style={{
                          fontSize: theme.typography.fontSize.xs,
                          color: item.isDeleted
                            ? theme.colors.status.error
                            : theme.colors.accent.primary,
                        }}
                      >
                        {item.isDeleted ? t('food.recipe.deletedTag') : t('food.recipe.tag')}
                      </Text>
                    ) : null}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: theme.spacing.gap.sm,
                        marginTop: theme.size.xs / 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: theme.typography.fontSize.xs,
                          color: theme.colors.text.secondary,
                        }}
                      >
                        {ingredientAmountLabel(item)}
                      </Text>
                      <View
                        style={{
                          width: theme.size.xs,
                          height: theme.size.xs,
                          borderRadius: theme.size.xs / 4,
                          backgroundColor: theme.colors.text.tertiary,
                        }}
                      />
                      <Text
                        style={[
                          {
                            fontSize: theme.typography.fontSize.xs,
                            color: theme.colors.text.secondary,
                          },
                          intuitiveEatingMode ? blurFilter(4) : undefined,
                        ]}
                      >
                        {intuitiveEatingMode
                          ? '0'
                          : formatRoundedDecimal(toDisplay(item.calories), 2)}{' '}
                        {unitLabel}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('common.delete')}
                    onPress={() => handleRemoveIngredient(item.localId)}
                    className="p-2"
                  >
                    <Trash2 size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
                  </Pressable>
                </View>
              ))
            )}

            <Button
              variant="dashed"
              size="sm"
              width="full"
              icon={Plus}
              label={
                isQuickTrack
                  ? t('food.quickTrackMeal.addIngredient')
                  : t('food.createMeal.addFoodItem')
              }
              onPress={() => setIsAddFoodVisible(true)}
              style={{ marginTop: theme.spacing.padding.sm }}
            />
          </View>
        </View>

        {!isQuickTrack ? (
          <View className="mb-6">
            <StepperInput
              label={t('food.createMeal.preparedWeight', { unit: massUnit })}
              value={gramsToDisplay(preparedWeightGrams ?? totalMealGrams, units)}
              onIncrement={() => {
                const current = preparedWeightGrams ?? totalMealGrams;
                const next = Math.round(current + stepAmount);
                setPreparedWeightGrams(next > 0 ? next : undefined);
              }}
              onDecrement={() => {
                const current = preparedWeightGrams ?? totalMealGrams;
                const next = Math.round(current - stepAmount);
                setPreparedWeightGrams(next > 0 ? next : undefined);
              }}
              onChangeValue={(displayVal) => {
                const grams = Math.round(displayToGrams(displayVal, units));
                setPreparedWeightGrams(grams > 0 ? grams : undefined);
              }}
              unit={massUnit}
              step={stepDisplay}
              maxFractionDigits={units === 'imperial' ? 1 : 0}
            />
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.text.secondary,
                marginTop: theme.spacing.padding.sm,
              }}
            >
              {t('food.createMeal.preparedWeightHelper')}
            </Text>
          </View>
        ) : null}

        {isQuickTrack ? (
          <>
            <View style={{ marginBottom: theme.spacing.margin.xl }}>
              {nutritionBasis === 'per_serving' || nutritionBasis === 'per_gram' ? (
                <StepperInput
                  label={t('food.foodDetails.servings')}
                  value={mealAmountGrams}
                  step={0.5}
                  maxFractionDigits={2}
                  onIncrement={() => setMealAmountGrams((prev) => prev + 0.5)}
                  onDecrement={() => setMealAmountGrams((prev) => Math.max(0.5, prev - 0.5))}
                  onChangeValue={setMealAmountGrams}
                  unit={defaultPortionName.trim() || t('food.foodDetails.serving')}
                />
              ) : (
                <ServingSizeSelector
                  value={mealAmountGrams}
                  onChange={(v) => setMealAmountGrams(Math.round(v))}
                  quickSizes={
                    referenceMealGrams > 0
                      ? [
                          { label: '½×', value: Math.round(referenceMealGrams * 0.5) },
                          { label: '1×', value: referenceMealGrams },
                          { label: '1½×', value: Math.round(referenceMealGrams * 1.5) },
                          { label: '2×', value: referenceMealGrams * 2 },
                        ]
                      : []
                  }
                />
              )}
            </View>
            <View className="mb-6">
              <DatePickerInput
                label={t('food.quickTrackMeal.date')}
                selectedDate={selectedDate}
                onPress={() => setShowDatePicker(true)}
                variant="default"
              />
            </View>

            <View className="mb-6">
              <OptionsSelector<MealType>
                title={t('food.quickTrackMeal.mealType')}
                options={mealTypeOptions}
                selectedId={selectedMealType}
                onSelect={setSelectedMealType}
              />
            </View>

            <View
              className="mb-6"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: theme.spacing.padding.md,
                backgroundColor: theme.colors.background.card,
                borderRadius: theme.borderRadius.lg,
                borderWidth: theme.borderWidth.thin,
                borderColor: theme.colors.border.light,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.base,
                    fontWeight: theme.typography.fontWeight.bold,
                    color: theme.colors.text.primary,
                  }}
                >
                  {t('food.quickTrackMeal.saveToMyMeals')}
                </Text>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.text.secondary,
                    marginTop: theme.spacing.padding.xsHalf,
                  }}
                >
                  {t('food.quickTrackMeal.saveToMyMealsDescription')}
                </Text>
              </View>
              <Switch
                value={saveToMyMeals}
                onValueChange={setSaveToMyMeals}
                trackColor={{
                  false: theme.colors.background.ink10,
                  true: theme.colors.accent.primary40,
                }}
                thumbColor={
                  saveToMyMeals ? theme.colors.accent.primary : theme.colors.text.tertiary
                }
              />
            </View>

            {saveToMyMeals ? (
              <View className="mb-6">
                <TextInput
                  label={t('food.quickTrackMeal.mealName')}
                  value={mealName}
                  onChangeText={setMealName}
                  placeholder={t('food.quickTrackMeal.mealNamePlaceholder')}
                />
                <View style={{ marginTop: theme.spacing.margin.lg }}>
                  <TextInput
                    label={t('common.description')}
                    value={mealDescription}
                    onChangeText={setMealDescription}
                    placeholder={t('food.createMeal.mealDescriptionPlaceholder')}
                    multiline
                    numberOfLines={4}
                    selectTextOnFocus={false}
                  />
                </View>
              </View>
            ) : null}
          </>
        ) : null}
      </View>

      <NestedModalScope closer={nested}>
        {isAddFoodVisible ? (
          <AddFoodItemToMealModal
            visible={isAddFoodVisible}
            onClose={() => setIsAddFoodVisible(false)}
            onAddFoods={handleAddFoods}
            onAddRecipes={isQuickTrack ? undefined : handleAddRecipes}
            parentMealId={meal?.id ?? null}
          />
        ) : null}

        {!isQuickTrack && meal ? (
          <BottomPopUpMenu
            visible={mealOptionsMenuVisible}
            onClose={() => setMealOptionsMenuVisible(false)}
            title={t('food.meals.manageMealData.mealOptions')}
            items={[
              {
                icon: Trash2,
                iconColor: theme.colors.status.error,
                title: t('food.meals.manageMealData.deleteMeal'),
                description: t('food.meals.manageMealData.deleteMealDesc'),
                titleColor: theme.colors.status.error,
                onPress: () => {
                  setMealOptionsMenuVisible(false);
                  void openDeleteConfirmation();
                },
              },
            ]}
          />
        ) : null}

        {isQuickTrack ? (
          <DatePickerModal
            visible={showDatePicker}
            onClose={() => setShowDatePicker(false)}
            selectedDate={selectedDate}
            onDateSelect={(date) => {
              setSelectedDate(localCalendarDayDate(date));
              setShowDatePicker(false);
            }}
          />
        ) : null}
        {editingIngredientId ? (
          <IngredientAmountSheet
            ingredient={ingredients.find((item) => item.localId === editingIngredientId) ?? null}
            onClose={() => setEditingIngredientId(null)}
            onSave={handleSaveIngredientAmount}
          />
        ) : null}
        <ConfirmationModal
          visible={isConfirmationModalVisible}
          onClose={cancelRemoveIngredient}
          onConfirm={confirmRemoveIngredient}
          title={t('food.createMeal.deleteIngredient')}
          message={t('food.createMeal.deleteIngredientWarning')}
          confirmLabel={t('common.delete')}
          cancelLabel={t('common.cancel')}
        />
        <ConfirmationModal
          visible={deleteMealConfirmVisible}
          onClose={() => setDeleteMealConfirmVisible(false)}
          onConfirm={handleConfirmDeleteMeal}
          title={t('food.meals.manageMealData.deleteMeal')}
          message={
            recipesUsingMeal.length > 0
              ? `${t('food.meals.manageMealData.deleteMealWarning')}\n\n${t('food.recipe.deleteUsedBy', { names: recipesUsingMeal.join(', ') })}`
              : t('food.meals.manageMealData.deleteMealWarning')
          }
          confirmLabel={t('common.delete')}
          cancelLabel={t('common.cancel')}
          variant="destructive"
          isLoading={isDeletingMeal}
        />
      </NestedModalScope>
    </FullScreenModal>
  );
}
