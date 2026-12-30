import { Q } from '@nozbe/watermelondb';
import { format } from 'date-fns';
import { Activity, Dumbbell, Square } from 'lucide-react-native';
import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';

import { ENERGY_UNIT_LABEL_KEYS, type EnergyUnit, type Units } from '@/constants/settings';
import { database } from '@/database';
import Exercise from '@/database/models/Exercise';
import { MUSCLE_GROUP_FILTER } from '@/database/models/muscleGroupFamily';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import i18n from '@/lang/lang';
import { type Theme } from '@/theme';

import { formatLocalCalendarMonthKey, formatLocalMonthYearLongFromMonthKey } from './calendarDate';
import { isCardioActivity } from './cardioEnergy';
import { formatDistance, formatPace } from './cardioFormat';
import { getDateFnsLocale } from './dateFnsLocale';
import { formatEnergyAmount } from './energyUnit';
import { normalizeExerciseText } from './exerciseSearch';
import { type HistoryPeriod, historyPeriodRange } from './historyPeriod';
import { spokenWords } from './textTokens';
import type { Translate } from './translate';
import { kgToDisplay } from './unitConversion';
import { getWeightUnitI18nKey } from './units';
import { isPerformedWorkoutSet } from './workoutSetCompletion';

export type WorkoutType = 'strength' | 'cardio' | 'hiit' | 'yoga';

export type WorkoutFilters = {
  workoutType?: 'all' | 'strength' | 'cardio' | 'hiit' | 'yoga';
  dateRange?: HistoryPeriod;
  muscleGroups: string[];
  minDuration: number;
};

export type IconData = {
  icon: typeof Dumbbell;
  iconBgColor: string;
  iconBgOpacity: string;
};

export type DateRange = {
  startDate: number;
  endDate: number;
};

export type WorkoutHistoryItem = {
  id: string;
  name: string;
  date: string;
  dateTimestamp: number;
  iconBgColor: string;
  iconBgOpacity: string;
  icon: typeof Dumbbell;
  prCount: number | null;
  stats: { label: string; value: string }[];
};

export type WorkoutHistorySection = {
  monthKey: string;
  month: string;
  workouts: WorkoutHistoryItem[];
};

export function formatDuration(minutes: number, t: Translate, locale: string): string {
  if (minutes < 60) {
    return `${formatAppInteger(locale, minutes)} ${t('common.min')}`;
  }

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  return mins > 0
    ? t('common.duration.hoursMinutes', {
        hours: formatAppInteger(locale, hours),
        minutes: formatAppInteger(locale, mins),
      })
    : t('common.duration.hoursOnly', { hours: formatAppInteger(locale, hours) });
}

export function formatVolume(volumeKg: number, t: Translate, units: Units, locale: string): string {
  const unit = t(getWeightUnitI18nKey(units));
  const volume = kgToDisplay(volumeKg, units);
  if (volume >= 1000) {
    return `${formatAppDecimal(locale, volume / 1000, 1)}k ${unit}`;
  }

  return `${formatAppInteger(locale, Math.round(volume))} ${unit}`;
}

export function getWorkoutIcon(
  theme: Theme,
  workoutName: string,
  workoutType?: string | null
): IconData {
  const nameLower = workoutName.toLowerCase();
  if (getWorkoutTypeFromName(workoutName, workoutType) === 'cardio') {
    return {
      icon: Activity,
      iconBgColor: theme.colors.accent.primary,
      iconBgOpacity: theme.colors.tint.primary10,
    };
  }

  if (/\blegs?\b|\bsquats?\b/.test(nameLower)) {
    return {
      icon: Square,
      iconBgColor: theme.colors.accent.primary,
      iconBgOpacity: theme.colors.tint.primary10,
    };
  }

  return {
    icon: Dumbbell,
    iconBgColor: theme.colors.status.indigo,
    iconBgOpacity: theme.colors.tint.indigo10,
  };
}

const WORKOUT_TYPE_BY_STORED_TYPE: Readonly<Record<string, WorkoutType>> = {
  cardio: 'cardio',
  flexibility: 'yoga',
  strength: 'strength',
  calisthenics: 'strength',
  free: 'strength',
  other: 'strength',
};

