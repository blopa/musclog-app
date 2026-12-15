import type { ExerciseSource } from '@/database/models/Exercise';
import type { MealType } from '@/database/models/NutritionLog';
import {
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';

/**
 * Filters of the Settings → Data management lists (`DataLogModal`). Pure model: the state per list,
 * the section table the filter sheet draws, the chips that show what is active, and the ranges the
 * queries take. Every value is a stable id (never a display string); labels are whole translation
 * keys resolved where they are drawn.
 */

export const DATE_RANGE_PRESETS = ['all', '7d', '30d', '90d'] as const;
export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

const PRESET_DAYS: Record<Exclude<DateRangePreset, 'all'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

export const MEAL_TYPE_FILTER_IDS = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'other',
] as const satisfies readonly MealType[];

export const FOOD_SOURCE_FILTER_IDS = [
  'user',
  'foundation',
  'openfood',
  'usda',
  'cnf',
  'musclog',
  'ai',
] as const;

export const EXERCISE_SOURCE_FILTER_IDS = [
  'app',
  'user',
] as const satisfies readonly ExerciseSource[];

export const MUSCLE_GROUP_FILTER_IDS = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'core',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'legs',
  'full_body',
  'cardio',
  'other',
] as const;

export const EQUIPMENT_FILTER_IDS = [
  'dumbbell',
  'barbell',
  'bodyweight',
  'plate_machine',
  'cable',
  'kettlebell',
  'cardio',
  'smith_machine',
  'medicine_ball',
  'pneumatic_machine',
  'resistance_band',
  'other',
] as const;

export const WORKOUT_TYPE_FILTER_IDS = [
  'strength',
  'cardio',
  'calisthenics',
  'flexibility',
  'free',
  'other',
] as const;

export type DataLogFilterVariant =
  'nutrition_log' | 'food' | 'exercise' | 'workoutLog' | 'userMetric';

export type DataLogFilterState =
  | { variant: 'nutrition_log'; range: DateRangePreset; mealTypes: readonly string[] }
  | { variant: 'food'; sources: readonly string[]; favoritesOnly: boolean }
  | {
      variant: 'exercise';
      muscleGroups: readonly string[];
      equipmentTypes: readonly string[];
      sources: readonly string[];
    }
  | { variant: 'workoutLog'; range: DateRangePreset; types: readonly string[] }
  | { variant: 'userMetric'; range: DateRangePreset };

export type DataLogFiltersFor<V extends DataLogFilterVariant> = Extract<
  DataLogFilterState,
  { variant: V }
>;

export const EMPTY_FILTERS: { [V in DataLogFilterVariant]: DataLogFiltersFor<V> } = {
  nutrition_log: { variant: 'nutrition_log', range: 'all', mealTypes: [] },
  food: { variant: 'food', sources: [], favoritesOnly: false },
  exercise: { variant: 'exercise', muscleGroups: [], equipmentTypes: [], sources: [] },
  workoutLog: { variant: 'workoutLog', range: 'all', types: [] },
  userMetric: { variant: 'userMetric', range: 'all' },
};

type FilterOption = { id: string; labelKey: string };

export type FilterSection =
  | { kind: 'range'; field: 'range'; titleKey: string }
  | { kind: 'multi'; field: string; titleKey: string; options: readonly FilterOption[] }
  | { kind: 'toggle'; field: 'favoritesOnly'; labelKey: string };

const RANGE_LABEL_KEYS: Record<DateRangePreset, string> = {
  all: 'common.dataLogFilters.range.all',
  '7d': 'common.dataLogFilters.range.7d',
  '30d': 'common.dataLogFilters.range.30d',
  '90d': 'common.dataLogFilters.range.90d',
};

export const RANGE_OPTIONS: readonly FilterOption[] = DATE_RANGE_PRESETS.map((id) => ({
  id,
  labelKey: RANGE_LABEL_KEYS[id],
}));

const MEAL_TYPE_LABEL_KEYS: Record<(typeof MEAL_TYPE_FILTER_IDS)[number], string> = {
  breakfast: 'food.meals.breakfast',
  lunch: 'food.meals.lunch',
  dinner: 'food.meals.dinner',
  snack: 'food.meals.snack',
  other: 'food.meals.other',
};

