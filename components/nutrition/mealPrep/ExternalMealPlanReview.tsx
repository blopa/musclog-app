import { CalendarDays, CircleAlert, CircleCheck, CircleHelp, Utensils } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { IconBadge } from 'platework/src/components/IconBadge';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { PlatedList } from 'platework/src/skin/PlatedList';
import { isPlated, listCardTone, listCardTones } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { IngredientReviewList } from '@/components/nutrition/IngredientReviewList';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';
import type {
  ResolvedMealPlan,
  ResolvedMealPlanIngredient,
} from '@/services/mealPlanIngredientResolution';
import type { MealPlanIngredientTarget, MealPlanLocalFoods } from '@/services/mealPlanReplacement';
import {
  externalMealPlanDate,
  externalMealServingNutrition,
} from '@/services/saveExternalMealPlan';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';
import { mealLabelKey } from '@/utils/mealTypes';

import { MealPrepMacroTiles } from './MealPrepMacroTiles';

const STATUS = {
  provider: { icon: CircleCheck, label: 'food.externalMealPlan.verified' },
  'provided-fallback': { icon: CircleAlert, label: 'food.externalMealPlan.providedFallback' },
  'ai-estimate': { icon: CircleHelp, label: 'food.externalMealPlan.aiEstimate' },
} as const;
const OWN_FOOD_STATUS = { icon: CircleCheck, label: 'food.estimateReview.yourFood' } as const;

type Recipe = ResolvedMealPlan['recipes'][number];

const DAY_COLUMN_WIDTH = 64;

function ScheduleSurface({ rows }: { rows: { key: string; content: ReactNode }[] }) {
  const theme = useTheme();
  if (isPlated(theme.skin)) {
    return (
      <PlatedList>
        {rows.map(({ key, content }) => (
          <View key={key} className="p-3">
            {content}
          </View>
        ))}
      </PlatedList>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-3">
        {rows.map(({ key, content }, index) => (
          <View key={key} className={index === 0 ? '' : 'border-t border-border-light pt-3'}>
            {content}
          </View>
        ))}
      </View>
    </GenericCard>
  );
}

function DayHeading({ date, index, beside }: { date: string; index: number; beside: boolean }) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);

  return (
    <View
      className={beside ? 'shrink-0 items-center gap-1' : 'flex-row items-center gap-2'}
      style={beside ? { width: DAY_COLUMN_WIDTH } : undefined}
    >
      {plated ? (
        <IconBadge
          icon={CalendarDays}
          tone={listCardTone(index)}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary10}
          size={theme.size['8']}
          radius={theme.borderRadius.control}
        />
      ) : (
        <CalendarDays size={theme.iconSize.sm} color={theme.colors.accent.primary} />
      )}
      <Text
        accessibilityRole="header"
        className={`text-sm font-semibold text-text-primary ${beside ? 'text-center' : ''}`}
        style={plated ? displayFont : undefined}
      >
        {date}
      </Text>
    </View>
  );
}

