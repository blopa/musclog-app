import type { FoodSource } from '@/constants/settings';
import type { WorkoutType } from '@/constants/workoutTypes';
import type { EquipmentType, ExerciseSource } from '@/database/models/Exercise';
import {
  type MuscleGroupFilterId,
  muscleGroupsOfFilters,
} from '@/database/models/muscleGroupFamily';
import type { MealType } from '@/database/models/NutritionLog';
import type { ExerciseListFilters } from '@/database/services/ExerciseService';
import type { FoodListFilters } from '@/database/services/FoodService';
import type { NutritionLogListFilters } from '@/database/services/NutritionService';
import type { WorkoutHistoryFilters } from '@/database/services/WorkoutService';
import {
  localDayClosedRangeForLastCalendarDays,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';
import { foodToday } from '@/utils/foodDay';

export const DATE_RANGE_PRESETS = ['all', '7d', '30d', '90d'] as const;
export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

const PRESET_DAYS: Record<Exclude<DateRangePreset, 'all'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

export type DataLogFilterVariant =
  'nutrition_log' | 'food' | 'exercise' | 'workoutLog' | 'userMetric';

export type FilterField =
  'range' | 'mealTypes' | 'sources' | 'favorites' | 'muscleGroups' | 'equipmentTypes' | 'types';

export type DataLogFilterState = {
  readonly variant: DataLogFilterVariant;
  readonly selected: Readonly<Partial<Record<FilterField, readonly string[]>>>;
};

export const EMPTY_FILTERS: Record<DataLogFilterVariant, DataLogFilterState> = {
  nutrition_log: { variant: 'nutrition_log', selected: {} },
  food: { variant: 'food', selected: {} },
  exercise: { variant: 'exercise', selected: {} },
  workoutLog: { variant: 'workoutLog', selected: {} },
  userMetric: { variant: 'userMetric', selected: {} },
};

type FilterOption = { id: string; labelKey: string };

export type FilterSection =
  | {
      kind: 'single';
      field: FilterField;
      titleKey: string;
      allLabelKey: string;
      options: readonly FilterOption[];
    }
  | { kind: 'multi'; field: FilterField; titleKey?: string; options: readonly FilterOption[] };

const RANGE_LABEL_KEYS: Record<Exclude<DateRangePreset, 'all'>, string> = {
  '7d': 'common.dataLogFilters.range.7d',
  '30d': 'common.dataLogFilters.range.30d',
  '90d': 'common.dataLogFilters.range.90d',
};

const MEAL_TYPE_LABEL_KEYS: Record<MealType, string> = {
  breakfast: 'food.meals.breakfast',
  lunch: 'food.meals.lunch',
  dinner: 'food.meals.dinner',
  snack: 'food.meals.snack',
  other: 'food.meals.other',
};

const FOOD_SOURCE_LABEL_KEYS: Record<FoodSource, string> = {
  user: 'common.dataLogFilters.foodSource.user',
  foundation: 'common.dataLogFilters.foodSource.foundation',
  openfood: 'common.dataLogFilters.foodSource.openfood',
  usda: 'common.dataLogFilters.foodSource.usda',
  cnf: 'common.dataLogFilters.foodSource.cnf',
  musclog: 'common.dataLogFilters.foodSource.musclog',
  ai: 'common.dataLogFilters.foodSource.ai',
};

const EXERCISE_SOURCE_LABEL_KEYS: Record<ExerciseSource, string> = {
  app: 'common.dataLogFilters.exerciseSource.app',
  user: 'common.dataLogFilters.exerciseSource.user',
};

const MUSCLE_GROUP_LABEL_KEYS: Record<MuscleGroupFilterId, string> = {
  chest: 'exercises.muscleGroups.chest',
  back: 'exercises.muscleGroups.back',
  shoulders: 'exercises.muscleGroups.shoulders',
  arms: 'exercises.muscleGroups.arms',
  core: 'exercises.muscleGroups.core',
  legs: 'exercises.muscleGroups.legs',
  glutes: 'exercises.muscleGroups.glutes',
  full_body: 'exercises.muscleGroups.full_body',
  cardio: 'exercises.muscleGroups.cardio',
  other: 'exercises.muscleGroups.other',
};

const EQUIPMENT_LABEL_KEYS: Record<EquipmentType, string> = {
  dumbbell: 'exercises.equipmentTypes.dumbbell',
  barbell: 'exercises.equipmentTypes.barbell',
  bodyweight: 'exercises.equipmentTypes.bodyweight',
  plate_machine: 'exercises.equipmentTypes.plate_machine',
  cable: 'exercises.equipmentTypes.cable',
  kettlebell: 'exercises.equipmentTypes.kettlebell',
  cardio: 'exercises.equipmentTypes.cardio',
  smith_machine: 'exercises.equipmentTypes.smith_machine',
  medicine_ball: 'exercises.equipmentTypes.medicine_ball',
  pneumatic_machine: 'exercises.equipmentTypes.pneumatic_machine',
  resistance_band: 'exercises.equipmentTypes.resistance_band',
  other: 'exercises.equipmentTypes.other',
};

const WORKOUT_TYPE_LABEL_KEYS: Record<WorkoutType, string> = {
  strength: 'workout.type.strength',
  cardio: 'workout.type.cardio',
  calisthenics: 'workout.type.calisthenics',
  flexibility: 'workout.type.flexibility',
  free: 'workout.type.free',
  other: 'workout.type.other',
};

function optionsOf(labelKeys: Readonly<Record<string, string>>): readonly FilterOption[] {
  return Object.entries(labelKeys).map(([id, labelKey]) => ({ id, labelKey }));
}

const DATE_RANGE_SECTION: FilterSection = {
  kind: 'single',
  field: 'range',
  titleKey: 'common.dataLogFilters.sections.dateRange',
  allLabelKey: 'common.dataLogFilters.range.all',
  options: optionsOf(RANGE_LABEL_KEYS),
};

export const FILTER_SECTIONS: Record<DataLogFilterVariant, readonly FilterSection[]> = {
  nutrition_log: [
    DATE_RANGE_SECTION,
    {
      kind: 'multi',
      field: 'mealTypes',
      titleKey: 'common.dataLogFilters.sections.mealType',
      options: optionsOf(MEAL_TYPE_LABEL_KEYS),
    },
  ],
  food: [
    {
      kind: 'multi',
      field: 'sources',
      titleKey: 'common.dataLogFilters.sections.source',
      options: optionsOf(FOOD_SOURCE_LABEL_KEYS),
    },
    {
      kind: 'multi',
      field: 'favorites',
      options: [{ id: 'only', labelKey: 'common.dataLogFilters.favoritesOnly' }],
    },
  ],
  exercise: [
    {
      kind: 'multi',
      field: 'muscleGroups',
      titleKey: 'common.dataLogFilters.sections.muscleGroup',
      options: optionsOf(MUSCLE_GROUP_LABEL_KEYS),
    },
    {
      kind: 'multi',
      field: 'equipmentTypes',
      titleKey: 'common.dataLogFilters.sections.equipment',
      options: optionsOf(EQUIPMENT_LABEL_KEYS),
    },
    {
      kind: 'multi',
      field: 'sources',
      titleKey: 'common.dataLogFilters.sections.source',
      options: optionsOf(EXERCISE_SOURCE_LABEL_KEYS),
    },
  ],
  workoutLog: [
    DATE_RANGE_SECTION,
    {
      kind: 'multi',
      field: 'types',
      titleKey: 'common.dataLogFilters.sections.workoutType',
      options: optionsOf(WORKOUT_TYPE_LABEL_KEYS),
    },
  ],
  userMetric: [DATE_RANGE_SECTION],
};

const NOTHING_SELECTED: readonly string[] = [];

export function selectedIds(state: DataLogFilterState, field: FilterField): readonly string[] {
  return state.selected[field] ?? NOTHING_SELECTED;
}

function selectedAmong<Id extends string>(
  state: DataLogFilterState,
  field: FilterField,
  options: Readonly<Record<Id, string>>
): Id[] {
  return selectedIds(state, field).filter((id): id is Id => Object.hasOwn(options, id));
}

export function getRange(state: DataLogFilterState): DateRangePreset {
  const [chosen] = selectedIds(state, 'range');

  return DATE_RANGE_PRESETS.find((preset) => preset === chosen) ?? 'all';
}

function withSelection(
  state: DataLogFilterState,
  field: FilterField,
  ids: readonly string[]
): DataLogFilterState {
  return { ...state, selected: { ...state.selected, [field]: ids } };
}

export function clearSelection(state: DataLogFilterState, field: FilterField): DataLogFilterState {
  return withSelection(state, field, NOTHING_SELECTED);
}

export function pickOption(
  state: DataLogFilterState,
  section: FilterSection,
  id: string
): DataLogFilterState {
  if (section.kind === 'single') {
    return withSelection(state, section.field, [id]);
  }

  const current = selectedIds(state, section.field);
  const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
  const order = section.options.map((option) => option.id);

  return withSelection(
    state,
    section.field,
    [...next].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  );
}

export function countActiveFilters(state: DataLogFilterState): number {
  return Object.values(state.selected).reduce((total, ids) => total + (ids?.length ?? 0), 0);
}

export function isFiltered(state: DataLogFilterState): boolean {
  return countActiveFilters(state) > 0;
}

export type FilterChipDescriptor = {
  key: string;
  labelKey: string;
  without: DataLogFilterState;
};

export function describeFilters(state: DataLogFilterState): FilterChipDescriptor[] {
  return FILTER_SECTIONS[state.variant].flatMap((section) => {
    const chosen = selectedIds(state, section.field);

    return section.options
      .filter((option) => chosen.includes(option.id))
      .map((option) => ({
        key: `${section.field}:${option.id}`,
        labelKey: option.labelKey,
        without: withSelection(
          state,
          section.field,
          chosen.filter((id) => id !== option.id)
        ),
      }));
  });
}

export type ResolvedDateRange = {
  startDate: number;
  endDate: number;
  startDayKey: number;
  endDayKey: number;
};

export function resolveDateRange(
  preset: DateRangePreset,
  now: Date = new Date()
): ResolvedDateRange | undefined {
  if (preset === 'all') {
    return undefined;
  }

  const days = PRESET_DAYS[preset];
  const { startDate, endDate } = localDayClosedRangeForLastCalendarDays(now, days);

  const foodDayLag = utcDayKeyFromLocalDate(now) - utcDayKeyFromLocalDate(foodToday(now));

  return {
    startDate,
    endDate,
    startDayKey: utcDayKeyFromLocalDate(new Date(startDate)) - foodDayLag,
    endDayKey: utcDayKeyFromLocalDate(now) - foodDayLag,
  };
}

export function selectedDateRange(state: DataLogFilterState): ResolvedDateRange | undefined {
  return resolveDateRange(getRange(state));
}

export function nutritionLogListFilters(state: DataLogFilterState): NutritionLogListFilters {
  const range = selectedDateRange(state);

  return {
    mealTypes: selectedAmong(state, 'mealTypes', MEAL_TYPE_LABEL_KEYS),
    dayRange: range && { startDayKey: range.startDayKey, endDayKey: range.endDayKey },
  };
}

export function foodListFilters(state: DataLogFilterState): FoodListFilters {
  return {
    sources: selectedAmong(state, 'sources', FOOD_SOURCE_LABEL_KEYS),
    favoritesOnly: selectedIds(state, 'favorites').length > 0,
  };
}

export function exerciseListFilters(state: DataLogFilterState): ExerciseListFilters {
  return {
    muscleGroups: muscleGroupsOfFilters(
      selectedAmong(state, 'muscleGroups', MUSCLE_GROUP_LABEL_KEYS)
    ),
    equipmentTypes: selectedAmong(state, 'equipmentTypes', EQUIPMENT_LABEL_KEYS),
    sources: selectedAmong(state, 'sources', EXERCISE_SOURCE_LABEL_KEYS),
  };
}

export function workoutHistoryListFilters(state: DataLogFilterState): WorkoutHistoryFilters {
  return { types: selectedAmong(state, 'types', WORKOUT_TYPE_LABEL_KEYS) };
}
