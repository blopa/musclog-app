import { Plus } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import type Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { type ResolvedMeal, resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTableQuery } from '@/hooks/useTableQuery';
import { useTheme } from '@/hooks/useTheme';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { foodDayDateTime, foodToday } from '@/utils/foodDay';
import { formatRelativeDay } from '@/utils/formatDateLabels';
import { handleError } from '@/utils/handleError';
import { computeMealScaleFactor, defaultMealPortion } from '@/utils/mealPortion';
import { showUndoSnackbar } from '@/utils/undoSnackbar';

import { getMealTypeOptions } from './mealTypeOptions';

const NO_FAVORITES: ResolvedMeal[] = [];
const FAVORITE_MEAL_TABLES = ['meals', 'meal_foods', 'meal_subrecipes', 'foods', 'food_portions'];

async function loadFavoriteMeals(): Promise<ResolvedMeal[]> {
  const meals = await MealService.getFavoriteMeals();
  if (!meals.length) {
    return NO_FAVORITES;
  }

  const byName = [...meals].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
  const recipes = await resolveMeals(byName.map((meal) => meal.id));
  return [...recipes.values()];
}

export type FavoriteMealActions = {
  onFavoriteMealPress: (meal: Meal, mealType: MealType) => void;
  onLogged: () => void;
  onFirstNutritionLog: () => void;
  logDate?: Date;
};

type Props = FavoriteMealActions & { mealType: MealType; onClose: () => void };

const NEXT_CARD_PEEK = 20;
const MIN_PAIRED_CARD_WIDTH = 140;

function FavoriteCard({
  recipe,
  onEdit,
  onAdd,
  busy,
  loading,
}: {
  recipe: ResolvedMeal;
  onEdit: () => void;
  onAdd: (scale: number) => void;
  busy: boolean;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const intake = useIntakeMask();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const theme = useTheme();
  const { meal, totalNutrients } = recipe;
  const { failed, onError } = useImageFailed(meal.imageUrl);
  const { totalGrams: grams, amount } = defaultMealPortion(meal, recipe.rawGrams);
  const scale = computeMealScaleFactor(meal, amount, grams);
  const name = meal.name || t('meals.untitledMeal');
  let portion = t('meals.wholeRecipe');
  if (meal.resolvedNutritionBasis === 'per_serving') {
    portion = t('food.newCustomFood.oneServing');
  } else if (grams > 0) {
    portion = formatMass(grams * scale);
  }

  const canAdd =
    recipe.lines.length > 0 &&
    !recipe.issues.length &&
    (meal.resolvedNutritionBasis !== 'per_gram' || grams > 0);

  return (
    <GenericCard variant="flat">
      <View className="gap-2 p-3">
        <Pressable accessibilityRole="button" disabled={busy} onPress={onEdit} className="gap-1">
          <View className="flex-row items-center gap-2">
            {meal.imageUrl && !failed ? (
              <Image
                className="h-10 w-10 rounded-control"
                source={{ uri: meal.imageUrl }}
                onError={onError}
              />
            ) : (
              <MealMacroIcon macros={totalNutrients} size={theme.size[10]} id={meal.id} />
            )}
            <Text className="flex-1 text-sm font-semibold text-text-primary" numberOfLines={2}>
              {name}
            </Text>
          </View>
          <Text className="text-xs text-text-secondary">
            {intake.isHidden
              ? portion
              : t('common.joinBullet', {
                  first: portion,
                  second: formatEnergyWithUnit(totalNutrients.calories * scale, {
                    maximumFractionDigits: 0,
                  }),
                })}
          </Text>
        </Pressable>
        <Button
          label={t('common.a11y.add')}
          accessibilityLabel={t('common.joinBullet', { first: t('common.a11y.add'), second: name })}
          icon={Plus}
          size="sm"
          width="full"
          variant="secondaryGradient"
          disabled={busy || !canAdd}
          loading={loading}
          onPress={() => onAdd(scale)}
        />
      </View>
    </GenericCard>
  );
}

export function FavoriteMealShortcuts({
  mealType,
  logDate,
  onClose,
  onFavoriteMealPress,
  onLogged,
  onFirstNutritionLog,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const dateLocale = useDateFnsLocale();
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const pending = useRef(false);
  const isCramped = useIsCramped();
  const { width, fontScale, onLayout } = useMeasuredWidth();

  const { data: favorites } = useTableQuery({
    tables: FAVORITE_MEAL_TABLES,
    load: loadFavoriteMeals,
    empty: NO_FAVORITES,
    scope: 'FavoriteMealShortcuts.load',
  });

  if (!favorites.length) {
    return null;
  }

  const day = formatRelativeDay(
    (logDate ?? foodToday()).getTime(),
    t,
    dateLocale,
    undefined,
    foodToday()
  );
  const destination = getMealTypeOptions(theme, t).find((option) => option.id === mealType)?.label;

  async function add(recipe: ResolvedMeal, scale: number) {
    if (pending.current) {
      return;
    }

    pending.current = true;
    setAdding(recipe.meal.id);
    const now = new Date();
    let logs: NutritionLog[];
    try {
      logs = await FoodMealTrackingActionService.logResolvedMeal(
        recipe,
        mealType,
        scale,
        foodDayDateTime(logDate ?? foodToday(now), now)
      );
    } catch (error) {
      pending.current = false;
      setAdding(null);
      handleError(error, 'FavoriteMealShortcuts.add', {
        snackbarMessage: t('food.foodDetails.errorMessage'),
      });
      return;
    }

    showUndoSnackbar({
      message: t('meals.favoriteLogged', {
        name: recipe.meal.name || t('meals.untitledMeal'),
        meal: destination,
        day,
      }),
      context: 'FavoriteMealShortcuts.undo',
      undo: async () => {
        await NutritionService.deleteNutritionLogsBatch(logs);
        onLogged();
      },
    });
    onClose();
    onLogged();
    onFirstNutritionLog();
    confirmHaptic();
  }

  const canExpand = favorites.length > 1 && !isCramped;
  const stacked = expanded || !canExpand;
  let cardWidth: number = theme.size[40];
  if (width !== null) {
    const paired = (width - NEXT_CARD_PEEK) / 2;
    cardWidth = paired >= MIN_PAIRED_CARD_WIDTH * fontScale ? paired : width - NEXT_CARD_PEEK;
  }

  const cards = favorites.map((recipe) => (
    <View
      className={stacked ? 'w-full' : undefined}
      style={stacked ? undefined : { width: cardWidth }}
      key={recipe.meal.id}
    >
      <FavoriteCard
        recipe={recipe}
        busy={adding !== null}
        loading={adding === recipe.meal.id}
        onEdit={() => {
          onFavoriteMealPress(recipe.meal, mealType);
          onClose();
        }}
        onAdd={(scale) => void add(recipe, scale)}
      />
    </View>
  ));

  return (
    <View className="gap-2" onLayout={onLayout}>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <SectionLabel>
          {t('common.joinBullet', { first: t('foodSearch.filters.favorites'), second: day })}
        </SectionLabel>
        {canExpand ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            hitSlop={8}
            onPress={() => setExpanded(!expanded)}
          >
            <Text className="font-semibold text-accent-primary">
              {expanded ? t('meals.showLess') : t('common.seeAll')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {stacked ? (
        <View className="gap-2">{cards}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6">
          <View className="flex-row gap-3 px-6">{cards}</View>
        </ScrollView>
      )}
    </View>
  );
}
