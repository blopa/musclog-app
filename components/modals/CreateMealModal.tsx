import { Apple, BookOpen, Camera, Trash2 } from 'lucide-react-native';
import { type SetStateAction, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { FilterTabs } from '@/components/FilterTabs';
import { MealFavoriteToggle } from '@/components/nutrition/MealFavoriteToggle';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { NamesYouUseRow } from '@/components/nutrition/NamesYouUseRow';
import { NamesYouUseSheet } from '@/components/nutrition/NamesYouUseSheet';
import { OptionsSelector } from '@/components/OptionsSelector';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { FieldError } from '@/components/theme/FieldError';
import { FormFooter } from '@/components/theme/FormFooter';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { StepperInput } from '@/components/theme/StepperInput';
import { Switch } from '@/components/theme/Switch';
import { TextInput } from '@/components/theme/TextInput';
import { useSnackbar } from '@/context/SnackbarContext';
import { findLiveIds } from '@/database/findLiveIds';
import type { MealType } from '@/database/models';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import {
  buildIngredientFromFood,
  buildIngredientFromRecipe,
} from '@/database/services/mealIngredientBuilders';
import { MealService, RecipeNestingError } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { syncMealPortionFromForm } from '@/database/services/syncMealPortionFromForm';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEditMealIngredients } from '@/hooks/useEditMealIngredients';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFieldErrors } from '@/hooks/useFieldErrors';
import { useFoodAliases } from '@/hooks/useFoodAliases';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useFormFields } from '@/hooks/useFormFields';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useOpenSession } from '@/hooks/useOpenSession';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { localCalendarDayDate, withCurrentTimeOnDay } from '@/utils/calendarDate';
import { fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
import { type MealDraft, mealDraftSchema } from '@/utils/drafts/schemas';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { deleteMealImage, saveMealImage } from '@/utils/file';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import {
  type FoodIngredient,
  type Ingredient,
  ingredientsContentKey,
  NESTING_ERROR_KEYS,
  sumIngredientAdditionalNutrition,
  sumIngredientMacros,
  toSaveIngredients,
} from '@/utils/mealIngredients';
import { computeMealScaleFactor } from '@/utils/mealPortion';
import { mealTypeForHour } from '@/utils/mealTypeForHour';
import type { MealNutritionBasis } from '@/utils/recipeGraph';
import { displayToGrams, getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

import { type AddedFood, type AddedRecipe, AddFoodItemToMealModal } from './AddFoodItemToMealModal';
import { ConfirmationModal } from './ConfirmationModal';
import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { DiscardChangesModal } from './DiscardChangesModal';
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
  initialName?: string;
  onFirstNutritionLog?: () => void;
  onFirstMealCreated?: () => void;
};

export function CreateMealModal(props: CreateMealModalProps) {
  const session = useOpenSession(props.visible);

  return <CreateMealForm key={session} {...props} />;
}

type MealFields = Omit<MealDraft, 'image' | 'ingredients' | 'amount'> & {
  imageUrl: string | undefined;
};

function mealFields(meal?: Meal, initialName?: string): MealFields {
  return {
    mealName: meal?.name ?? initialName ?? '',
    mealDescription: meal?.description ?? '',
    imageUrl: meal?.imageUrl ?? undefined,
    preparedWeightGrams: meal?.preparedWeightGrams ?? undefined,
    nutritionBasis: meal?.nutritionBasis ?? 'per_recipe',
    recipeServingsCount: meal?.recipeServingsCount ?? 1,
    defaultPortionName: meal?.defaultPortionName ?? '',
    servingGrams: meal?.servingGrams ?? 100,
    saveToMyMeals: false,
    isFavorite: meal?.isFavorite ?? false,
  };
}

function mealAmountKey(basis: MealNutritionBasis, referenceGrams: number): string {
  return `${basis}:${referenceGrams}`;
}

function CreateMealForm({
  visible,
  onClose,
  onSave,
  meal,
  mode = 'create',
  logDate,
  onTracked,
  initialFoods,
  initialMealType,
  initialName,
  onFirstNutritionLog,
  onFirstMealCreated,
}: CreateMealModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatMass } = useFoodMass();
  const { units, intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const massUnit = getMassUnitLabel(units);
  const stepDisplay = units === 'imperial' ? 0.5 : 10;
  const stepAmount = units === 'imperial' ? displayToGrams(0.5, units) : 10;
  const { showSnackbar } = useSnackbar();
  const [form, setField, setForm] = useFormFields(
    () => mealFields(meal, initialName),
    [meal, initialName]
  );
  const {
    mealName,
    mealDescription,
    imageUrl,
    preparedWeightGrams,
    nutritionBasis,
    recipeServingsCount,
    defaultPortionName,
    servingGrams,
    saveToMyMeals,
    isFavorite,
  } = form;
  const { errors, validate, clearError } = useFieldErrors<'name' | 'ingredients'>(visible);
  const setMealName = (value: string) => {
    setField('mealName', value);
    clearError('name');
  };

  const isQuickTrack = mode === 'quickTrack';
  const quickLogDate = visible && isQuickTrack && logDate ? logDate : undefined;
  const [isAddFoodVisible, setIsAddFoodVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmationModalVisible, setIsConfirmationModalVisible] = useState(false);
  const [mealOptionsMenuVisible, setMealOptionsMenuVisible] = useSubModalVisibility(visible);
  const [deleteMealConfirmVisible, setDeleteMealConfirmVisible] = useSubModalVisibility(visible);
  const [namesVisible, setNamesVisible] = useSubModalVisibility(visible);
  const aliasMealId = isQuickTrack ? undefined : meal?.id;
  const aliasTarget = useMemo(() => (aliasMealId ? { mealId: aliasMealId } : null), [aliasMealId]);
  const aliases = useFoodAliases(aliasTarget, visible);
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
  const [selectedMealType, setSelectedMealType] = useKeyedState<MealType>(
    (previous) =>
      previous === undefined || visible
        ? (initialMealType ?? mealTypeForHour(new Date().getHours()))
        : previous.value,
    [visible, initialMealType]
  );
  const {
    ingredients,
    setIngredients,
    isLoaded: ingredientsLoaded,
  } = useEditMealIngredients(isQuickTrack ? undefined : meal);
  const ingredientsKey = useMemo(() => ingredientsContentKey(ingredients), [ingredients]);
  const [prefillSettled, setPrefillSettled] = useKeyedState<boolean>(() => false, [visible, meal]);
  const ingredientsSeeded = ingredientsLoaded && (meal !== undefined || prefillSettled);

  useEffect(() => {
    if (!visible || meal) {
      return;
    }

    if (!initialFoods || initialFoods.length === 0) {
      setIngredients([]);
      setPrefillSettled(true);
      return;
    }

    let cancelled = false;

    inBackground(
      Promise.all(
        initialFoods.map((item: { food: Food; amount: number }) =>
          buildIngredientFromFood(item.food, item.amount, t('meals.unknownFood'))
        )
      )
        .then((newIngredients) => {
          if (!cancelled) {
            setIngredients(newIngredients);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setPrefillSettled(true);
          }
        }),
      'CreateMealModal.prefillIngredients'
    );

    return () => {
      cancelled = true;
    };
  }, [visible, initialFoods, meal, setIngredients, setPrefillSettled, t]);

  const totalMealGrams = useMemo(
    () => ingredients.reduce((sum, ing) => sum + ing.referenceGrams, 0),
    [ingredients]
  );

  const referenceMealGrams = preparedWeightGrams ?? totalMealGrams;

  const amountKey = isQuickTrack ? mealAmountKey(nutritionBasis, referenceMealGrams) : undefined;
  const defaultAmount =
    amountKey === undefined ? 0 : nutritionBasis === 'per_recipe' ? referenceMealGrams : 1;
  const [typedAmount, setTypedAmount] = useKeyedState<{ key?: string; value: number } | null>(
    (previous) => (previous?.value?.key === amountKey ? (previous?.value ?? null) : null),
    [amountKey]
  );
  const mealAmountGrams =
    typedAmount && typedAmount.key === amountKey ? typedAmount.value : defaultAmount;
  const setMealAmountGrams = (action: SetStateAction<number>) =>
    setTypedAmount((current) => {
      const base = current && current.key === amountKey ? current.value : defaultAmount;

      return { key: amountKey, value: typeof action === 'function' ? action(base) : action };
    });
  const quickTrackScale = isQuickTrack
    ? computeMealScaleFactor(
        { resolvedNutritionBasis: nutritionBasis, recipeServingsCount, servingGrams },
        mealAmountGrams,
        referenceMealGrams
      )
    : 1;
  const isDirty = useFormBaseline(
    {
      ...form,
      selectedMealType,
      selectedDate: selectedDate.getTime(),
      mealAmountGrams: isQuickTrack ? mealAmountGrams : 0,
      ingredientsKey,
    },
    {
      ready: ingredientsSeeded,
      resetKeys: [visible, meal, initialName, initialMealType, quickLogDate],
    }
  );
  const draftEnabled = !meal && !initialName && !initialFoods?.length;

  const restoreDraft = async ({ image, amount, ingredients: stored, ...fields }: MealDraft) => {
    const [foodIds, recipeIds] = await Promise.all([
      findLiveIds(
        'foods',
        stored.flatMap((item) => (item.kind === 'food' ? [item.foodId] : []))
      ),
      findLiveIds(
        'meals',
        stored.flatMap((item) => (item.kind === 'subrecipe' ? [item.subrecipeMealId] : []))
      ),
    ]);
    const kept = stored.filter((item) =>
      item.kind === 'food' ? foodIds.has(item.foodId) : recipeIds.has(item.subrecipeMealId)
    );
    const referenceGrams =
      fields.preparedWeightGrams ?? kept.reduce((sum, item) => sum + item.referenceGrams, 0);

    setForm({ ...fields, imageUrl: fromStoredImage(image) });
    setIngredients(kept);
    setTypedAmount({ key: mealAmountKey(fields.nutritionBasis, referenceGrams), value: amount });
  };

  const { imageUrl: draftImageUrl, ...typedFields } = form;
  const draft = useFormDraft({
    kind: isQuickTrack ? 'quickMeal' : 'meal',
    schema: mealDraftSchema,
    visible,
    enabled: draftEnabled,
    ready: ingredientsSeeded,
    data: isDirty
      ? {
          ...typedFields,
          image: toStoredImage(draftImageUrl),
          amount: mealAmountGrams,
          ingredients,
        }
      : null,
    onRestore: restoreDraft,
  });
  const discardGuard = useDiscardGuard({
    visible,
    isDirty: isDirty && !draftEnabled,
    onDiscard: nested.closeAfterNested,
  });

  const deleteUnsavedImage = async (uri: string | undefined) => {
    if (uri && uri !== meal?.imageUrl) {
      await deleteMealImage(uri);
    }
  };

  const handleStartOver = async () => {
    draft.startOver();
    setForm(mealFields());
    setIngredients([]);
    setTypedAmount(null);
    await deleteUnsavedImage(imageUrl);
  };

  const displayedMealTotals = useMemo(
    () => sumIngredientMacros(ingredients, isQuickTrack ? quickTrackScale : 1),
    [ingredients, isQuickTrack, quickTrackScale]
  );

  const displayedAdditionalNutrition = useMemo(
    () => sumIngredientAdditionalNutrition(ingredients, isQuickTrack ? quickTrackScale : 1),
    [ingredients, isQuickTrack, quickTrackScale]
  );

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
      return t('common.joinDot', {
        first: `${formatRoundedDecimal(item.enteredAmount, 2)} ${t(VOLUME_UNIT_LABEL_KEYS[item.enteredUnit])}`,
        second: formatMass(item.amount),
      });
    }

    return formatMass(item.amount);
  };

  const handleRemoveIngredient = (ingredientId: string) => {
    setIngredientToRemoveId(ingredientId);
    setIsConfirmationModalVisible(true);
  };

  const confirmRemoveIngredient = () => {
    if (!ingredientToRemoveId) {
      return;
    }

    removeIngredient(ingredientToRemoveId);
    setIngredientToRemoveId(null);
    setIsConfirmationModalVisible(false);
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
      handleError(error, 'CreateMealModal.loadRecipesUsing', { showSnackbar: false });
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
    const isValid = validate({
      ingredients: ingredients.length === 0 && t('food.quickTrackMeal.addOneIngredient'),
      name: saveToMyMeals && !mealName.trim() && t('food.quickTrackMeal.mealNameRequired'),
    });
    if (!isValid) {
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
            isFavorite,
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
      const foodEntries = ingredients
        .filter((ing): ing is FoodIngredient => ing.kind === 'food')
        .map((ing) => ({
          foodId: ing.foodId,
          date: loggedDateTime,
          mealType: selectedMealType,
          amount: ing.amount * quickTrackScale,
          volume:
            ing.enteredUnit && ing.enteredAmount
              ? {
                  enteredUnit: ing.enteredUnit,
                  enteredAmount: ing.enteredAmount * quickTrackScale,
                  gramsPerMl: ing.gramsPerMl,
                }
              : { gramsPerMl: ing.gramsPerMl },
        }));
      await NutritionService.logFoods(foodEntries);
      draft.complete();

      onTracked?.();
      onFirstNutritionLog?.();
      if (saveToMyMeals) {
        onFirstMealCreated?.();
      }

      onClose();
      confirmHaptic();
    } catch (error) {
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

      const permanentUri = await saveMealImage(croppedPath);
      setField('imageUrl', permanentUri);
      await deleteUnsavedImage(imageUrl);
    } catch (error) {
      handleError(error, 'CreateMealModal.handlePickImage', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleRemoveImage = async () => {
    await deleteUnsavedImage(imageUrl);
    setField('imageUrl', undefined);
  };

  const handleSave = async () => {
    const isValid = validate({
      name: !mealName.trim() && t('food.createMeal.mealNameRequired'),
      ingredients: ingredients.length === 0 && t('food.createMeal.ingredientsRequired'),
    });
    if (!isValid) {
      return;
    }

    setIsSaving(true);
    try {
      const previousImageUrl = meal?.imageUrl;
      const { items, densities } = toSaveIngredients(ingredients);
      const savedMeal = await MealService.saveMeal(
        meal?.id ?? null,
        {
          name: mealName.trim(),
          description: mealDescription.trim(),
          imageUrl: imageUrl || null,
          isFavorite,
          preparedWeightGrams: preparedWeightGrams || null,
          nutritionBasis,
          recipeServingsCount,
          defaultPortionName: nutritionBasis === 'per_recipe' ? null : defaultPortionName.trim(),
          servingGrams: nutritionBasis === 'per_gram' ? Math.max(1, servingGrams) : null,
        },
        items,
        densities
      );
      draft.complete();
      if (previousImageUrl && previousImageUrl !== imageUrl) {
        await deleteMealImage(previousImageUrl);
      }

      await syncMealPortion(savedMeal);

      onFirstMealCreated?.();

      onSave?.();

      onClose();
    } catch (error) {
      if (error instanceof RecipeNestingError) {
        showSnackbar('error', t(NESTING_ERROR_KEYS[error.reason]));
        return;
      }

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

  const mealTypeOptions = useMemo(() => getMealTypeOptions(theme, t), [theme, t]);

  const handleAddRecipes = async (selectedRecipes: AddedRecipe[]) => {
    try {
      const newIngredients = await Promise.all(
        selectedRecipes.map((item) => buildIngredientFromRecipe(item.meal, item.amountGrams))
      );
      setIngredients((prev) => [...prev, ...newIngredients]);
      clearError('ingredients');
    } catch (error) {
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
          buildIngredientFromFood(item.food, item.amount, t('meals.unknownFood'), {
            enteredUnit: item.enteredUnit,
            enteredAmount: item.enteredAmount,
            gramsPerMl: item.gramsPerMl,
          })
        )
      );
      setIngredients((prev) => [...prev, ...newIngredients]);
      clearError('ingredients');
      setIsAddFoodVisible(false);
    } catch (error) {
      handleError(error, 'CreateMealModal.handleAddFoods', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={discardGuard.requestClose}
      title={getTitle()}
      headerRight={
        !isQuickTrack && meal ? (
          <HeaderMenuButton onPress={() => setMealOptionsMenuVisible(true)} />
        ) : undefined
      }
      footer={
        <View className="px-4 pb-8 pt-2">
          <FormFooter
            label={getSaveLabel()}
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
        {draft.restored ? (
          <View className="mb-4">
            <DraftRestoredNotice onStartOver={handleStartOver} />
          </View>
        ) : null}
        {!isQuickTrack ? (
          <View className="mb-6">
            <TextInput
              label={t('food.createMeal.mealName')}
              value={mealName}
              onChangeText={setMealName}
              error={errors.name}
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
                    <SkinPressable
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
                    </SkinPressable>
                    <SkinPressable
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
                    </SkinPressable>
                  </View>
                </View>
              ) : (
                <SkinPressable
                  onPress={handlePickImage}
                  className="h-32 w-full flex-col items-center justify-center rounded-card border-2 border-dashed border-ink/10 bg-ink/5"
                >
                  <Camera size={theme.iconSize.xl} color={theme.colors.text.tertiary} />
                  <Text className="mt-2 text-sm text-text-tertiary">
                    {t('food.createMeal.addPhoto')}
                  </Text>
                </SkinPressable>
              )}
            </View>

            <View style={{ marginTop: theme.spacing.margin.lg }}>
              <TextInput
                label={t('common.description')}
                value={mealDescription}
                onChangeText={(value) => setField('mealDescription', value)}
                placeholder={t('food.createMeal.mealDescriptionPlaceholder')}
                multiline
                numberOfLines={4}
                selectTextOnFocus={false}
              />
            </View>

            {meal?.isArchived ? null : (
              <View style={{ marginTop: theme.spacing.margin.lg }}>
                <MealFavoriteToggle
                  value={isFavorite}
                  onValueChange={(value) => setField('isFavorite', value)}
                />
              </View>
            )}

            {aliasTarget ? (
              <View style={{ marginTop: theme.spacing.margin.lg }}>
                <NamesYouUseRow
                  count={aliases.list?.entries.length ?? null}
                  onEdit={() => setNamesVisible(true)}
                />
              </View>
            ) : null}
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
            onTabChange={(id) => setField('nutritionBasis', id as MealNutritionBasis)}
            showContainer={false}
          />
          {nutritionBasis === 'per_serving' || nutritionBasis === 'per_gram' ? (
            <>
              <TextInput
                label={t('food.foodDetails.servingName')}
                value={defaultPortionName}
                onChangeText={(value) => setField('defaultPortionName', value)}
                placeholder={t('food.foodDetails.servingNamePlaceholder')}
              />
              {nutritionBasis === 'per_serving' ? (
                <StepperInput
                  label={t('food.foodDetails.recipeServings')}
                  value={recipeServingsCount}
                  maxFractionDigits={0}
                  onIncrement={() => setField('recipeServingsCount', (prev) => prev + 1)}
                  onDecrement={() =>
                    setField('recipeServingsCount', (prev) => Math.max(1, prev - 1))
                  }
                  onChangeValue={(value) =>
                    setField('recipeServingsCount', Math.max(1, Math.round(value)))
                  }
                />
              ) : (
                <StepperInput
                  label={t('food.foodDetails.servingWeight', {
                    unit: massUnit,
                  })}
                  value={gramsToDisplay(servingGrams, units)}
                  onIncrement={() =>
                    setField('servingGrams', (prev) => Math.max(1, Math.round(prev + stepAmount)))
                  }
                  onDecrement={() =>
                    setField('servingGrams', (prev) => Math.max(1, Math.round(prev - stepAmount)))
                  }
                  onChangeValue={(displayVal) =>
                    setField(
                      'servingGrams',
                      Math.max(1, Math.round(displayToGrams(displayVal, units)))
                    )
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
                <SkinBox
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
                  <View style={{ marginRight: theme.spacing.padding.md }}>
                    <Sticker
                      size={theme.iconSize['5xl']}
                      flatInk={
                        item.kind === 'subrecipe'
                          ? theme.colors.accent.primary
                          : theme.colors.text.secondary
                      }
                      flatStyle={{
                        borderRadius: theme.spacing.padding['2half'],
                        backgroundColor: theme.colors.background.card,
                        borderWidth: theme.borderWidth.thin,
                        borderColor: theme.colors.border.light,
                      }}
                    >
                      {(tint) =>
                        item.kind === 'subrecipe' ? (
                          <BookOpen size={theme.iconSize.lg} color={tint} />
                        ) : (
                          <Apple size={theme.iconSize.lg} color={tint} />
                        )
                      }
                    </Sticker>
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
                </SkinBox>
              ))
            )}

            <View style={{ marginTop: theme.spacing.padding.sm }}>
              <ListAddButton
                label={
                  isQuickTrack
                    ? t('food.quickTrackMeal.addIngredient')
                    : t('food.createMeal.addFoodItem')
                }
                onPress={() => setIsAddFoodVisible(true)}
              />
            </View>
            <FieldError message={errors.ingredients} />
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
                setField('preparedWeightGrams', next > 0 ? next : undefined);
              }}
              onDecrement={() => {
                const current = preparedWeightGrams ?? totalMealGrams;
                const next = Math.round(current - stepAmount);
                setField('preparedWeightGrams', next > 0 ? next : undefined);
              }}
              onChangeValue={(displayVal) => {
                const grams = Math.round(displayToGrams(displayVal, units));
                setField('preparedWeightGrams', grams > 0 ? grams : undefined);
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

            <SkinBox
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
                accessibilityLabel={t('food.quickTrackMeal.saveToMyMeals')}
                value={saveToMyMeals}
                onValueChange={(value) => {
                  setField('saveToMyMeals', value);
                  clearError('name');
                }}
              />
            </SkinBox>

            {saveToMyMeals ? (
              <View className="mb-6">
                <TextInput
                  label={t('food.quickTrackMeal.mealName')}
                  value={mealName}
                  onChangeText={setMealName}
                  error={errors.name}
                  placeholder={t('food.quickTrackMeal.mealNamePlaceholder')}
                />
                <View style={{ marginTop: theme.spacing.margin.lg }}>
                  <TextInput
                    label={t('common.description')}
                    value={mealDescription}
                    onChangeText={(value) => setField('mealDescription', value)}
                    placeholder={t('food.createMeal.mealDescriptionPlaceholder')}
                    multiline
                    numberOfLines={4}
                    selectTextOnFocus={false}
                  />
                </View>
                <View style={{ marginTop: theme.spacing.margin.lg }}>
                  <MealFavoriteToggle
                    value={isFavorite}
                    onValueChange={(value) => setField('isFavorite', value)}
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
        {aliasTarget ? (
          <NamesYouUseSheet
            visible={namesVisible}
            onClose={() => setNamesVisible(false)}
            target={aliasTarget}
            aliases={aliases}
          />
        ) : null}
        <DiscardChangesModal {...discardGuard.confirmationProps} />
      </NestedModalScope>
    </FullScreenModal>
  );
}