const WORKOUT_TYPE_NAME_WORDS: readonly (readonly [ReadonlySet<string>, WorkoutType])[] = (
  [
    [
      'run running cardio walk walking cycle cycling jog jogging ' +
        'correr carrera caminar caminata trotar ciclismo corrida caminhada caminhar pedalada ' +
        'hardlopen rennen wandelen wandeling fietsen lauf laufen joggen radfahren spaziergang wandern ' +
        'courir footing marche vélo cyclisme corsa correre camminata camminare ' +
        'bieg bieganie spacer marsz rower kardio бег пробежка ходьба прогулка кардио велосипед ' +
        'koşu koşusu yürüyüş yürüyüşü bisiklet kardiyo',
      'cardio',
    ],
    [
      'hiit tabata interval intervals intervalos intervall intervalle intervalltraining fractionné ' +
        'intervalli interwały interwał интервалы интервальная интервальный aralıklı',
      'hiit',
    ],
    [
      'yoga stretch stretching estiramiento estiramientos alongamento alongamentos stretchen rekken ' +
        'dehnen dehnung étirement étirements allungamento joga rozciąganie йога растяжка esneme',
      'yoga',
    ],
  ] as const
).map(([words, type]) => [spokenWords(normalizeExerciseText(words)), type]);

export function getWorkoutTypeFromName(
  name: string,
  workoutType?: string | null
): WorkoutType | null {
  const stored = workoutType ? WORKOUT_TYPE_BY_STORED_TYPE[workoutType] : undefined;
  if (stored) {
    return stored;
  }

  const nameWords = normalizeExerciseText(name).split(' ');
  const byName = WORKOUT_TYPE_NAME_WORDS.find(([words]) =>
    nameWords.some((word) => words.has(word))
  );

  return byName ? byName[1] : 'strength';
}