const FOOD_SOURCE_LABEL_KEYS: Record<(typeof FOOD_SOURCE_FILTER_IDS)[number], string> = {
  user: 'common.dataLogFilters.foodSource.user',
  foundation: 'common.dataLogFilters.foodSource.foundation',
  openfood: 'common.dataLogFilters.foodSource.openfood',
  usda: 'common.dataLogFilters.foodSource.usda',
  cnf: 'common.dataLogFilters.foodSource.cnf',
  musclog: 'common.dataLogFilters.foodSource.musclog',
  ai: 'common.dataLogFilters.foodSource.ai',
};

const EXERCISE_SOURCE_LABEL_KEYS: Record<(typeof EXERCISE_SOURCE_FILTER_IDS)[number], string> = {
  app: 'common.dataLogFilters.exerciseSource.app',
  user: 'common.dataLogFilters.exerciseSource.user',
};

const MUSCLE_GROUP_LABEL_KEYS: Record<(typeof MUSCLE_GROUP_FILTER_IDS)[number], string> = {
  chest: 'exercises.muscleGroups.chest',
  back: 'exercises.muscleGroups.back',
  shoulders: 'exercises.muscleGroups.shoulders',
  arms: 'exercises.muscleGroups.arms',
  biceps: 'exercises.muscleGroups.biceps',
  triceps: 'exercises.muscleGroups.triceps',
  forearms: 'exercises.muscleGroups.forearms',
  abs: 'exercises.muscleGroups.abs',
  core: 'exercises.muscleGroups.core',
  quads: 'exercises.muscleGroups.quads',
  hamstrings: 'exercises.muscleGroups.hamstrings',
  glutes: 'exercises.muscleGroups.glutes',
  calves: 'exercises.muscleGroups.calves',
  legs: 'exercises.muscleGroups.legs',
  full_body: 'exercises.muscleGroups.full_body',
  cardio: 'exercises.muscleGroups.cardio',
  other: 'exercises.muscleGroups.other',
};

const EQUIPMENT_LABEL_KEYS: Record<(typeof EQUIPMENT_FILTER_IDS)[number], string> = {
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

const WORKOUT_TYPE_LABEL_KEYS: Record<(typeof WORKOUT_TYPE_FILTER_IDS)[number], string> = {
  strength: 'workout.type.strength',
  cardio: 'workout.type.cardio',
  calisthenics: 'workout.type.calisthenics',
  flexibility: 'workout.type.flexibility',
  free: 'workout.type.free',
  other: 'workout.type.other',
};

function options<K extends string>(
  ids: readonly K[],
  labelKeys: Record<K, string>
): readonly FilterOption[] {
  return ids.map((id) => ({ id, labelKey: labelKeys[id] }));
}

const RANGE_SECTION: FilterSection = {
  kind: 'range',
  field: 'range',
  titleKey: 'common.dataLogFilters.sections.dateRange',
};

/** What the filter sheet draws per list; exhaustive over the lists that have filters. */
export const FILTER_SECTIONS: Record<DataLogFilterVariant, readonly FilterSection[]> = {
  nutrition_log: [
    RANGE_SECTION,
    {
      kind: 'multi',
      field: 'mealTypes',
      titleKey: 'common.dataLogFilters.sections.mealType',
      options: options(MEAL_TYPE_FILTER_IDS, MEAL_TYPE_LABEL_KEYS),
    },
  ],
  food: [
    {
      kind: 'multi',
      field: 'sources',
      titleKey: 'common.dataLogFilters.sections.source',
      options: options(FOOD_SOURCE_FILTER_IDS, FOOD_SOURCE_LABEL_KEYS),
    },
    {
      kind: 'toggle',
      field: 'favoritesOnly',
      labelKey: 'common.dataLogFilters.favoritesOnly',
    },
  ],
  exercise: [
    {
      kind: 'multi',
      field: 'muscleGroups',
      titleKey: 'common.dataLogFilters.sections.muscleGroup',
      options: options(MUSCLE_GROUP_FILTER_IDS, MUSCLE_GROUP_LABEL_KEYS),
    },
    {
      kind: 'multi',
      field: 'equipmentTypes',
      titleKey: 'common.dataLogFilters.sections.equipment',
      options: options(EQUIPMENT_FILTER_IDS, EQUIPMENT_LABEL_KEYS),
    },
    {
      kind: 'multi',
      field: 'sources',
      titleKey: 'common.dataLogFilters.sections.source',
      options: options(EXERCISE_SOURCE_FILTER_IDS, EXERCISE_SOURCE_LABEL_KEYS),
    },
  ],
  workoutLog: [
    RANGE_SECTION,
    {
      kind: 'multi',
      field: 'types',
      titleKey: 'common.dataLogFilters.sections.workoutType',
      options: options(WORKOUT_TYPE_FILTER_IDS, WORKOUT_TYPE_LABEL_KEYS),
    },
  ],
  userMetric: [RANGE_SECTION],
};

type FieldBag = Record<string, unknown>;

function asBag(state: DataLogFilterState): FieldBag {
  return state as unknown as FieldBag;
}

export function getListField(state: DataLogFilterState, field: string): readonly string[] {
  const value = asBag(state)[field];

  return Array.isArray(value) ? (value as string[]) : [];
}

function withField<S extends DataLogFilterState>(state: S, field: string, value: unknown): S {
  return { ...asBag(state), [field]: value } as unknown as S;
}

export function getRange(state: DataLogFilterState): DateRangePreset {
  const range = asBag(state).range;

  return DATE_RANGE_PRESETS.find((preset) => preset === range) ?? 'all';
}

export function getFavoritesOnly(state: DataLogFilterState): boolean {
  return asBag(state).favoritesOnly === true;
}

export function setRange<S extends DataLogFilterState>(state: S, range: DateRangePreset): S {
  return withField(state, 'range', range);
}

export function setFavoritesOnly<S extends DataLogFilterState>(state: S, value: boolean): S {
  return withField(state, 'favoritesOnly', value);
}

/** Adds the id when absent, removes it when present; the order follows the section's options. */
export function toggleListValue<S extends DataLogFilterState>(
  state: S,
  field: string,
  id: string,
  order: readonly string[]
): S {
  const current = getListField(state, field);
  const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];

  return withField(
    state,
    field,
    [...next].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  );
}

