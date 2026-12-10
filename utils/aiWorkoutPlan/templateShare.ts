import { distributeWeekDays } from '@/utils/comeback/comebackSchedule';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import { buildOpenHttpsUrl, OPEN_LINK_SUGGESTED_MAX_CHARS } from '@/utils/openLink';

import {
  DESCRIPTION_MAX,
  MAX_EXERCISES_PER_WORKOUT,
  MAX_WORKOUTS,
  NOTES_MAX,
  PLAN_DIFFICULTIES,
  PLAN_MAJOR,
  PLAN_SCHEMA_ID,
  PLAN_WEEKDAYS,
  type PlanDifficulty,
  type PlanDocument,
  REPS_RANGE,
  REST_SECONDS_RANGE,
  SETS_RANGE,
  SLUG_MAX,
  SUPERSET_GROUP_MAX,
  TITLE_MAX,
  WORKOUT_NAME_MAX,
} from './contract';
import { splitRepRangeNote } from './repRangeNote';

export type ShareableTemplateSet = {
  targetReps: number;
  targetWeight?: number | null;
  restTimeAfter?: number | null;
  setType?: string | null;
};

export type ShareableTemplateExercise = {
  exerciseId: string;
  name?: string | null;
  notes?: string | null;
  groupId?: string | null;
  hasProgressionRule?: boolean;
  sets: ShareableTemplateSet[];
};

export type ShareableTemplate = {
  name: string;
  description?: string | null;
  /** 0 = Monday. */
  weekDays?: readonly number[];
  exercises: ShareableTemplateExercise[];
};

export type ShareablePlan = {
  name: string;
  description?: string | null;
  difficulty?: string | null;
  workouts: readonly ShareableTemplate[];
};

export const EXPORT_LOSSES = [
  'weights',
  'warmups',
  'setDetails',
  'progression',
  'weekDays',
  'workoutDescriptions',
  'extraWorkouts',
] as const;

export type ExportLoss = (typeof EXPORT_LOSSES)[number];

export type OwnExercisePolicy = 'byName' | 'leaveOut';

export type PlanExport = {
  document: PlanDocument;
  losses: ExportLoss[];
  skippedExercises: number;
  ownExercises: number;
};

export type TemplateShare = {
  url: string;
  skippedExercises: number;
};

type ExportedWorkout = {
  workout: PlanDocument['workouts'][number];
  weekDays: readonly number[];
};

const clamp = (value: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, Math.round(value)));

const text = (value: string | null | undefined, max: number) =>
  value?.trim().slice(0, max) || undefined;

function exportWorkout(
  template: ShareableTemplate,
  fallbackName: string,
  ownExercisePolicy: OwnExercisePolicy,
  losses: Set<ExportLoss>
): { exercises: PlanDocument['workouts'][number]['exercises']; name: string } & {
  skippedExercises: number;
  ownExercises: number;
} {
  let skippedExercises = 0;
  let ownExercises = 0;
  const groupLabels = new Map<string, string>();
  const exercises: PlanDocument['workouts'][number]['exercises'] = [];

  for (const block of template.exercises) {
    const catalogueSlug = exerciseSlugFromId(block.exerciseId);
    const ownName = ownExercisePolicy === 'byName' ? text(block.name, SLUG_MAX) : undefined;
    const slug = catalogueSlug ?? ownName;
    const working = block.sets.filter((set) => set.setType !== 'warmup');
    const isRepeated = exercises.some((exercise) => exercise.exerciseSlug === slug);

    if (
      !slug ||
      isRepeated ||
      working.length === 0 ||
      exercises.length >= MAX_EXERCISES_PER_WORKOUT
    ) {
      skippedExercises += 1;
      continue;
    }

    const reps = working.map((set) => clamp(set.targetReps, REPS_RANGE));
    const top = Math.max(...reps);
    const bottom = Math.min(...reps);
    const rests = working.map((set) => set.restTimeAfter ?? 0);
    const note = block.notes?.trim() || undefined;
    const written = bottom < top ? { minReps: bottom, note } : splitRepRangeNote(top, note);
    let supersetGroup: string | undefined;

    if (block.groupId) {
      if (!groupLabels.has(block.groupId)) {
        groupLabels.set(block.groupId, String(groupLabels.size + 1).slice(0, SUPERSET_GROUP_MAX));
      }

      supersetGroup = groupLabels.get(block.groupId);
    }

    if (working.length < block.sets.length) {
      losses.add('warmups');
    }

    if (working.some((set) => (set.targetWeight ?? 0) > 0)) {
      losses.add('weights');
    }

    if (
      bottom < top ||
      new Set(rests).size > 1 ||
      working.length > SETS_RANGE[1] ||
      working.some((set) => set.setType && set.setType !== 'normal')
    ) {
      losses.add('setDetails');
    }

    if (block.hasProgressionRule) {
      losses.add('progression');
    }

    if (!catalogueSlug) {
      ownExercises += 1;
    }

    exercises.push({
      exerciseSlug: slug,
      sets: clamp(working.length, SETS_RANGE),
      reps: top,
      ...(written.minReps === undefined ? {} : { minReps: written.minReps }),
      ...(rests[0] > 0 ? { restSeconds: clamp(rests[0], REST_SECONDS_RANGE) } : {}),
      ...(written.note ? { notes: written.note.slice(0, NOTES_MAX) } : {}),
      ...(supersetGroup ? { supersetGroup } : {}),
    });
  }

  return {
    name: text(template.name, WORKOUT_NAME_MAX) ?? fallbackName.slice(0, WORKOUT_NAME_MAX),
    exercises,
    skippedExercises,
    ownExercises,
  };
}

