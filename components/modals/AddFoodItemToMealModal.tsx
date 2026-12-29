import { Globe, PlusCircle, ScanBarcode } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { TextInput } from 'platework/src/components/TextInput';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { EmptyResultsState } from '@/components/nutrition/mealPicker/EmptyResultsState';
import { FoodResultCard } from '@/components/nutrition/mealPicker/FoodResultCard';
import {
  countSelected,
  ensureSelected,
  type PickerSelections,
  selectedValues,
  setSelectionValue,
  startingFoodAmount,
  startingRecipeGrams,
  toggleSelection,
} from '@/components/nutrition/mealPicker/pickerSelection';
import {
  type RecipeOption,
  RecipeResultCard,
} from '@/components/nutrition/mealPicker/RecipeResultCard';
import { useSnackbar } from '@/context/SnackbarContext';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { FoodService } from '@/database/services/FoodService';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { useFoods } from '@/hooks/useFoods';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { savePickedFood } from '@/services/pickedFoodIngredient';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

import CreateCustomFoodModal from './CreateCustomFoodModal';
import { FoodSearchModal } from './FoodSearchModal';
import { FullScreenModal } from './FullScreenModal';
import { ScannedFoodDetailsModal } from './ScannedFoodDetailsModal';
import { useBarcodeCameraModal } from './useBarcodeCameraModal';

export type AddedFood = { food: Food } & FoodAmountValue;

export type AddedRecipe = { meal: Meal; amountGrams: number };

type AddFoodItemToMealModalProps = {
  visible: boolean;
  onClose: () => void;
  onAddFoods?: (foods: AddedFood[]) => void;
  onAddRecipes?: (recipes: AddedRecipe[]) => void;
  parentMealId?: string | null;
};

type PickerTab = 'foods' | 'meals';

type FollowUp =
  | { kind: 'scanned'; barcode: string }
  | { kind: 'search'; query: string }
  | { kind: 'create'; barcode: string };

type FoodSelection = { food: Food; amount: FoodAmountValue };

