import type { LucideIcon } from 'lucide-react-native';
import { Dumbbell, User } from 'lucide-react-native';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';

import type { Units } from '@/constants/settings';
import Exercise, { type EquipmentType } from '@/database/models/Exercise';
import Schedule from '@/database/models/Schedule';
import type {
  ExerciseInWorkout,
  TemplateExerciseInput,
} from '@/database/services/WorkoutTemplateService';
import i18n, { DEFAULT_LANG } from '@/lang/lang';
import { Theme } from '@/theme';
import { splitRepRangeNote } from '@/utils/aiWorkoutPlan/repRangeNote';

import { kgToDisplay } from './unitConversion';
import { getWeightUnit } from './units';
import { dayNameToIndex } from './weekdays';

export function formatWorkoutDuration(totalMinutes: number): { value: string; suffix: string } {
  if (totalMinutes < 60) {
    return { value: String(Math.max(0, totalMinutes)), suffix: i18n.t('common.min') };
  }

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return { value: `${hours}:${String(mins).padStart(2, '0')}`, suffix: '' };
}

export function splitDurationLabel(label: string): { value: string; suffix?: string } {
  const trimmed = label.trim();
  const space = trimmed.lastIndexOf(' ');
  if (space <= 0) {
    return { value: trimmed };
  }

  return { value: trimmed.slice(0, space), suffix: trimmed.slice(space + 1) };
}

export function getWeekdayLabels(): string[] {
  return [
    i18n.t('common.days.letter.mon'),
    i18n.t('common.days.letter.tue'),
    i18n.t('common.days.letter.wed'),
    i18n.t('common.days.letter.thu'),
    i18n.t('common.days.letter.fri'),
    i18n.t('common.days.letter.sat'),
    i18n.t('common.days.letter.sun'),
  ];
}

export function getWeekdayNames(): string[] {
  const format = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    weekday: 'long',
  });

  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)));
}

export interface ExerciseIconConfig {
  icon: LucideIcon;
  iconBgColor: string;
  iconColor: string;
}

export function isBodyweightExercise(equipmentType?: EquipmentType | string): boolean {
  const type = equipmentType?.toLowerCase() || '';
  return type.includes('bodyweight') || type.includes('body weight');
}

export function getExerciseIconConfig(theme: Theme, isBodyweight: boolean): ExerciseIconConfig {
  return {
    icon: isBodyweight ? User : Dumbbell,
    iconBgColor: isBodyweight ? theme.colors.background.tint : theme.colors.tint.primary10,
    iconColor: isBodyweight ? theme.colors.text.secondary : theme.colors.accent.primary,
  };
}

export function formatExerciseDescription(
  sets: number,
  reps: number,
  weight?: number,
  isBodyweight?: boolean,
  units?: Units,
  appNumberLocale: string = i18n.resolvedLanguage ?? i18n.language ?? DEFAULT_LANG
): string {
  if (weight !== undefined && weight > 0 && !isBodyweight && units) {
    const displayWeight = kgToDisplay(weight, units);
    const rounded = displayWeight % 1 === 0 ? displayWeight : Math.round(displayWeight * 10) / 10;
    const unit = getWeightUnit(units);
    const weightStr =
      rounded % 1 === 0
        ? formatAppInteger(appNumberLocale, Math.round(rounded))
        : formatAppDecimal(appNumberLocale, rounded, 1);

    return i18n.t('workouts.addExercise.exerciseDescriptionWithWeight', {
      sets,
      reps,
      weight: weightStr,
      unit,
    });
  }

  return i18n.t('workouts.addExercise.exerciseDescription', { sets, reps });
}

export interface TemplateSetDetail {
  reps: number;
  weight: number;
  restTimeAfter?: number;
  setType?: string;
}

export type ExerciseMetadata = Omit<TemplateExerciseInput, 'id'> & { exerciseId: string };

export function repeatSet(count: number, set: TemplateSetDetail): TemplateSetDetail[] {
  return Array.from({ length: count }, () => ({ ...set }));
}

export interface CreateExerciseOptionParams {
  key: string;
  exercise: Exercise;
  metadata: ExerciseMetadata;
  units?: Units;
}

export interface ExerciseSetSummary {
  setCount: number;
  minReps: number;
  maxReps: number;
  minWeightKg: number;
  maxWeightKg: number;
}

/** Computes set count, rep bounds (respecting any rep-range note), and positive weight bounds. */
export function summarizeExerciseSets(
  sets: readonly TemplateSetDetail[],
  notes?: string
): ExerciseSetSummary {
  if (sets.length === 0) {
    return { setCount: 0, minReps: 0, maxReps: 0, minWeightKg: 0, maxWeightKg: 0 };
  }

  const reps = sets.map((set) => set.reps);
  const maxReps = Math.max(...reps);
  const { minReps: noteMinReps } = splitRepRangeNote(maxReps, notes);
  const weights = sets.map((set) => set.weight).filter((weight) => weight > 0);

  return {
    setCount: sets.length,
    minReps: noteMinReps ?? Math.min(...reps),
    maxReps,
    minWeightKg: weights.length > 0 ? Math.min(...weights) : 0,
    maxWeightKg: weights.length > 0 ? Math.max(...weights) : 0,
  };
}

/** Formats a single weight or weight range in display units, rounded to one decimal place. */
export function formatWeightRange(
  minWeightKg: number,
  maxWeightKg: number,
  units: Units,
  appNumberLocale: string = i18n.resolvedLanguage ?? i18n.language ?? DEFAULT_LANG,
  formatDecimal: (value: number, maxFractionDigits: number) => string = (value, max) =>
    formatAppDecimal(appNumberLocale, value, max)
): string {
  const format = (kg: number) => {
    const rounded = Math.round(kgToDisplay(kg, units) * 10) / 10;

    return formatDecimal(rounded, 1);
  };

  return minWeightKg === maxWeightKg
    ? format(minWeightKg)
    : `${format(minWeightKg)}–${format(maxWeightKg)}`;
}