export function countActiveFilters(state: DataLogFilterState): number {
  let count = 0;
  for (const [key, value] of Object.entries(asBag(state))) {
    if (key === 'variant') {
      continue;
    }

    if (Array.isArray(value)) {
      count += value.length;
    } else if (key === 'range') {
      count += value === 'all' ? 0 : 1;
    } else if (value === true) {
      count += 1;
    }
  }

  return count;
}

export function isFiltered(state: DataLogFilterState): boolean {
  return countActiveFilters(state) > 0;
}

export type FilterChipDescriptor = {
  key: string;
  labelKey: string;
  /** The same filters without this one. */
  without: DataLogFilterState;
};

/** One chip per active value (a list of three meal types is three chips), in section order. */
export function describeFilters(state: DataLogFilterState): FilterChipDescriptor[] {
  const chips: FilterChipDescriptor[] = [];

  for (const section of FILTER_SECTIONS[state.variant]) {
    if (section.kind === 'range') {
      const range = getRange(state);
      if (range !== 'all') {
        chips.push({
          key: `range:${range}`,
          labelKey: RANGE_LABEL_KEYS[range],
          without: setRange(state, 'all'),
        });
      }
    } else if (section.kind === 'toggle') {
      if (getFavoritesOnly(state)) {
        chips.push({
          key: section.field,
          labelKey: section.labelKey,
          without: setFavoritesOnly(state, false),
        });
      }
    } else {
      const order = section.options.map((option) => option.id);
      for (const id of getListField(state, section.field)) {
        const option = section.options.find((candidate) => candidate.id === id);
        if (option) {
          chips.push({
            key: `${section.field}:${id}`,
            labelKey: option.labelKey,
            without: toggleListValue(state, section.field, id, order),
          });
        }
      }
    }
  }

  return chips;
}

export type ResolvedDateRange = {
  /** Local start of the first day, ms. */
  startDate: number;
  /** Last millisecond of today, ms. */
  endDate: number;
  /** The same days as `utcDayKeyFromLocalDate` keys, for `dayKeyRange`. */
  startDayKey: number;
  endDayKey: number;
};

/** The days a preset covers, counting today as the last one; undefined for `all`. */
export function resolveDateRange(
  preset: DateRangePreset,
  now: Date = new Date()
): ResolvedDateRange | undefined {
  if (preset === 'all') {
    return undefined;
  }

  const days = PRESET_DAYS[preset];
  const startDate = localDayKeyPlusCalendarDays(localDayStartMs(now), -(days - 1));

  return {
    startDate,
    endDate: localDayClosedRangeMaxMs(now),
    startDayKey: utcDayKeyFromLocalDate(new Date(startDate)),
    endDayKey: utcDayKeyFromLocalDate(now),
  };
}