export function AddFoodItemToMealModal({
  visible,
  onClose,
  onAddFoods,
  onAddRecipes,
  parentMealId = null,
}: AddFoodItemToMealModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<PickerTab>('foods');
  const [foodSelections, setFoodSelections] = useState<PickerSelections<FoodSelection>>({});
  const [recipeSelections, setRecipeSelections] = useState<PickerSelections<number>>({});
  const [recipeOptions, setRecipeOptions] = useState<RecipeOption[]>([]);
  const canAddRecipes = onAddRecipes !== undefined;

  const [followUp, setFollowUp] = useSubModalState<FollowUp | null>(visible, null);
  const { showSnackbar } = useSnackbar();
  const savingPick = useRef(false);

  const closeFollowUp = (kind: FollowUp['kind']) =>
    setFollowUp((current) => (current?.kind === kind ? null : current));

  const selectFood = (food: Food) => {
    setTab('foods');
    setFoodSelections((prev) =>
      ensureSelected(prev, food.id, () => ({ food, amount: startingFoodAmount(food) }))
    );
  };

  const handleFoodPicked = async (picked: UnifiedFoodResult) => {
    if (savingPick.current) {
      return;
    }

    savingPick.current = true;
    try {
      const food = await savePickedFood(picked);
      if (food === 'noNutrition') {
        showSnackbar('error', t('food.estimateReview.noNutrition'));
        return;
      }

      if (!food) {
        throw new Error('Picked food could not be saved');
      }

      selectFood(food);
      closeFollowUp('search');
    } catch (error) {
      handleError(error, 'AddFoodItemToMealModal.handleFoodPicked', {
        snackbarMessage: t('food.estimateReview.replaceFailed'),
      });
    } finally {
      savingPick.current = false;
    }
  };

  const handleBarcodeScanned = async (barcode: string) => {
    try {
      const ownFood = await FoodService.getFoodByBarcode(barcode);
      if (ownFood) {
        selectFood(ownFood);
        return;
      }

      setFollowUp({ kind: 'scanned', barcode });
    } catch (error) {
      handleError(error, 'AddFoodItemToMealModal.handleBarcodeScanned');
    }
  };

  const { openScanner, scanner } = useBarcodeCameraModal(
    visible,
    (data) => void handleBarcodeScanned(data)
  );

  const { foods, isLoading, isLoadingMore, hasMore, loadMore } = useFoods({
    mode: searchQuery.trim() ? 'search' : 'list',
    searchTerm: searchQuery.trim(),
    initialLimit: 10,
    visible,
  });

  useEffect(() => {
    if (!visible || !canAddRecipes) {
      return;
    }

    let cancelled = false;
    inBackground(
      MealService.getSubrecipeCandidates(parentMealId)
        .then(async (meals) => {
          const resolved = await resolveMeals(meals.map((meal) => meal.id));

          return meals.flatMap((meal): RecipeOption[] => {
            const view = resolved.get(meal.id);

            return view
              ? [
                  {
                    meal,
                    referenceGrams: view.referenceGrams,
                    calories: view.totalNutrients.calories,
                  },
                ]
              : [];
          });
        })
        .then((options) => {
          if (!cancelled) {
            setRecipeOptions(options.filter((option) => option.referenceGrams > 0));
          }
        }),
      'AddFoodItemToMealModal.loadRecipes'
    );

    return () => {
      cancelled = true;
    };
  }, [visible, canAddRecipes, parentMealId]);

  const visibleRecipes = recipeOptions.filter((option) =>
    (option.meal.name ?? '').toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const selectedCount = countSelected(foodSelections) + countSelected(recipeSelections);

  const handleAdd = () => {
    const foodsToAdd = selectedValues(foodSelections).map(({ food, amount }): AddedFood => ({
      food,
      ...amount,
    }));
    const recipesToAdd = recipeOptions.flatMap((option): AddedRecipe[] => {
      const selection = recipeSelections[option.meal.id];

      return selection?.selected ? [{ meal: option.meal, amountGrams: selection.value }] : [];
    });

    onAddFoods?.(foodsToAdd);
    if (recipesToAdd.length > 0) {
      onAddRecipes?.(recipesToAdd);
    }

    onClose();
  };

  const handleAddScannedFood = ({ food, ...amount }: AddedFood) => {
    setTab('foods');
    setFoodSelections((prev) =>
      setSelectionValue(
        ensureSelected(prev, food.id, () => ({ food, amount })),
        food.id,
        { food, amount }
      )
    );
  };

  const renderFoodCard = (food: Food) => {
    const selection = foodSelections[food.id];
    const startingSelection = () => ({ food, amount: startingFoodAmount(food) });

    return (
      <FoodResultCard
        key={food.id}
        food={food}
        isSelected={!!selection?.selected}
        value={selection?.value.amount ?? startingFoodAmount(food)}
        onToggle={() =>
          setFoodSelections((prev) => toggleSelection(prev, food.id, startingSelection))
        }
        onValueChange={(amount) =>
          setFoodSelections((prev) => setSelectionValue(prev, food.id, { food, amount }))
        }
      />
    );
  };

  const resultIds = new Set(isLoading ? [] : foods.map((food) => food.id));
  const selectedOutsideResults = selectedValues(foodSelections).filter(
    ({ food }) => !resultIds.has(food.id)
  );
  const hasNoFoods = !isLoading && foods.length === 0;
  const isMealsTab = canAddRecipes && tab === 'meals';

  let resultsContent;
  if (isMealsTab) {
    resultsContent =
      visibleRecipes.length === 0 ? (
        <EmptyResultsState
          message={
            searchQuery.trim()
              ? t('food.addFoodItemToMeal.noResults')
              : t('food.addFoodItemToMeal.noRecipes')
          }
        />
      ) : (
        <View className="gap-3">
          {visibleRecipes.map((option) => {
            const startingGrams = startingRecipeGrams(option.meal, option.referenceGrams);
            const selection = recipeSelections[option.meal.id];

            return (
              <RecipeResultCard
                key={option.meal.id}
                option={option}
                isSelected={!!selection?.selected}
                amountGrams={selection?.value ?? startingGrams}
                onToggle={() =>
                  setRecipeSelections((prev) =>
                    toggleSelection(prev, option.meal.id, () => startingGrams)
                  )
                }
                onAmountChange={(grams) =>
                  setRecipeSelections((prev) => setSelectionValue(prev, option.meal.id, grams))
                }
              />
            );
          })}
        </View>
      );
  } else if (isLoading) {
    resultsContent = (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: theme.spacing.padding['4xl'],
        }}
      >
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
  } else if (foods.length === 0) {
    resultsContent = (
      <EmptyResultsState
        message={
          searchQuery.trim()
            ? t('food.addFoodItemToMeal.noResults')
            : t('food.addFoodItemToMeal.noFoods')
        }
      />
    );
  } else {
    resultsContent = (
      <View className="gap-3">
        {foods.map(renderFoodCard)}
        {hasMore ? (
          <View className="py-3">
            <Button
              label={
                isLoadingMore
                  ? t('food.addFoodItemToMeal.loadingMore')
                  : t('food.addFoodItemToMeal.loadMore')
              }
              onPress={loadMore}
              size="sm"
              variant="outline"
              disabled={isLoadingMore}
              loading={isLoadingMore}
              width="full"
            />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('food.addFoodItemToMeal.title')}
      headerRight={
        <Text
          style={{
            fontSize: theme.typography.fontSize.sm,
            fontWeight: theme.typography.fontWeight.semibold,
            color: theme.colors.accent.primary,
          }}
        >
          {t('food.addFoodItemToMeal.selectedCount', { count: selectedCount })}
        </Text>
      }
      scrollViewKey={tab}
      fixedContent={
        <View className="px-4 pt-2">
          {canAddRecipes ? (
            <View className="mb-4">
              <SegmentedControl
                fullWidth
                options={[
                  { label: t('food.addFoodItemToMeal.tabFoods'), value: 'foods' },
                  { label: t('food.addFoodItemToMeal.tabMeals'), value: 'meals' },
                ]}
                value={tab}
                onValueChange={(next) => setTab(next as PickerTab)}
              />
            </View>
          ) : null}
          <View className="mb-6">
            <TextInput
              label={t('food.addFoodItemToMeal.searchFood')}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('food.addFoodItemToMeal.searchPlaceholder')}
              action={
                openScanner
                  ? {
                      icon: ScanBarcode,
                      accessibilityLabel: t('common.a11y.scanBarcode'),
                      onPress: openScanner,
                      color: theme.colors.accent.primary,
                    }
                  : undefined
              }
            />
          </View>
          <View className="mb-4 flex-row items-end justify-between px-1">
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.secondary,
              }}
            >
              {t('food.addFoodItemToMeal.searchResults')}
            </Text>
            <Text
              style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.text.tertiary }}
            >
              {t('food.addFoodItemToMeal.foundItems', {
                count: isMealsTab ? visibleRecipes.length : foods.length,
              })}
            </Text>
          </View>
        </View>
      }
      footer={
        <Button
          label={t('food.addFoodItemToMeal.addSelectedFoods', { count: selectedCount })}
          variant="gradientCta"
          size="md"
          width="full"
          icon={PlusCircle}
          onPress={handleAdd}
          style={{ position: 'relative' }}
        />
      }
    >
      <View className="px-4">
        {!isMealsTab && selectedOutsideResults.length > 0 ? (
          <View className="mb-6 gap-3">
            <Text className="px-1 text-xs font-semibold text-text-secondary">
              {t('food.addFoodItemToMeal.selected')}
            </Text>
            {selectedOutsideResults.map(({ food }) => renderFoodCard(food))}
          </View>
        ) : null}
        {resultsContent}
        {isMealsTab ? null : (
          <View className="py-3">
            <Button
              label={t('food.addFoodItemToMeal.searchOnline')}
              icon={Globe}
              size="sm"
              variant={hasNoFoods ? 'accent' : 'outline'}
              width="full"
              onPress={() => setFollowUp({ kind: 'search', query: searchQuery.trim() })}
            />
          </View>
        )}
      </View>
      {scanner}
      <ScannedFoodDetailsModal
        visible={followUp?.kind === 'scanned'}
        onClose={() => closeFollowUp('scanned')}
        barcode={followUp?.kind === 'scanned' ? followUp.barcode : ''}
        onAddFood={handleAddScannedFood}
        onSearchAgain={() => setFollowUp({ kind: 'search', query: searchQuery.trim() })}
        onCreateCustom={() =>
          setFollowUp((current) =>
            current?.kind === 'scanned' ? { kind: 'create', barcode: current.barcode } : current
          )
        }
      />
      {followUp?.kind === 'search' ? (
        <FoodSearchModal
          visible
          initialQuery={followUp.query}
          onClose={() => closeFollowUp('search')}
          onFoodPicked={(picked) => void handleFoodPicked(picked)}
        />
      ) : null}
      {followUp?.kind === 'create' ? (
        <CreateCustomFoodModal
          visible
          initialBarcode={followUp.barcode}
          onClose={() => closeFollowUp('create')}
          onFoodCreated={selectFood}
        />
      ) : null}
    </FullScreenModal>
  );
}