/** Applies a movement swap: updates bodyweight flag, zeroes set weights, and clears progression. */
export function applyExerciseSwap<T extends { sets: TemplateSetDetail[] }>(
  current: T,
  equipmentType?: EquipmentType | string
): T & { isBodyweight: boolean; progression: null } {
  return {
    ...current,
    isBodyweight: isBodyweightExercise(equipmentType),
    sets: current.sets.map((set) => ({ ...set, weight: 0 })),
    progression: null,
  };
}

export function formatTemplateRowMeta(
  { sets, isBodyweight, notes }: Pick<ExerciseMetadata, 'sets' | 'isBodyweight' | 'notes'>,
  units?: Units,
  appNumberLocale: string = i18n.resolvedLanguage ?? i18n.language ?? DEFAULT_LANG
): { description: string; trailingHighlight?: string } {
  const summary = summarizeExerciseSets(sets, notes);
  if (summary.setCount === 0) {
    return {
      description: i18n.t('workouts.browseTemplatesModal.stats.setsQty', { count: 0 }),
    };
  }

  const reps =
    summary.minReps === summary.maxReps
      ? formatAppInteger(appNumberLocale, summary.minReps)
      : `${formatAppInteger(appNumberLocale, summary.minReps)}–${formatAppInteger(appNumberLocale, summary.maxReps)}`;
  const params = { sets: summary.setCount, reps };

  if (summary.maxWeightKg > 0 && !isBodyweight && units) {
    const weightText = formatWeightRange(
      summary.minWeightKg,
      summary.maxWeightKg,
      units,
      appNumberLocale
    );

    return {
      description: i18n.t('workouts.addExercise.exerciseDescriptionLead', params),
      trailingHighlight: `${weightText}${getWeightUnit(units)}`,
    };
  }

  return { description: i18n.t('workouts.addExercise.exerciseDescription', params) };
}

export function createExerciseOption(
  theme: Theme,
  { key, exercise, metadata, units }: CreateExerciseOptionParams
): SelectorOption<string> {
  const isBodyweightType = isBodyweightExercise(exercise.equipmentType) || metadata.isBodyweight;
  const iconConfig = getExerciseIconConfig(theme, isBodyweightType);
  const row = formatTemplateRowMeta(
    { sets: metadata.sets, isBodyweight: isBodyweightType, notes: metadata.notes },
    units
  );

  return {
    id: key,
    label: exercise.name ?? '',
    description: row.description,
    trailingHighlight: row.trailingHighlight,
    hasNotes: Boolean(metadata.notes),
    icon: iconConfig.icon,
    iconBgColor: iconConfig.iconBgColor,
    iconColor: iconConfig.iconColor,
    groupId: metadata.groupId,
  };
}

export function extractExerciseMetadata(exercise: TemplateExerciseInput): ExerciseMetadata {
  return {
    exerciseId: exercise.id,
    templateExerciseId: exercise.templateExerciseId,
    sets: exercise.sets,
    isBodyweight: exercise.isBodyweight,
    groupId: exercise.groupId,
    notes: exercise.notes,
    progression: exercise.progression,
  };
}

export function updateMetadataWithGroupIds(
  currentMetadata: Map<string, ExerciseMetadata>,
  reorderedExercises: SelectorOption<string>[]
): Map<string, ExerciseMetadata> {
  const updated = new Map(currentMetadata);

  reorderedExercises.forEach((option) => {
    const existing = updated.get(option.id);
    if (existing) {
      updated.set(option.id, { ...existing, groupId: option.groupId });
    }
  });

  return updated;
}

export function exercisesToWorkoutFormat(
  exercises: SelectorOption<string>[],
  metadata: Map<string, ExerciseMetadata>
): ExerciseInWorkout[] {
  return exercises.flatMap((option) => {
    const meta = metadata.get(option.id);
    if (!meta) {
      return [];
    }

    return [
      {
        id: meta.exerciseId,
        templateExerciseId: meta.templateExerciseId,
        label: option.label,
        description: option.description,
        icon: option.icon,
        iconBgColor: option.iconBgColor,
        iconColor: option.iconColor,
        groupId: option.groupId || meta.groupId,
        notes: meta.notes,
        sets: meta.sets,
        isBodyweight: meta.isBodyweight,
        progression: meta.progression,
      },
    ];
  });
}

export function transformExercisesToOptions(
  exercises: { key: string; exercise: ExerciseInWorkout }[],
  units: Units
): SelectorOption<string>[] {
  return exercises.map(({ key, exercise }) => {
    const metadata = extractExerciseMetadata(exercise);
    const row = formatTemplateRowMeta(metadata, units);

    return {
      id: key,
      label: exercise.label,
      description: row.description,
      hasNotes: Boolean(exercise.notes),
      trailingHighlight: row.trailingHighlight,
      icon: exercise.icon,
      iconBgColor: exercise.iconBgColor,
      iconColor: exercise.iconColor,
      groupId: exercise.groupId,
    };
  });
}

export function transformScheduleDays(schedule: Schedule[]): number[] {
  return schedule.map((s) => dayNameToIndex(s.dayOfWeek ?? '')).filter((idx) => idx !== -1);
}

export function validateWorkoutTitle(title: string): { valid: boolean; error?: string } {
  if (!title.trim()) {
    return {
      valid: false,
      error: 'titleRequired',
    };
  }

  return { valid: true };
}

export function formatDuration(hours: number, minutes: number, seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
