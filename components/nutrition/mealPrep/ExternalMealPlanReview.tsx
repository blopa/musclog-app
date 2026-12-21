import { CalendarDays, CircleAlert, CircleCheck, Sparkles, Utensils } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { SkinReadout } from '@/components/skin/SkinReadout';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { IconBadge } from '@/components/theme/IconBadge';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type { ResolvedMealPlan } from '@/services/mealPlanIngredientResolution';
import {
  externalMealPlanDate,
  externalMealServingNutrition,
} from '@/services/saveExternalMealPlan';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';
import { isPlated } from '@/utils/skin';

const STATUS = {
  provider: { icon: CircleCheck, label: 'food.externalMealPlan.verified' },
  'provided-fallback': { icon: CircleAlert, label: 'food.externalMealPlan.providedFallback' },
  'ai-estimate': { icon: Sparkles, label: 'food.externalMealPlan.aiEstimate' },
} as const;

function ReviewSurface({ children }: { children: ReactNode }) {
  const theme = useTheme();
  if (isPlated(theme.skin)) {
    return (
      <SkinSurface tone="dark" plate="none" radius={theme.borderRadius.card}>
        {children}
      </SkinSurface>
    );
  }

  return <GenericCard variant="flat">{children}</GenericCard>;
}

type Ingredient = ResolvedMealPlan['recipes'][number]['ingredients'][number];

function IngredientRow({ ingredient, first }: { ingredient: Ingredient; first: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const { icon: StatusIcon, label } = STATUS[ingredient.nutritionStatus];
  const statusColor =
    ingredient.nutritionStatus === 'provider'
      ? theme.colors.accent.primary
      : theme.colors.status.warning;
  const grams = formatDecimal(ingredient.grams, 2);

  return (
    <View className={first ? 'gap-1 py-2' : 'gap-1 border-t border-border-light py-2'}>
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="min-w-0 flex-1 text-sm font-medium text-text-primary">
          {ingredient.name}
        </Text>
        <Text className="shrink-0 text-sm font-medium text-text-primary">{grams} g</Text>
      </View>
      <View className="flex-row items-start gap-1.5">
        <StatusIcon size={theme.iconSize.xs} color={statusColor} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-xs text-text-secondary">
            {t(label, { source: ingredient.source === 'off' ? 'Open Food Facts' : 'USDA' })}
          </Text>
          {ingredient.providerName && ingredient.providerName !== ingredient.name ? (
            <Text className="text-xs text-text-secondary">
              {t('food.externalMealPlan.catalogueName', { name: ingredient.providerName })}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function ExternalMealPlanReview({
  plan,
  startDate,
}: {
  plan: ResolvedMealPlan;
  startDate: Date;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { formatDecimal, locale } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { intuitiveEatingMode } = useSettings();
  const recipes = new Map(plan.recipes.map((recipe) => [recipe.id, recipe]));
  const days = new Map<number, ResolvedMealPlan['meals'][number][]>();
  for (const entry of plan.meals) {
    const slots = days.get(entry.day) ?? [];
    slots.push(entry);
    days.set(entry.day, slots);
  }

  return (
    <>
      <View className="gap-3" testID="external-plan-schedule">
        <SectionLabel>{t('food.externalMealPlan.plannedMeals')}</SectionLabel>
        <ReviewSurface>
          <View className="gap-3 p-3">
            {[...days.entries()]
              .sort(([a], [b]) => a - b)
              .map(([day, entries], index) => {
                const date = formatLocalCalendarMonthDayShortIntl(
                  externalMealPlanDate(startDate, day),
                  locale
                );
                return (
                  <View
                    key={day}
                    className={index === 0 ? 'gap-2' : 'gap-2 border-t border-border-light pt-3'}
                  >
                    <View className="flex-row items-center gap-2">
                      <CalendarDays size={theme.iconSize.sm} color={theme.colors.accent.primary} />
                      <Text
                        accessibilityRole="header"
                        className="text-sm font-semibold text-text-primary"
                      >
                        {date}
                      </Text>
                    </View>
                    {entries.map((entry, entryIndex) => (
                      <View
                        className="gap-1 pl-6"
                        key={`${entry.mealType}-${entry.recipeId}-${entryIndex}`}
                      >
                        <Text className="text-sm font-medium text-text-primary">
                          {recipes.get(entry.recipeId)?.name}
                        </Text>
                        <Text className="text-xs text-text-secondary">
                          {t(
                            `food.meals.${entry.mealType === 'snack' ? 'snacks' : entry.mealType}`
                          )}
                          {' · '}
                          {t('meals.prep.servingsCount', {
                            count: entry.servings,
                            amount: formatDecimal(entry.servings, 2),
                          })}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              })}
          </View>
        </ReviewSurface>
      </View>
      <View className="gap-3" testID="external-plan-recipes">
        <SectionLabel>{t('food.externalMealPlan.ingredients')}</SectionLabel>
        {plan.recipes.map((recipe) => {
          const nutrients = externalMealServingNutrition(recipe);
          return (
            <ReviewSurface key={recipe.id}>
              <View className="gap-3 p-3">
                <View className="flex-row items-center gap-3">
                  <IconBadge
                    icon={Utensils}
                    tone="cyan"
                    color={theme.colors.accent.primary}
                    backgroundColor={theme.colors.accent.primary10}
                  />
                  <Text
                    accessibilityRole="header"
                    className="min-w-0 flex-1 text-base font-semibold text-text-primary"
                    style={displayFont}
                  >
                    {recipe.name}
                  </Text>
                </View>
                {recipe.instructions ? (
                  <Text className="text-sm text-text-secondary">{recipe.instructions}</Text>
                ) : null}
                {!intuitiveEatingMode ? (
                  <SkinReadout
                    accent={theme.colors.accent.primary}
                    background={theme.colors.background.primary}
                    padding={{ paddingHorizontal: 10, paddingVertical: 8 }}
                  >
                    <Text className="text-sm text-text-primary">
                      {t('food.externalMealPlan.perServing', {
                        energy: formatEnergyWithUnit(nutrients.calories),
                        protein: formatDecimal(nutrients.protein, 1),
                        carbs: formatDecimal(nutrients.carbs, 1),
                        fat: formatDecimal(nutrients.fat, 1),
                        fiber: formatDecimal(nutrients.fiber, 1),
                      })}
                    </Text>
                  </SkinReadout>
                ) : null}
                <View>
                  {recipe.ingredients.map((ingredient, index) => (
                    <IngredientRow
                      key={`${ingredient.name}-${index}`}
                      ingredient={ingredient}
                      first={index === 0}
                    />
                  ))}
                </View>
              </View>
            </ReviewSurface>
          );
        })}
      </View>
    </>
  );
}
