import { CalendarDays, CircleAlert, CircleCheck, CircleHelp, Utensils } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedList } from '@/components/skin/PlatedList';
import { IconBadge } from '@/components/theme/IconBadge';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useSettings } from '@/hooks/useSettings';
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
import { isPlated, listCardTone } from '@/utils/skin';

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
          backgroundColor={theme.colors.accent.primary10}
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

function rowDivider(index: number, theme: ReturnType<typeof useTheme>) {
  if (index === 0) {
    return undefined;
  }

  const { skin } = theme;
  if (isPlated(skin)) {
    return { borderTopWidth: skin.outline.regular, borderTopColor: skin.tones.dark.outline };
  }

  return { borderTopWidth: 1, borderTopColor: theme.colors.border.light };
}

type IngredientRowProps = {
  recipeId: string;
  index: number;
  ingredient: ResolvedMealPlanIngredient;
  isOwnFood: boolean;
  disabled: boolean;
  onChange: (target: MealPlanIngredientTarget) => void;
};

function IngredientRow({
  recipeId,
  index,
  ingredient,
  isOwnFood,
  disabled,
  onChange,
}: IngredientRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const { icon: StatusIcon, label } = isOwnFood
    ? OWN_FOOD_STATUS
    : STATUS[ingredient.nutritionStatus];
  const verified = isOwnFood || ingredient.nutritionStatus === 'provider';
  const statusColor = verified ? theme.colors.accent.primary : theme.colors.status.warning;
  const divider = rowDivider(index, theme);

  return (
    <View className="gap-1 py-2" style={divider}>
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="min-w-0 flex-1 text-sm font-medium text-text-primary">
          {ingredient.name}
        </Text>
        <Text className="shrink-0 text-sm font-medium text-text-primary">
          {formatDecimal(ingredient.grams, 2)} g
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <View className="min-w-0 grow basis-[160px] gap-0.5">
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
        </View>
        <View className="ml-auto shrink-0">
          <TextButton
            label={t('food.estimateReview.change')}
            accessibilityLabel={t('food.estimateReview.changeFood', { name: ingredient.name })}
            disabled={disabled}
            testID={`external-plan-change-${recipeId}-${index}`}
            onPress={() => onChange({ recipeId, index })}
          />
        </View>
      </View>
    </View>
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
  const { intuitiveEatingMode } = useSettings();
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
      {!intuitiveEatingMode ? (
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
      <View>
        {recipe.ingredients.map((ingredient, position) => (
          <IngredientRow
            key={`${ingredient.name}-${position}`}
            recipeId={recipe.id}
            index={position}
            ingredient={ingredient}
            isOwnFood={localFoods.has(ingredient)}
            disabled={disabled}
            onChange={onChangeIngredient}
          />
        ))}
      </View>
    </>
  );

  if (isPlated(theme.skin)) {
    const tone = listCardTone(index);

    return (
      <PlatedBandCard
        tone={tone}
        plateTone={tone}
        title={recipe.name}
        subtitle={servings}
        leading={
          <IconBadge
            icon={Utensils}
            tone="paper"
            color={theme.colors.accent.primary}
            backgroundColor={theme.colors.accent.primary10}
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
            backgroundColor={theme.colors.accent.primary10}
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
            {t(`food.meals.${entry.mealType === 'snack' ? 'snacks' : entry.mealType}`)}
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
