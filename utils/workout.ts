import type { LucideIcon } from 'lucide-react-native';
import { Dumbbell, User } from 'lucide-react-native';

import type { SelectorOption } from '@/components/theme/OptionsMultiSelector/utils';
import type { Units } from '@/constants/settings';
import Exercise, { type EquipmentType } from '@/database/models/Exercise';
import Schedule from '@/database/models/Schedule';
import type { ExerciseInWorkout } from '@/database/services/WorkoutTemplateService';
import i18n, { DEFAULT_LANG } from '@/lang/lang';
import { Theme } from '@/theme';

import { formatAppDecimal, formatAppInteger } from './formatAppNumber';
import type { ProgressionRule } from './progressionRuleSchema';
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
    iconBgColor: isBodyweight ? theme.colors.background.ink5 : theme.colors.accent.primary10,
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

export interface ExerciseMetadata {
  exerciseId: string;
  templateExerciseId?: string;
  sets: TemplateSetDetail[];
  isBodyweight: boolean;
  groupId?: string;
  notes?: string;
  progression?: ProgressionRule | null;
}

export interface CreateExerciseOptionParams {
  key: string;
  exercise: Exercise;
  metadata: ExerciseMetadata;
  units?: Units;
}

function formatRange(values: number[], format: (value: number) => string): string {
  const min = Math.min(...values);
  const max = Math.max(...values);

  return min === max ? format(min) : `${format(min)}–${format(max)}`;
}

export function formatTemplateRowMeta(
  { sets, isBodyweight }: Pick<ExerciseMetadata, 'sets' | 'isBodyweight'>,
  units?: Units,
  appNumberLocale: string = i18n.resolvedLanguage ?? i18n.language ?? DEFAULT_LANG
): { description: string; trailingHighlight?: string } {
  if (sets.length === 0) {
    return {
      description: i18n.t('workouts.browseTemplatesModal.stats.setsQty', { count: 0 }),
    };
  }

  const reps = formatRange(
    sets.map((set) => set.reps),
    (value) => formatAppInteger(appNumberLocale, value)
  );
  const params = { sets: sets.length, reps };
  const weights = sets.map((set) => set.weight).filter((weight) => weight > 0);

  if (weights.length > 0 && !isBodyweight && units) {
    const weightText = formatRange(weights, (value) => {
      const rounded = Math.round(kgToDisplay(value, units) * 10) / 10;

      return rounded % 1 === 0
        ? formatAppInteger(appNumberLocale, rounded)
        : formatAppDecimal(appNumberLocale, rounded, 1);
    });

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
  const row = formatTemplateRowMeta({ sets: metadata.sets, isBodyweight: isBodyweightType }, units);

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

export function extractExerciseMetadata(exercise: ExerciseInWorkout): ExerciseMetadata {
  const sets =
    exercise.setDetails ??
    Array.from({ length: exercise.sets }, () => ({
      reps: exercise.reps,
      weight: exercise.weight,
      restTimeAfter: exercise.restTimeAfter,
      setType: exercise.setType,
    }));

  return {
    exerciseId: exercise.id,
    templateExerciseId: exercise.templateExerciseId,
    sets,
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

    const first = meta.sets[0];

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
        sets: meta.sets.length,
        reps: first?.reps ?? 0,
        weight: first?.weight ?? 0,
        isBodyweight: meta.isBodyweight,
        restTimeAfter: first?.restTimeAfter,
        setType: first?.setType,
        setDetails: meta.sets,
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
