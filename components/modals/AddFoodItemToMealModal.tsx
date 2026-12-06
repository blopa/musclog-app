import { BookOpen, Check, PlusCircle, ScanLine } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { RecipeAmountInput } from '@/components/nutrition/RecipeAmountInput';
import { Button } from '@/components/theme/Button';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import { MealService } from '@/database/services/MealService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoods } from '@/hooks/useFoods';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';

import { FullScreenModal } from './FullScreenModal';
import { ScannedFoodDetailsModal } from './ScannedFoodDetailsModal';
import { useBarcodeCameraModal } from './useBarcodeCameraModal';

type FoodResultCardProps = {
  food: Food;
  isSelected: boolean;
  value: FoodAmountValue;
  onToggle: () => void;
  onValueChange: (value: FoodAmountValue) => void;
};

function FoodResultCard({ food, isSelected, value, onToggle, onValueChange }: FoodResultCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const isPerServing = food.resolvedNutritionBasis === 'per_serving';
  const amount = value.amount;
  const calories = formatRoundedDecimal(
    toDisplay(isPerServing ? food.calories * amount : (food.calories * amount) / 100),
    2
  );

  const calorieLabel = intuitiveEatingMode
    ? `0 ${unitLabel}`
    : `${isSelected ? calories : formatRoundedDecimal(toDisplay(food.calories), 2)} ${unitLabel}`;

  return (
    <View
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.md,
        padding: theme.spacing.padding.md,
        borderWidth: theme.borderWidth.thin,
        borderColor: isSelected ? theme.colors.accent.primary : theme.colors.border.light,
      }}
    >
      <Pressable onPress={onToggle} style={{ flexDirection: 'row', gap: theme.spacing.gap.md }}>
        <View style={{ paddingTop: theme.spacing.padding.xs }}>
          <View
            style={{
              width: theme.size.xl,
              height: theme.size.xl,
              borderRadius: theme.borderRadius.md,
              backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
              borderWidth: isSelected ? 0 : theme.borderWidth.medium,
              borderColor: theme.colors.text.tertiary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isSelected ? (
              <Check
                size={theme.iconSize.sm}
                color={theme.colors.text.onAccent}
                strokeWidth={theme.strokeWidth.thick}
              />
            ) : null}
          </View>
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: theme.spacing.gap.sm,
            }}
          >
            <Text
              style={{
                fontSize: theme.typography.fontSize.base,
                fontWeight: isSelected
                  ? theme.typography.fontWeight.bold
                  : theme.typography.fontWeight.medium,
                color: theme.colors.text.primary,
                flex: 1,
              }}
            >
              {food.name}
            </Text>
            <View
              style={{
                backgroundColor: isSelected
                  ? theme.colors.accent.primary10
                  : theme.colors.background.ink5,
                paddingHorizontal: theme.spacing.padding.sm,
                paddingVertical: theme.spacing.padding.xs,
                borderRadius: theme.borderRadius.md,
              }}
            >
              <Text
                style={[
                  {
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.bold,
                    color: isSelected ? theme.colors.accent.primary : theme.colors.text.secondary,
                  },
                  intuitiveEatingMode ? blurFilter(4) : undefined,
                ]}
              >
                {calorieLabel}
              </Text>
            </View>
          </View>

          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.primary,
              marginTop: theme.size.xs,
            }}
          >
            {food.brand ? `${food.brand} • ` : ''}
            {isPerServing ? t('food.foodDetails.perServing') : t('food.portions.100g')}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              gap: theme.spacing.gap.sm,
              marginTop: theme.spacing.gap.sm,
              opacity: isSelected ? 1 : theme.colors.opacity.strong,
            }}
          >
            <Text
              style={[
                {
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.text.primary,
                  fontWeight: theme.typography.fontWeight.medium,
                },
                intuitiveEatingMode ? blurFilter(4) : undefined,
              ]}
            >
              {t('foodSearch.macroProtein', {
                value: intuitiveEatingMode
                  ? '0'
                  : formatRoundedDecimal(
                      isPerServing ? food.protein * amount : (food.protein * amount) / 100,
                      2
                    ),
              })}
            </Text>
            <Text
              style={[
                {
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.text.primary,
                  fontWeight: theme.typography.fontWeight.medium,
                },
                intuitiveEatingMode ? blurFilter(4) : undefined,
              ]}
            >
              {t('foodSearch.macroCarbs', {
                value: intuitiveEatingMode
                  ? '0'
                  : formatRoundedDecimal(
                      isPerServing ? food.carbs * amount : (food.carbs * amount) / 100,
                      2
                    ),
              })}
            </Text>
            <Text
              style={[
                {
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.text.primary,
                  fontWeight: theme.typography.fontWeight.medium,
                },
                intuitiveEatingMode ? blurFilter(4) : undefined,
              ]}
            >
              {t('foodSearch.macroFat', {
                value: intuitiveEatingMode
                  ? '0'
                  : formatRoundedDecimal(
                      isPerServing ? food.fat * amount : (food.fat * amount) / 100,
                      2
                    ),
              })}
            </Text>
          </View>
        </View>
      </Pressable>

      {isSelected ? (
        <View
          style={{
            marginTop: theme.spacing.padding.md,
            paddingTop: theme.spacing.padding.md,
            borderTopWidth: theme.borderWidth.thin,
            borderStyle: 'dashed',
            borderColor: theme.colors.border.light,
          }}
        >
          <FoodAmountInput
            label={t('food.addFoodItemToMeal.amount')}
            foodName={food.name ?? t('food.unknownFood')}
            basis={isPerServing ? 'per_serving' : 'per_100g'}
            value={value}
            foodGramsPerMl={food.gramsPerMl}
            onChange={onValueChange}
          />
        </View>
      ) : null}
    </View>
  );
}