export async function getMuscleGroupsFromWorkout(workoutId: string): Promise<string[]> {
  try {
    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('workout_log_id', workoutId), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const logExerciseIds = logExercises.map((logExercise) => logExercise.id);

    if (logExerciseIds.length === 0) {
      return [];
    }

    const loggedSets = (
      await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(
          Q.where('log_exercise_id', Q.oneOf(logExerciseIds)),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetch()
    ).filter(isPerformedWorkoutSet);
    const performedLogExerciseIds = new Set(loggedSets.map((set) => set.logExerciseId));

    const exerciseIds = [
      ...new Set(
        logExercises
          .filter((logExercise) => performedLogExerciseIds.has(logExercise.id))
          .map((logExercise) => logExercise.exerciseId)
      ),
    ];

    if (exerciseIds.length === 0) {
      return [];
    }

    const exercises = await database
      .get<Exercise>('exercises')
      .query(
        Q.where('id', Q.oneOf(exerciseIds.filter((id) => id !== undefined))),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    return [...new Set(exercises.map((ex) => (ex.muscleGroup ?? '').toLowerCase()))];
  } catch (error) {
    console.error('Error getting muscle groups from workout:', error);
    return [];
  }
}

export function normalizeMuscleGroup(group: string): string {
  const normalized = group.toLowerCase().replace(/\s+/g, '-');
  if (normalized.includes('full') || normalized.includes('body')) {
    return 'full-body';
  }

  return normalized;
}

export function calculateDateRange(dateRange: HistoryPeriod): DateRange | undefined {
  return historyPeriodRange(dateRange);
}

export async function processWorkouts(
  workouts: WorkoutLog[],
  filters: WorkoutFilters,
  t: Translate,
  units: Units,
  theme: Theme,
  energyUnit: EnergyUnit = 'kcal'
): Promise<WorkoutHistoryItem[]> {
  const locale = getDateFnsLocale(i18n.language);
  const appLocale = i18n.resolvedLanguage ?? i18n.language;
  const processedWorkouts: (WorkoutHistoryItem | null)[] = await Promise.all(
    workouts.map(async (workout) => {
      const durationMinutes =
        workout.completedAt && workout.startedAt
          ? Math.round((workout.completedAt - workout.startedAt) / 60000)
          : 0;

      if (durationMinutes < filters.minDuration) {
        return null;
      }

      if (filters.workoutType !== 'all') {
        const workoutType = getWorkoutTypeFromName(workout.workoutName ?? '', workout.type);
        if (workoutType !== filters.workoutType) {
          return null;
        }
      }

      if (filters.muscleGroups.length > 0) {
        const workoutMuscleGroups = await getMuscleGroupsFromWorkout(workout.id);
        const normalizedWorkoutGroups = workoutMuscleGroups.map((group) => {
          const normalized = normalizeMuscleGroup(group).replace(/-/g, '_');
          return normalizeMuscleGroup(
            MUSCLE_GROUP_FILTER[normalized as keyof typeof MUSCLE_GROUP_FILTER] ?? group
          );
        });
        const normalizedFilterGroups = filters.muscleGroups.map(normalizeMuscleGroup);

        const hasMatchingMuscleGroup = normalizedWorkoutGroups.some((group) =>
          normalizedFilterGroups.includes(group)
        );

        if (!hasMatchingMuscleGroup) {
          return null;
        }
      }

      const prs = await WorkoutAnalytics.detectPersonalRecords(workout);
      const prCount = prs.length > 0 ? prs.length : null;

      const dateTimestamp = workout.startedAt || workout.completedAt || Date.now();
      const workoutDate = new Date(dateTimestamp);
      const dateStr = format(workoutDate, 'PPp', { locale });

      const iconData = getWorkoutIcon(theme, workout.workoutName ?? '', workout.type);

      const stats: { label: string; value: string }[] = [
        {
          label: t('pastWorkoutHistory.stats.duration'),
          value: formatDuration(durationMinutes, t, appLocale),
        },
      ];

      const hasCardioDistance = isCardioActivity(workout.activity) && (workout.distanceM ?? 0) > 0;
      if (hasCardioDistance) {
        stats.push({
          label: t('pastWorkoutHistory.stats.distance'),
          value: formatDistance(appLocale, workout.distanceM ?? 0, units),
        });
        const elapsedSeconds =
          workout.startedAt && workout.completedAt
            ? Math.max(0, (workout.completedAt - workout.startedAt) / 1000)
            : 0;
        const pace = formatPace(appLocale, workout.distanceM ?? 0, elapsedSeconds, units);
        if (pace) {
          stats.push({ label: t('pastWorkoutHistory.stats.pace'), value: pace });
        }
      }

      if (workout.totalVolume && workout.totalVolume > 0) {
        stats.push({
          label: t('pastWorkoutHistory.stats.volume'),
          value: formatVolume(workout.totalVolume, t, units, appLocale),
        });
      }

      if (workout.caloriesBurned && workout.caloriesBurned > 0) {
        stats.push({
          label: t('pastWorkoutHistory.stats.calories'),
          value: `${formatEnergyAmount(appLocale, workout.caloriesBurned, energyUnit)} ${t(
            ENERGY_UNIT_LABEL_KEYS[energyUnit]
          )}`,
        });
      }

      return {
        id: workout.id,
        name: workout.workoutName ?? '',
        date: dateStr,
        dateTimestamp,
        iconBgColor: iconData.iconBgColor,
        iconBgOpacity: iconData.iconBgOpacity,
        icon: iconData.icon,
        prCount,
        stats,
      };
    })
  );

  return processedWorkouts.filter((workout): workout is WorkoutHistoryItem => workout !== null);
}

export function groupWorkoutsByMonth(workouts: WorkoutHistoryItem[]): WorkoutHistorySection[] {
  const locale = getDateFnsLocale(i18n.language);
  const groupedByMonth = new Map<string, WorkoutHistoryItem[]>();

  workouts.forEach((workout) => {
    const date = new Date(workout.dateTimestamp);
    const monthKey = formatLocalCalendarMonthKey(date);

    if (!groupedByMonth.has(monthKey)) {
      groupedByMonth.set(monthKey, []);
    }

    groupedByMonth.get(monthKey)!.push(workout);
  });

  return Array.from(groupedByMonth.entries())
    .map(([monthKey, monthWorkouts]) => ({
      monthKey,
      month: formatLocalMonthYearLongFromMonthKey(monthKey, locale),
      workouts: monthWorkouts,
    }))
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

export function mergeWorkoutSections(
  existing: WorkoutHistorySection[],
  newWorkouts: WorkoutHistoryItem[]
): WorkoutHistorySection[] {
  const locale = getDateFnsLocale(i18n.language);
  const sectionMap = new Map<string, WorkoutHistoryItem[]>();
  const existingWorkoutIds = new Set<string>();

  existing.forEach((section) => {
    sectionMap.set(section.monthKey, [...section.workouts]);
    section.workouts.forEach((workout) => {
      existingWorkoutIds.add(workout.id);
    });
  });

  newWorkouts.forEach((workout) => {
    if (existingWorkoutIds.has(workout.id)) {
      return;
    }

    const date = new Date(workout.dateTimestamp);
    const monthKey = formatLocalCalendarMonthKey(date);

    if (!sectionMap.has(monthKey)) {
      sectionMap.set(monthKey, []);
    }

    sectionMap.get(monthKey)!.push(workout);
    existingWorkoutIds.add(workout.id);
  });

  return Array.from(sectionMap.entries())
    .map(([monthKey, workouts]) => ({
      monthKey,
      month: formatLocalMonthYearLongFromMonthKey(monthKey, locale),
      workouts: workouts.sort((a, b) => b.dateTimestamp - a.dateTimestamp),
    }))
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

export function filterWorkoutsBySearch(
  sections: WorkoutHistorySection[],
  searchQuery: string
): WorkoutHistorySection[] {
  if (!searchQuery) {
    return sections;
  }

  return sections
    .map((section) => ({
      ...section,
      workouts: section.workouts.filter((workout) =>
        workout.name.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    }))
    .filter((section) => section.workouts.length > 0);
}