/**
 * A plan file has one list of weekdays that its workouts take in turn, so a schedule travels only
 * when `distributeWeekDays`, which the import runs, rebuilds exactly the days each workout has.
 */
function asRotatingWeek(
  workouts: ExportedWorkout[]
): { workouts: ExportedWorkout[]; weekDays: number[] } | null {
  if (workouts.some((entry) => entry.weekDays.length === 0)) {
    return null;
  }

  const ordered = [...workouts].sort((a, b) => Math.min(...a.weekDays) - Math.min(...b.weekDays));
  const weekDays = ordered.flatMap((entry) => entry.weekDays).sort((a, b) => a - b);
  const rebuilt = distributeWeekDays(ordered.length, weekDays);
  const matches = ordered.every(
    (entry, index) => [...entry.weekDays].sort((a, b) => a - b).join() === rebuilt[index].join()
  );

  return matches ? { workouts: ordered, weekDays } : null;
}

export function buildPlanExport(
  plan: ShareablePlan,
  ownExercisePolicy: OwnExercisePolicy
): PlanExport | null {
  const losses = new Set<ExportLoss>();
  const title = text(plan.name, TITLE_MAX) ?? 'Workout';
  const description = text(plan.description, DESCRIPTION_MAX);
  const difficulty = (PLAN_DIFFICULTIES as readonly unknown[]).includes(plan.difficulty)
    ? (plan.difficulty as PlanDifficulty)
    : undefined;
  let skippedExercises = 0;
  let ownExercises = 0;
  const exported: ExportedWorkout[] = [];

  for (const template of plan.workouts) {
    const built = exportWorkout(template, title, ownExercisePolicy, losses);
    skippedExercises += built.skippedExercises;

    if (built.exercises.length === 0) {
      continue;
    }

    if (exported.length >= MAX_WORKOUTS) {
      losses.add('extraWorkouts');
      continue;
    }

    const ownDescription = text(template.description, DESCRIPTION_MAX);
    if (ownDescription && ownDescription !== description) {
      losses.add('workoutDescriptions');
    }

    ownExercises += built.ownExercises;
    exported.push({
      workout: { name: built.name, exercises: built.exercises },
      weekDays: template.weekDays ?? [],
    });
  }

  if (exported.length === 0) {
    return null;
  }

  const isScheduled = exported.some((entry) => entry.weekDays.length > 0);
  const week = isScheduled ? asRotatingWeek(exported) : null;
  if (isScheduled && !week) {
    losses.add('weekDays');
  }

  return {
    document: {
      schema: PLAN_SCHEMA_ID,
      version: PLAN_MAJOR,
      title,
      ...(description ? { description } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...(week ? { weekdays: week.weekDays.map((day) => PLAN_WEEKDAYS[day]) } : {}),
      workouts: (week?.workouts ?? exported).map((entry) => entry.workout),
    },
    losses: EXPORT_LOSSES.filter((loss) => losses.has(loss)),
    skippedExercises,
    ownExercises,
  };
}

export function templateToPlanDocument(
  template: ShareableTemplate,
  ownExercisePolicy: OwnExercisePolicy = 'leaveOut'
): PlanExport | null {
  return buildPlanExport(
    { name: template.name, description: template.description, workouts: [template] },
    ownExercisePolicy
  );
}

export function planShareUrl(document: PlanDocument): string | null {
  const url = buildOpenHttpsUrl({ kind: 'workout', payload: JSON.stringify(document) });

  return url.length > OPEN_LINK_SUGGESTED_MAX_CHARS ? null : url;
}

export function buildTemplateShare(template: ShareableTemplate): TemplateShare | null {
  const built = templateToPlanDocument({ ...template, weekDays: undefined });
  const url = built ? planShareUrl(built.document) : null;

  return built && url ? { url, skippedExercises: built.skippedExercises } : null;
}
