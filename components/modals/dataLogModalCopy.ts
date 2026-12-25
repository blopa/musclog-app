import type { TFunction } from 'i18next';

import type { Units } from '@/constants/settings';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import type { DataLogItems, DataLogModalVariant } from './DataLogModal';

export type DataLogModalTranslations<Variant extends DataLogModalVariant> = {
  title: string;
  searchPlaceholder: string;
  noItemsText: string;
  noItemsDesc: string;
  endOfHistoryText: string;
  menuTitle: string;
  favorite?: {
    addTitle: string;
    removeTitle: string;
    addDesc: string;
    removeDesc: string;
  };
  editTitle: string;
  editDesc: string;
  duplicate?: { title: string; description: string };
  deleteTitle: string;
  deleteDesc: string;
  formatItemSubtitle: (item: DataLogItems[Variant]) => string;
};

function formatWorkoutVolume(
  totalVolume: number | undefined,
  units: Units | undefined,
  unitLabel: string,
  t: TFunction
): string {
  if (totalVolume == null) {
    return '—';
  }

  const displayVolume =
    units != null ? Number(kgToDisplay(totalVolume, units).toFixed(1)) : totalVolume;

  return t('workoutLog.manageWorkoutLogData.volumeFormat', {
    volume: displayVolume,
    unit: unitLabel,
  });
}

type CopyInput = {
  t: TFunction;
  units: Units;
  unitLabel: string;
  formatEnergyWithUnit: (kcal: number) => string;
  formatMass: (grams: number) => string;
};

const caloriesMacrosSubtitle =
  (t: TFunction, key: string, formatEnergyWithUnit: (kcal: number) => string) =>
  (item: Pick<DataLogItems['food'], 'calories' | 'protein' | 'carbs' | 'fat'>) =>
    t(key, {
      calories: formatEnergyWithUnit(item.calories ?? 0),
      protein: Number((item.protein ?? 0).toFixed(1)),
      carbs: Number((item.carbs ?? 0).toFixed(1)),
      fat: Number((item.fat ?? 0).toFixed(1)),
    });