export type AddedFood = { food: Food } & FoodAmountValue;

export type AddedRecipe = { meal: Meal; amountGrams: number };

type RecipeOption = {
  meal: Meal;
  referenceGrams: number;
  calories: number;
};

type AddFoodItemToMealModalProps = {
  visible: boolean;
  onClose: () => void;
  onAddFoods?: (foods: AddedFood[]) => void;
  onAddRecipes?: (recipes: AddedRecipe[]) => void;
  parentMealId?: string | null;
};

type PickerTab = 'foods' | 'meals';

function startingValue(food: Food): FoodAmountValue {
  return { amount: food.resolvedNutritionBasis === 'per_serving' ? 1 : 100 };
}

function startingRecipeGrams(option: RecipeOption): number {
  const basis = option.meal.resolvedNutritionBasis;
  if (basis === 'per_serving') {
    return option.referenceGrams / Math.max(1, option.meal.recipeServingsCount ?? 1);
  }

  return option.referenceGrams;
}

type RecipeResultCardProps = {
  option: RecipeOption;
  isSelected: boolean;
  amountGrams: number;
  onToggle: () => void;
  onAmountChange: (grams: number) => void;
};

function RecipeResultCard({
  option,
  isSelected,
  amountGrams,
  onToggle,
  onAmountChange,
}: RecipeResultCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const scale = option.referenceGrams > 0 ? amountGrams / option.referenceGrams : 0;
  const calories = formatRoundedDecimal(toDisplay(option.calories * scale), 2);

  return (
    <View
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.md,
        padding: theme.spacing.padding.md,
        borderWidth: theme.borderWidth.thin,
        borderColor: isSelected ? theme.colors.accent.primary : theme.colors.border.light,
      }}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected }}
        onPress={onToggle}
        style={{ flexDirection: 'row', gap: theme.spacing.gap.md }}
        testID={`recipe-card-${option.meal.id}`}
      >
        <View style={{ paddingTop: theme.spacing.padding.xs }}>
          <View
            style={{
              width: theme.size.xl,
              height: theme.size.xl,
              borderRadius: theme.borderRadius.md,
              backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
              borderWidth: isSelected ? 0 : theme.borderWidth.medium,
              borderColor: theme.colors.text.tertiary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isSelected ? (
              <Check
                size={theme.iconSize.sm}
                color={theme.colors.text.onAccent}
                strokeWidth={theme.strokeWidth.thick}
              />
            ) : null}
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              fontSize: theme.typography.fontSize.base,
              fontWeight: isSelected
                ? theme.typography.fontWeight.bold
                : theme.typography.fontWeight.medium,
              color: theme.colors.text.primary,
            }}
          >
            {option.meal.name}
          </Text>
          <View className="mt-1 flex-row flex-wrap items-center gap-2">
            <BookOpen size={theme.iconSize.sm} color={theme.colors.text.secondary} />
            <Text
              style={[
                { fontSize: theme.typography.fontSize.xs, color: theme.colors.text.secondary },
                intuitiveEatingMode ? blurFilter(4) : undefined,
              ]}
            >
              {t('food.recipe.tag')} · {intuitiveEatingMode ? '0' : calories} {unitLabel}
            </Text>
          </View>
        </View>
      </Pressable>
      {isSelected ? (
        <View
          style={{
            marginTop: theme.spacing.padding.md,
            paddingTop: theme.spacing.padding.md,
            borderTopWidth: theme.borderWidth.thin,
            borderStyle: 'dashed',
            borderColor: theme.colors.border.light,
          }}
        >
          <RecipeAmountInput
            label={t('food.addFoodItemToMeal.amount')}
            basis={option.meal.resolvedNutritionBasis}
            referenceGrams={option.referenceGrams}
            recipeServingsCount={option.meal.recipeServingsCount ?? 1}
            amountGrams={amountGrams}
            onChange={onAmountChange}
          />
        </View>
      ) : null}
    </View>
  );
}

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
  const [selectedItems, setSelectedItems] = useState<
    Record<string, { selected: boolean; value: FoodAmountValue }>
  >({});
  const [selectedRecipes, setSelectedRecipes] = useState<
    Record<string, { selected: boolean; amountGrams: number }>
  >({});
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
      .then((meals) =>
        Promise.all(
          meals.map(async (meal) => {
            const [referenceGrams, totals] = await Promise.all([
              meal.getReferenceGrams(),
              meal.getTotalNutrients(),
            ]);

            return { meal, referenceGrams, calories: totals.calories };
          })
        )
      )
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

  const selectedCount =
    Object.values(selectedItems).filter((i) => i.selected).length +
    Object.values(selectedRecipes).filter((i) => i.selected).length;

  const toggleItem = (food: Food) => {
    setSelectedItems((prev) => {
      const current = prev[food.id] || { selected: false, value: startingValue(food) };

      return {
        ...prev,
        [food.id]: { ...current, selected: !current.selected },
      };
    });
  };

  const updateValue = (food: Food, value: FoodAmountValue) => {
    setSelectedItems((prev) => ({
      ...prev,
      [food.id]: { selected: prev[food.id]?.selected ?? true, value },
    }));
  };

  const toggleRecipe = (option: RecipeOption) => {
    setSelectedRecipes((prev) => {
      const current = prev[option.meal.id] || {
        selected: false,
        amountGrams: startingRecipeGrams(option),
      };

      return { ...prev, [option.meal.id]: { ...current, selected: !current.selected } };
    });
  };

  const updateRecipeAmount = (option: RecipeOption, amountGrams: number) => {
    setSelectedRecipes((prev) => ({
      ...prev,
      [option.meal.id]: { selected: prev[option.meal.id]?.selected ?? true, amountGrams },
    }));
  };

  const handleAdd = () => {
    const foodsToAdd = foods
      .filter((f) => selectedItems[f.id]?.selected)
      .map((f) => ({ food: f, ...selectedItems[f.id].value }));
    const recipesToAdd = recipeOptions
      .filter((option) => selectedRecipes[option.meal.id]?.selected)
      .map((option) => ({
        meal: option.meal,
        amountGrams: selectedRecipes[option.meal.id].amountGrams,
      }));
    onAddFoods?.(foodsToAdd);
    if (recipesToAdd.length > 0) {
      onAddRecipes?.(recipesToAdd);
    }

    onClose();
  };

  const handleAddScannedFood = (foodData: { food: any; amount: number }) => {
    onAddFoods?.([foodData]);
  };

  let resultsContent;
  if (canAddRecipes && tab === 'meals') {
    resultsContent =
      visibleRecipes.length === 0 ? (
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: theme.spacing.padding['4xl'],
          }}
        >
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              color: theme.colors.text.tertiary,
              textAlign: 'center',
            }}
          >
            {searchQuery.trim()
              ? t('food.addFoodItemToMeal.noResults')
              : t('food.addFoodItemToMeal.noRecipes')}
          </Text>
        </View>
      ) : (
        <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: theme.spacing.gap.md }}
          bottomOffset={16}
        >
          {visibleRecipes.map((option) => (
            <RecipeResultCard
              key={option.meal.id}
              option={option}
              isSelected={!!selectedRecipes[option.meal.id]?.selected}
              amountGrams={
                selectedRecipes[option.meal.id]?.amountGrams ?? startingRecipeGrams(option)
              }
              onToggle={() => toggleRecipe(option)}
              onAmountChange={(grams) => updateRecipeAmount(option, grams)}
            />
          ))}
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
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: theme.spacing.padding['4xl'],
        }}
      >
        <Text
          style={{
            fontSize: theme.typography.fontSize.sm,
            color: theme.colors.text.tertiary,
            textAlign: 'center',
          }}
        >
          {searchQuery.trim()
            ? t('food.addFoodItemToMeal.noResults')
            : t('food.addFoodItemToMeal.noFoods')}
        </Text>
      </View>
    );
  } else {
    resultsContent = (
      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: theme.spacing.gap.md }}
        bottomOffset={16}
      >
        {foods.map((food) => (
          <FoodResultCard
            key={food.id}
            food={food}
            isSelected={!!selectedItems[food.id]?.selected}
            value={selectedItems[food.id]?.value ?? startingValue(food)}
            onToggle={() => toggleItem(food)}
            onValueChange={(next) => updateValue(food, next)}
          />
        ))}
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
