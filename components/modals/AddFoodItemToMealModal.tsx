import { PlusCircle, ScanLine } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { EmptyResultsState } from '@/components/nutrition/mealPicker/EmptyResultsState';
import { FoodResultCard } from '@/components/nutrition/mealPicker/FoodResultCard';
import {
  countSelected,
  type PickerSelections,
  setSelectionValue,
  startingFoodAmount,
  startingRecipeGrams,
  toggleSelection,
} from '@/components/nutrition/mealPicker/pickerSelection';
import {
  type RecipeOption,
  RecipeResultCard,
} from '@/components/nutrition/mealPicker/RecipeResultCard';
import { Button } from '@/components/theme/Button';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { useFoods } from '@/hooks/useFoods';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';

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
  const [foodSelections, setFoodSelections] = useState<PickerSelections<FoodAmountValue>>({});
  const [recipeSelections, setRecipeSelections] = useState<PickerSelections<number>>({});
  const [recipeOptions, setRecipeOptions] = useState<RecipeOption[]>([]);
  const canAddRecipes = onAddRecipes !== undefined;

  const [showScannedFoodDetails, setShowScannedFoodDetails] = useSubModalVisibility(visible);
  const [scannedBarcode, setScannedBarcode] = useSubModalState<string | null>(visible, null);

  const { openScanner, scanner } = useBarcodeCameraModal(visible, (data) => {
    setScannedBarcode(data);
    setShowScannedFoodDetails(true);
  });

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
      })
      .catch((error) => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'AddFoodItemToMealModal.loadRecipes', { showSnackbar: false });
      });

    return () => {
      cancelled = true;
    };
  }, [visible, canAddRecipes, parentMealId]);

  const visibleRecipes = recipeOptions.filter((option) =>
    (option.meal.name ?? '').toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const selectedCount = countSelected(foodSelections) + countSelected(recipeSelections);

  const handleAdd = () => {
    const foodsToAdd = foods.flatMap((food): AddedFood[] => {
      const selection = foodSelections[food.id];

      return selection?.selected ? [{ food, ...selection.value }] : [];
    });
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

  const handleAddScannedFood = (scanned: { food: Food; amount: number }) => {
    onAddFoods?.([scanned]);
  };

  let resultsContent;
  if (canAddRecipes && tab === 'meals') {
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
        <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: theme.spacing.gap.md }}
          bottomOffset={16}
        >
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
          <View style={{ height: theme.size['100'] }} />
        </KeyboardAwareScrollView>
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
      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: theme.spacing.gap.md }}
        bottomOffset={16}
      >
        {foods.map((food) => {
          const selection = foodSelections[food.id];

          return (
            <FoodResultCard
              key={food.id}
              food={food}
              isSelected={!!selection?.selected}
              value={selection?.value ?? startingFoodAmount(food)}
              onToggle={() =>
                setFoodSelections((prev) =>
                  toggleSelection(prev, food.id, () => startingFoodAmount(food))
                )
              }
              onValueChange={(next) =>
                setFoodSelections((prev) => setSelectionValue(prev, food.id, next))
              }
            />
          );
        })}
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
        <View style={{ height: theme.size['100'] }} />
      </KeyboardAwareScrollView>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      scrollable={false}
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
      <View className="flex-1 px-4 py-2">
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
                    icon: ScanLine,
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
              count: canAddRecipes && tab === 'meals' ? visibleRecipes.length : foods.length,
            })}
          </Text>
        </View>

        {resultsContent}
      </View>
      {scanner}
      <ScannedFoodDetailsModal
        visible={showScannedFoodDetails}
        onClose={() => setShowScannedFoodDetails(false)}
        barcode={scannedBarcode || ''}
        onAddFood={handleAddScannedFood}
      />
    </FullScreenModal>
  );
}