const COPY: {
  [Variant in DataLogModalVariant]: (input: CopyInput) => DataLogModalTranslations<Variant>;
} = {
  meal: ({ t, formatEnergyWithUnit }) => ({
    title: t('food.meals.manageMealData.title'),
    searchPlaceholder: t('food.meals.manageMealData.searchPlaceholder'),
    noItemsText: t('food.meals.manageMealData.noMeals'),
    noItemsDesc: t('food.meals.manageMealData.noMealsDesc', 'Create custom meals to see them here'),
    endOfHistoryText: t('food.meals.manageMealData.endOfHistory'),
    menuTitle: t('food.meals.manageMealData.mealOptions'),
    favorite: {
      addTitle: t('food.meals.manageMealData.addToFavorites'),
      removeTitle: t('food.meals.manageMealData.removeFromFavorites'),
      addDesc: t('food.meals.manageMealData.addToFavoritesDesc'),
      removeDesc: t('food.meals.manageMealData.removeFromFavoritesDesc'),
    },
    editTitle: t('food.meals.manageMealData.editMeal'),
    editDesc: t('food.meals.manageMealData.editMealDesc'),
    duplicate: {
      title: t('food.meals.manageMealData.duplicateMeal'),
      description: t('food.meals.manageMealData.duplicateMealDesc'),
    },
    deleteTitle: t('food.meals.manageMealData.deleteMeal'),
    deleteDesc: t('food.meals.manageMealData.deleteMealDesc'),
    formatItemSubtitle: caloriesMacrosSubtitle(
      t,
      'food.meals.manageMealData.caloriesMacrosFormat',
      formatEnergyWithUnit
    ),
  }),
  exercise: ({ t }) => ({
    title: t('exercises.manageExerciseData.title'),
    searchPlaceholder: t('exercises.manageExerciseData.searchPlaceholder'),
    noItemsText: t('exercises.manageExerciseData.noExercises'),
    noItemsDesc: t(
      'exercises.manageExerciseData.noExercisesDesc',
      'Create custom exercises to see them here'
    ),
    endOfHistoryText: t('exercises.manageExerciseData.endOfHistory'),
    menuTitle: t('exercises.manageExerciseData.exerciseOptions'),
    editTitle: t('exercises.manageExerciseData.editExercise'),
    editDesc: t('exercises.manageExerciseData.editExerciseDesc'),
    duplicate: {
      title: t('exercises.manageExerciseData.duplicateExercise'),
      description: t('exercises.manageExerciseData.duplicateExerciseDesc'),
    },
    deleteTitle: t('exercises.manageExerciseData.deleteExercise'),
    deleteDesc: t('exercises.manageExerciseData.deleteExerciseDesc'),
    formatItemSubtitle: (item) => {
      const muscleGroupRaw = (item.muscleGroup ?? 'other').toLowerCase();
      const muscleGroup = t(`exercises.muscleGroups.${muscleGroupRaw}`);

      const equipmentTypeRaw = (item.equipmentType ?? 'other').toLowerCase();
      const equipmentType = t(`exercises.equipmentTypes.${equipmentTypeRaw}`);

      return t('exercises.manageExerciseData.detailFormat', {
        muscleGroup,
        equipment: equipmentType,
      });
    },
  }),
  workoutTemplate: ({ t }) => ({
    title: t('workouts.manageWorkoutTemplateData.title'),
    searchPlaceholder: t('workouts.manageWorkoutTemplateData.searchPlaceholder'),
    noItemsText: t('workouts.manageWorkoutTemplateData.noTemplates'),
    noItemsDesc: t(
      'workouts.manageWorkoutTemplateData.noTemplatesDesc',
      'Create workout templates to see them here'
    ),
    endOfHistoryText: t('workouts.manageWorkoutTemplateData.endOfHistory'),
    menuTitle: t('workouts.manageWorkoutTemplateData.templateOptions'),
    editTitle: t('workouts.manageWorkoutTemplateData.editTemplate'),
    editDesc: t('workouts.manageWorkoutTemplateData.editTemplateDesc'),
    duplicate: {
      title: t('workouts.manageWorkoutTemplateData.duplicateTemplate'),
      description: t('workouts.manageWorkoutTemplateData.duplicateTemplateDesc'),
    },
    deleteTitle: t('workouts.manageWorkoutTemplateData.deleteTemplate'),
    deleteDesc: t('workouts.manageWorkoutTemplateData.deleteTemplateDesc'),
    formatItemSubtitle: (item) =>
      item.description ?? t('workouts.manageWorkoutTemplateData.noDescription'),
  }),
  workoutLog: ({ t, units, unitLabel }) => ({
    title: t('workoutLog.manageWorkoutLogData.title'),
    searchPlaceholder: t('workoutLog.manageWorkoutLogData.searchPlaceholder'),
    noItemsText: t('workoutLog.manageWorkoutLogData.noWorkoutLogs'),
    noItemsDesc: t(
      'workoutLog.manageWorkoutLogData.noWorkoutLogsDesc',
      'Complete workouts to see them here'
    ),
    endOfHistoryText: t('workoutLog.manageWorkoutLogData.endOfHistory'),
    menuTitle: t('workoutLog.manageWorkoutLogData.workoutLogOptions'),
    editTitle: t('workoutLog.manageWorkoutLogData.editWorkoutLog'),
    editDesc: t('workoutLog.manageWorkoutLogData.editWorkoutLogDesc'),
    deleteTitle: t('workoutLog.manageWorkoutLogData.deleteWorkoutLog'),
    deleteDesc: t('workoutLog.manageWorkoutLogData.deleteWorkoutLogDesc'),
    formatItemSubtitle: (item) =>
      t('workoutLog.manageWorkoutLogData.detailFormat', {
        status: item.isCompleted
          ? t('workoutLog.manageWorkoutLogData.statusCompleted')
          : t('workoutLog.manageWorkoutLogData.statusInProgress'),
        volume: formatWorkoutVolume(item.totalVolume, units, unitLabel, t),
      }),
  }),
  userMetric: ({ t }) => ({
    title: t('bodyMetrics.manageMetricData.title'),
    searchPlaceholder: t('bodyMetrics.manageMetricData.searchPlaceholder'),
    noItemsText: t('bodyMetrics.manageMetricData.noEntries'),
    noItemsDesc: t('bodyMetrics.manageMetricData.noEntriesDesc'),
    endOfHistoryText: t('bodyMetrics.manageMetricData.endOfHistory'),
    menuTitle: t('bodyMetrics.manageMetricData.metricOptions'),
    editTitle: t('bodyMetrics.manageMetricData.editEntry'),
    editDesc: t('bodyMetrics.manageMetricData.editEntryDesc'),
    deleteTitle: t('bodyMetrics.manageMetricData.deleteEntry'),
    deleteDesc: t('bodyMetrics.manageMetricData.deleteEntryDesc'),
    formatItemSubtitle: (item) => {
      const value = Number((item.metricValue ?? 0).toFixed(1));
      const unit = item.metricUnit ?? '';
      return unit ? `${value} ${unit}`.trim() : String(value);
    },
  }),
  nutrition_log: ({ t, formatEnergyWithUnit }) => ({
    title: t('nutrition.manageFoodData.title'),
    searchPlaceholder: t('nutrition.manageFoodData.searchPlaceholder'),
    noItemsText: t('nutrition.manageFoodData.noLogs'),
    noItemsDesc: t('nutrition.manageFoodData.noLogsDesc'),
    endOfHistoryText: t('nutrition.manageFoodData.endOfHistory'),
    menuTitle: t('nutrition.manageFoodData.foodOptions'),
    editTitle: t('nutrition.manageFoodData.editFoodEntry'),
    editDesc: t('nutrition.manageFoodData.editFoodEntryDesc'),
    duplicate: {
      title: t('nutrition.manageFoodData.duplicateEntry'),
      description: t('nutrition.manageFoodData.duplicateEntryDesc'),
    },
    deleteTitle: t('nutrition.manageFoodData.deleteEntry'),
    deleteDesc: t('nutrition.manageFoodData.deleteEntryDesc'),
    formatItemSubtitle: caloriesMacrosSubtitle(
      t,
      'food.manageFoodData.caloriesMacrosFormat',
      formatEnergyWithUnit
    ),
  }),
  food: ({ t, formatEnergyWithUnit }) => ({
    title: t('food.manageFoodLibrary.title'),
    searchPlaceholder: t('food.manageFoodLibrary.searchPlaceholder'),
    noItemsText: t('food.manageFoodLibrary.noFoods'),
    noItemsDesc: t('food.manageFoodLibrary.noFoodsDesc'),
    endOfHistoryText: t('food.manageFoodLibrary.endOfHistory'),
    menuTitle: t('food.manageFoodLibrary.foodOptions'),
    favorite: {
      addTitle: t('food.manageFoodLibrary.addToFavorites'),
      removeTitle: t('food.manageFoodLibrary.removeFromFavorites'),
      addDesc: t('food.manageFoodLibrary.addToFavoritesDesc'),
      removeDesc: t('food.manageFoodLibrary.removeFromFavoritesDesc'),
    },
    editTitle: t('food.manageFoodLibrary.editFood'),
    editDesc: t('food.manageFoodLibrary.editFoodDesc'),
    duplicate: {
      title: t('food.manageFoodLibrary.duplicateFood'),
      description: t('food.manageFoodLibrary.duplicateFoodDesc'),
    },
    deleteTitle: t('food.manageFoodLibrary.deleteFood'),
    deleteDesc: t('food.manageFoodLibrary.deleteFoodDesc'),
    formatItemSubtitle: caloriesMacrosSubtitle(
      t,
      'food.manageFoodLibrary.caloriesMacrosFormat',
      formatEnergyWithUnit
    ),
  }),
  foodPortion: ({ t, formatMass }) => ({
    title: t('food.managePortionData.title'),
    searchPlaceholder: t('food.managePortionData.searchPlaceholder'),
    noItemsText: t('food.managePortionData.noPortions'),
    noItemsDesc: t('food.managePortionData.noPortionsDesc'),
    endOfHistoryText: t('food.managePortionData.endOfHistory'),
    menuTitle: t('food.managePortionData.portionOptions'),
    editTitle: t('food.managePortionData.editPortion'),
    editDesc: t('food.managePortionData.editPortionDesc'),
    duplicate: {
      title: t('food.managePortionData.duplicatePortion'),
      description: t('food.managePortionData.duplicatePortionDesc'),
    },
    deleteTitle: t('food.managePortionData.deletePortion'),
    deleteDesc: t('food.managePortionData.deletePortionDesc'),
    formatItemSubtitle: (item) => formatMass(item.portionGramWeight ?? 0),
  }),
  nutritionGoal: ({ t, units, unitLabel, formatEnergyWithUnit }) => ({
    title: t('goalsManagement.manageGoalData.title'),
    searchPlaceholder: t('goalsManagement.manageGoalData.searchPlaceholder'),
    noItemsText: t('goalsManagement.manageGoalData.noGoals'),
    noItemsDesc: t('goalsManagement.manageGoalData.noGoalsDesc'),
    endOfHistoryText: t('goalsManagement.manageGoalData.endOfHistory'),
    menuTitle: t('goalsManagement.manageGoalData.goalOptions'),
    editTitle: t('goalsManagement.manageGoalData.editGoal'),
    editDesc: t('goalsManagement.manageGoalData.editGoalDesc'),
    deleteTitle: t('goalsManagement.manageGoalData.deleteGoal'),
    deleteDesc: t('goalsManagement.manageGoalData.deleteGoalDesc'),
    formatItemSubtitle: (item) => {
      let targetWeight: number | null = null;
      if (item.goalTargetWeight != null) {
        const weight =
          units != null ? kgToDisplay(item.goalTargetWeight, units) : item.goalTargetWeight;
        targetWeight = Number(weight.toFixed(1));
      }

      if (item.isDynamic) {
        const base = t('common.joinBullet', {
          first: t('nutritionGoals.dynamicBadge'),
          second: item.goalEatingPhase ?? '',
        });
        return targetWeight != null
          ? t('common.joinBullet', { first: base, second: `${targetWeight} ${unitLabel}` })
          : base;
      }

      return t('goalsManagement.manageGoalData.subtitleFormat', {
        calories: formatEnergyWithUnit(item.goalCalories ?? 0),
        phase: item.goalEatingPhase ?? '',
        targetWeight: targetWeight ?? t('exerciseGoals.creation.notSet'),
        unit: targetWeight != null ? unitLabel : '',
      });
    },
  }),
  nutritionCheckin: ({ t, units, unitLabel }) => ({
    title: t('goalsManagement.manageCheckinData.title'),
    searchPlaceholder: t('goalsManagement.manageCheckinData.searchPlaceholder'),
    noItemsText: t('goalsManagement.manageCheckinData.noCheckins'),
    noItemsDesc: t('goalsManagement.manageCheckinData.noCheckinsDesc'),
    endOfHistoryText: t('goalsManagement.manageCheckinData.endOfHistory'),
    menuTitle: t('goalsManagement.manageCheckinData.checkinOptions'),
    editTitle: t('goalsManagement.manageCheckinData.editCheckin'),
    editDesc: t('goalsManagement.manageCheckinData.editCheckinDesc'),
    deleteTitle: t('goalsManagement.manageCheckinData.deleteCheckin'),
    deleteDesc: t('goalsManagement.manageCheckinData.deleteCheckinDesc'),
    formatItemSubtitle: (item) => {
      const base = t('goalsManagement.manageCheckinData.subtitleFormat', {
        targetWeight:
          units != null && item.checkinTargetWeight != null
            ? Number(kgToDisplay(item.checkinTargetWeight, units).toFixed(1))
            : Number((item.checkinTargetWeight ?? 0).toFixed(1)),
        targetBodyFat: Number((item.checkinTargetBodyFat ?? 0).toFixed(1)),
        unit: unitLabel,
      });
      const statusLabel = t(`nutrition.checkin.status.${item.status ?? 'pending'}`);
      return t('common.joinBullet', { first: base, second: statusLabel });
    },
  }),
  chatMessage: ({ t }) => ({
    title: t('coach.chatMessages.title'),
    searchPlaceholder: t('coach.chatMessages.searchPlaceholder'),
    noItemsText: t('coach.chatMessages.noMessages'),
    noItemsDesc: t('coach.chatMessages.noMessagesDesc'),
    endOfHistoryText: t('coach.chatMessages.endOfHistory'),
    menuTitle: t('coach.chatMessages.messageOptions'),
    editTitle: t('coach.chatMessages.editMessage'),
    editDesc: t('coach.chatMessages.editMessageDesc'),
    deleteTitle: t('coach.chatMessages.deleteMessage'),
    deleteDesc: t('coach.chatMessages.deleteMessageDesc'),
    formatItemSubtitle: (item) => item.messageText,
  }),
};

const INTAKE_SUBTITLE_VARIANTS: ReadonlySet<DataLogModalVariant> = new Set([
  'meal',
  'food',
  'nutrition_log',
]);

export function getDataLogModalTranslations<Variant extends DataLogModalVariant>(
  variant: Variant,
  t: TFunction,
  options: {
    units: Units;
    formatEnergyWithUnit: (kcal: number) => string;
    formatMass: (grams: number) => string;
    hideAmounts: boolean;
  }
): DataLogModalTranslations<Variant> {
  const weightUnitKey = options.units != null ? getWeightUnitI18nKey(options.units) : null;

  const copy = COPY[variant]({
    t,
    units: options.units,
    unitLabel: weightUnitKey != null ? t(weightUnitKey) : 'kg',
    formatEnergyWithUnit: options.formatEnergyWithUnit,
    formatMass: options.formatMass,
  });

  return options.hideAmounts && INTAKE_SUBTITLE_VARIANTS.has(variant)
    ? { ...copy, formatItemSubtitle: () => '' }
    : copy;
}
