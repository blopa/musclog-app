import type { TFunction } from 'i18next';

import type { Units } from '@/constants/settings';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import type { DataLogDisplayItem, DataLogModalVariant } from './DataLogModal';

export type DataLogModalTranslations = {
  title: string;
  searchPlaceholder: string;
  noItemsText: string;
  noItemsDesc: string;
  endOfHistoryText: string;
  menuTitle: string;
  favoriteAddTitle: string;
  favoriteRemoveTitle: string;
  favoriteAddDesc: string;
  favoriteRemoveDesc: string;
  editTitle: string;
  editDesc: string;
  duplicateTitle: string;
  duplicateDesc: string;
  deleteTitle: string;
  deleteDesc: string;
  formatCaloriesMacros: (params: {
    calories: string;
    protein: number;
    carbs: number;
    fat: number;
  }) => string;
  formatItemSubtitle?: (item: DataLogDisplayItem) => string;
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

const COPY: Record<DataLogModalVariant, (input: CopyInput) => DataLogModalTranslations> = {
  meal: ({ t }) => ({
    title: t('food.meals.manageMealData.title'),
    searchPlaceholder: t('food.meals.manageMealData.searchPlaceholder'),
    noItemsText: t('food.meals.manageMealData.noMeals'),
    noItemsDesc: t('food.meals.manageMealData.noMealsDesc', 'Create custom meals to see them here'),
    endOfHistoryText: t('food.meals.manageMealData.endOfHistory'),
    menuTitle: t('food.meals.manageMealData.mealOptions'),
    favoriteAddTitle: t('food.meals.manageMealData.addToFavorites'),
    favoriteRemoveTitle: t('food.meals.manageMealData.removeFromFavorites'),
    favoriteAddDesc: t('food.meals.manageMealData.addToFavoritesDesc'),
    favoriteRemoveDesc: t('food.meals.manageMealData.removeFromFavoritesDesc'),
    editTitle: t('food.meals.manageMealData.editMeal'),
    editDesc: t('food.meals.manageMealData.editMealDesc'),
    duplicateTitle: t('food.meals.manageMealData.duplicateMeal'),
    duplicateDesc: t('food.meals.manageMealData.duplicateMealDesc'),
    deleteTitle: t('food.meals.manageMealData.deleteMeal'),
    deleteDesc: t('food.meals.manageMealData.deleteMealDesc'),
    formatCaloriesMacros: (params) => t('food.meals.manageMealData.caloriesMacrosFormat', params),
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
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('exercises.manageExerciseData.editExercise'),
    editDesc: t('exercises.manageExerciseData.editExerciseDesc'),
    duplicateTitle: t('exercises.manageExerciseData.duplicateExercise'),
    duplicateDesc: t('exercises.manageExerciseData.duplicateExerciseDesc'),
    deleteTitle: t('exercises.manageExerciseData.deleteExercise'),
    deleteDesc: t('exercises.manageExerciseData.deleteExerciseDesc'),
    formatCaloriesMacros: () => '',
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
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('workouts.manageWorkoutTemplateData.editTemplate'),
    editDesc: t('workouts.manageWorkoutTemplateData.editTemplateDesc'),
    duplicateTitle: t('workouts.manageWorkoutTemplateData.duplicateTemplate'),
    duplicateDesc: t('workouts.manageWorkoutTemplateData.duplicateTemplateDesc'),
    deleteTitle: t('workouts.manageWorkoutTemplateData.deleteTemplate'),
    deleteDesc: t('workouts.manageWorkoutTemplateData.deleteTemplateDesc'),
    formatCaloriesMacros: () => '',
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
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('workoutLog.manageWorkoutLogData.editWorkoutLog'),
    editDesc: t('workoutLog.manageWorkoutLogData.editWorkoutLogDesc'),
    duplicateTitle: t('workoutLog.manageWorkoutLogData.duplicateWorkoutLog'),
    duplicateDesc: t('workoutLog.manageWorkoutLogData.duplicateWorkoutLogDesc'),
    deleteTitle: t('workoutLog.manageWorkoutLogData.deleteWorkoutLog'),
    deleteDesc: t('workoutLog.manageWorkoutLogData.deleteWorkoutLogDesc'),
    formatCaloriesMacros: () => '',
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
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('bodyMetrics.manageMetricData.editEntry'),
    editDesc: t('bodyMetrics.manageMetricData.editEntryDesc'),
    duplicateTitle: t('bodyMetrics.manageMetricData.duplicateEntry'),
    duplicateDesc: t('bodyMetrics.manageMetricData.duplicateEntryDesc'),
    deleteTitle: t('bodyMetrics.manageMetricData.deleteEntry'),
    deleteDesc: t('bodyMetrics.manageMetricData.deleteEntryDesc'),
    formatCaloriesMacros: () => '',
    formatItemSubtitle: (item) => {
      const value = Number((item.metricValue ?? 0).toFixed(1));
      const unit = item.metricUnit ?? '';
      return unit ? `${value} ${unit}`.trim() : String(value);
    },
  }),
  nutrition_log: ({ t }) => ({
    title: t('nutrition.manageFoodData.title'),
    searchPlaceholder: t('nutrition.manageFoodData.searchPlaceholder'),
    noItemsText: t('nutrition.manageFoodData.noLogs'),
    noItemsDesc: t('nutrition.manageFoodData.noLogsDesc'),
    endOfHistoryText: t('nutrition.manageFoodData.endOfHistory'),
    menuTitle: t('nutrition.manageFoodData.foodOptions'),
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('nutrition.manageFoodData.editFoodEntry'),
    editDesc: t('nutrition.manageFoodData.editFoodEntryDesc'),
    duplicateTitle: t('nutrition.manageFoodData.duplicateEntry'),
    duplicateDesc: t('nutrition.manageFoodData.duplicateEntryDesc'),
    deleteTitle: t('nutrition.manageFoodData.deleteEntry'),
    deleteDesc: t('nutrition.manageFoodData.deleteEntryDesc'),
    formatCaloriesMacros: (params) => t('food.manageFoodData.caloriesMacrosFormat', params),
  }),
  food: ({ t }) => ({
    title: t('food.manageFoodLibrary.title'),
    searchPlaceholder: t('food.manageFoodLibrary.searchPlaceholder'),
    noItemsText: t('food.manageFoodLibrary.noFoods'),
    noItemsDesc: t('food.manageFoodLibrary.noFoodsDesc'),
    endOfHistoryText: t('food.manageFoodLibrary.endOfHistory'),
    menuTitle: t('food.manageFoodLibrary.foodOptions'),
    favoriteAddTitle: t('food.manageFoodLibrary.addToFavorites'),
    favoriteRemoveTitle: t('food.manageFoodLibrary.removeFromFavorites'),
    favoriteAddDesc: t('food.manageFoodLibrary.addToFavoritesDesc'),
    favoriteRemoveDesc: t('food.manageFoodLibrary.removeFromFavoritesDesc'),
    editTitle: t('food.manageFoodLibrary.editFood'),
    editDesc: t('food.manageFoodLibrary.editFoodDesc'),
    duplicateTitle: t('food.manageFoodLibrary.duplicateFood'),
    duplicateDesc: t('food.manageFoodLibrary.duplicateFoodDesc'),
    deleteTitle: t('food.manageFoodLibrary.deleteFood'),
    deleteDesc: t('food.manageFoodLibrary.deleteFoodDesc'),
    formatCaloriesMacros: (params) => t('food.manageFoodLibrary.caloriesMacrosFormat', params),
  }),
  foodPortion: ({ t, formatMass }) => ({
    title: t('food.managePortionData.title'),
    searchPlaceholder: t('food.managePortionData.searchPlaceholder'),
    noItemsText: t('food.managePortionData.noPortions'),
    noItemsDesc: t('food.managePortionData.noPortionsDesc'),
    endOfHistoryText: t('food.managePortionData.endOfHistory'),
    menuTitle: t('food.managePortionData.portionOptions'),
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('food.managePortionData.editPortion'),
    editDesc: t('food.managePortionData.editPortionDesc'),
    duplicateTitle: t('food.managePortionData.duplicatePortion'),
    duplicateDesc: t('food.managePortionData.duplicatePortionDesc'),
    deleteTitle: t('food.managePortionData.deletePortion'),
    deleteDesc: t('food.managePortionData.deletePortionDesc'),
    formatCaloriesMacros: () => '',
    formatItemSubtitle: (item) => formatMass(item.portionGramWeight ?? 0),
  }),
  nutritionGoal: ({ t, units, unitLabel, formatEnergyWithUnit }) => ({
    title: t('goalsManagement.manageGoalData.title'),
    searchPlaceholder: t('goalsManagement.manageGoalData.searchPlaceholder'),
    noItemsText: t('goalsManagement.manageGoalData.noGoals'),
    noItemsDesc: t('goalsManagement.manageGoalData.noGoalsDesc'),
    endOfHistoryText: t('goalsManagement.manageGoalData.endOfHistory'),
    menuTitle: t('goalsManagement.manageGoalData.goalOptions'),
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('goalsManagement.manageGoalData.editGoal'),
    editDesc: t('goalsManagement.manageGoalData.editGoalDesc'),
    duplicateTitle: t('goalsManagement.manageGoalData.duplicateGoal'),
    duplicateDesc: t('goalsManagement.manageGoalData.duplicateGoalDesc'),
    deleteTitle: t('goalsManagement.manageGoalData.deleteGoal'),
    deleteDesc: t('goalsManagement.manageGoalData.deleteGoalDesc'),
    formatCaloriesMacros: () => '',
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
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('goalsManagement.manageCheckinData.editCheckin'),
    editDesc: t('goalsManagement.manageCheckinData.editCheckinDesc'),
    duplicateTitle: '',
    duplicateDesc: '',
    deleteTitle: t('goalsManagement.manageCheckinData.deleteCheckin'),
    deleteDesc: t('goalsManagement.manageCheckinData.deleteCheckinDesc'),
    formatCaloriesMacros: () => '',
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
    favoriteAddTitle: '',
    favoriteRemoveTitle: '',
    favoriteAddDesc: '',
    favoriteRemoveDesc: '',
    editTitle: t('coach.chatMessages.editMessage'),
    editDesc: t('coach.chatMessages.editMessageDesc'),
    duplicateTitle: '',
    duplicateDesc: '',
    deleteTitle: t('coach.chatMessages.deleteMessage'),
    deleteDesc: t('coach.chatMessages.deleteMessageDesc'),
    formatCaloriesMacros: () => '',
    formatItemSubtitle: (item) => item.chatMessageText ?? '',
  }),
};

export function getDataLogModalTranslations(
  variant: DataLogModalVariant,
  t: TFunction,
  options: {
    units: Units;
    formatEnergyWithUnit: (kcal: number) => string;
    formatMass: (grams: number) => string;
  }
): DataLogModalTranslations {
  const weightUnitKey = options.units != null ? getWeightUnitI18nKey(options.units) : null;

  return COPY[variant]({
    t,
    units: options.units,
    unitLabel: weightUnitKey != null ? t(weightUnitKey) : 'kg',
    formatEnergyWithUnit: options.formatEnergyWithUnit,
    formatMass: options.formatMass,
  });
}