function IngredientStatus({
  ingredient,
  isOwnFood,
}: {
  ingredient: ResolvedMealPlanIngredient;
  isOwnFood: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { icon: StatusIcon, label } = isOwnFood
    ? OWN_FOOD_STATUS
    : STATUS[ingredient.nutritionStatus];
  const verified = isOwnFood || ingredient.nutritionStatus === 'provider';
  const statusColor = verified ? theme.colors.accent.primary : theme.colors.status.warning;

  return (
    <>
      <View className="flex-row items-start gap-1.5">
        <StatusIcon size={theme.iconSize.xs} color={statusColor} />
        <Text className="min-w-0 flex-1 text-xs text-text-secondary">
          {t(label, { source: ingredient.source === 'off' ? 'Open Food Facts' : 'USDA' })}
        </Text>
      </View>
      {ingredient.providerName && ingredient.providerName !== ingredient.name ? (
        <Text className="text-xs text-text-secondary">
          {t('food.externalMealPlan.catalogueName', { name: ingredient.providerName })}
        </Text>
      ) : null}
    </>
  );
}

type RecipeCardProps = {
  recipe: Recipe;
  index: number;
  localFoods: MealPlanLocalFoods;
  disabled: boolean;
  onChangeIngredient: (target: MealPlanIngredientTarget) => void;
};

function RecipeCard({ recipe, index, localFoods, disabled, onChangeIngredient }: RecipeCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { formatDecimal } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const intake = useIntakeMask();
  const nutrients = externalMealServingNutrition(recipe);
  const servings = t('meals.prep.servingsCount', {
    count: recipe.servings,
    amount: formatDecimal(recipe.servings, 2),
  });
  const details = (
    <>
      {recipe.instructions ? (
        <Text className="text-sm text-text-secondary">{recipe.instructions}</Text>
      ) : null}
      {!intake.isHidden ? (
        <View className="gap-2">
          <View className="flex-row flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <Text className="text-xs font-semibold text-text-secondary">
              {t('food.foodDetails.perServing')}
            </Text>
            <Text className="text-sm font-semibold tabular-nums text-text-primary">
              {formatEnergyWithUnit(nutrients.calories)}
            </Text>
          </View>
          <MealPrepMacroTiles values={nutrients} compact />
        </View>
      ) : null}
      <IngredientReviewList
        disabled={disabled}
        items={recipe.ingredients.map((ingredient, position) => ({
          key: `${ingredient.name}-${position}`,
          name: ingredient.name,
          amount: `${formatDecimal(ingredient.grams, 2)} g`,
          details: (
            <>
              {!intake.isHidden ? (
                <Text className="text-xs tabular-nums text-text-secondary">
                  {formatEnergyWithUnit(
                    (ingredient.nutritionPer100g.calories * ingredient.grams) / 100
                  )}
                </Text>
              ) : null}
              <IngredientStatus ingredient={ingredient} isOwnFood={localFoods.has(ingredient)} />
            </>
          ),
          changeTestID: `external-plan-change-${recipe.id}-${position}`,
          onChange: () => onChangeIngredient({ recipeId: recipe.id, index: position }),
        }))}
      />
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <PlatedBandCard
        {...listCardTones(index)}
        title={recipe.name}
        subtitle={servings}
        leading={
          <IconBadge
            icon={Utensils}
            tone="paper"
            color={theme.colors.accent.primary}
            backgroundColor={theme.colors.tint.primary10}
            radius={theme.borderRadius.control}
          />
        }
      >
        <View className="gap-3 p-3">{details}</View>
      </PlatedBandCard>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-3">
        <View className="flex-row items-center gap-3">
          <IconBadge
            icon={Utensils}
            tone="cyan"
            color={theme.colors.accent.primary}
            backgroundColor={theme.colors.tint.primary10}
          />
          <View className="min-w-0 flex-1">
            <Text
              accessibilityRole="header"
              className="text-base font-semibold text-text-primary"
              style={displayFont}
            >
              {recipe.name}
            </Text>
            <Text className="text-xs text-text-secondary">{servings}</Text>
          </View>
        </View>
        {details}
      </View>
    </GenericCard>
  );
}

type ExternalMealPlanReviewProps = {
  plan: ResolvedMealPlan;
  startDate: Date;
  localFoods: MealPlanLocalFoods;
  disabled?: boolean;
  onChangeIngredient: (target: MealPlanIngredientTarget) => void;
};

export function ExternalMealPlanReview({
  plan,
  startDate,
  localFoods,
  disabled = false,
  onChangeIngredient,
}: ExternalMealPlanReviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal, locale } = useFormatAppNumber();
  const cramped = useIsCramped();
  const entryIndent = isPlated(theme.skin) ? 'pl-10' : 'pl-6';
  const recipes = new Map(plan.recipes.map((recipe) => [recipe.id, recipe]));
  const days = new Map<number, ResolvedMealPlan['meals'][number][]>();
  for (const entry of plan.meals) {
    const slots = days.get(entry.day) ?? [];
    slots.push(entry);
    days.set(entry.day, slots);
  }

  const rows = [...days.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, entries], index) => {
      const heading = (
        <DayHeading
          index={index}
          beside={!cramped}
          date={formatLocalCalendarMonthDayShortIntl(externalMealPlanDate(startDate, day), locale)}
        />
      );
      const meals = entries.map((entry, entryIndex) => (
        <View
          className={cramped ? `gap-1 ${entryIndent}` : 'gap-1'}
          key={`${entry.mealType}-${entry.recipeId}-${entryIndex}`}
        >
          <Text className="text-sm font-medium text-text-primary">
            {recipes.get(entry.recipeId)?.name}
          </Text>
          <Text className="text-xs text-text-secondary">
            {t(mealLabelKey(entry.mealType))}
            {' · '}
            {t('meals.prep.servingsCount', {
              count: entry.servings,
              amount: formatDecimal(entry.servings, 2),
            })}
          </Text>
        </View>
      ));

      return {
        key: String(day),
        content: cramped ? (
          <View className="gap-2" testID={`external-plan-day-${day}`}>
            {heading}
            {meals}
          </View>
        ) : (
          <View className="flex-row items-start gap-3" testID={`external-plan-day-${day}`}>
            {heading}
            <View className="min-w-0 flex-1 gap-2">{meals}</View>
          </View>
        ),
      };
    });

  return (
    <>
      <View className="gap-3" testID="external-plan-schedule">
        <SectionLabel>{t('food.externalMealPlan.plannedMeals')}</SectionLabel>
        <ScheduleSurface rows={rows} />
      </View>
      <View className="gap-3" testID="external-plan-recipes">
        <View className="gap-1">
          <SectionLabel>{t('food.externalMealPlan.ingredients')}</SectionLabel>
          <Text className="text-sm text-text-secondary">
            {t('food.externalMealPlan.changeHint')}
          </Text>
        </View>
        {plan.recipes.map((recipe, index) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            index={index}
            localFoods={localFoods}
            disabled={disabled}
            onChangeIngredient={onChangeIngredient}
          />
        ))}
      </View>
    </>
  );
}
