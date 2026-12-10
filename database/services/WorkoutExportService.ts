import type Exercise from '@/database/models/Exercise';
import { fetchMapByIds } from '@/database/queryByIds';
import i18n from '@/lang/lang';
import { utf8ByteLength } from '@/utils/aiOnboarding/contractParse';
import { MAX_PLAN_BYTES } from '@/utils/aiWorkoutPlan/contract';
import {
  buildPlanExport,
  buildTemplateShare,
  type ExportLoss,
  type PlanExport,
  planShareUrl,
  type ShareablePlan,
  type ShareableTemplate,
  templateToPlanDocument,
} from '@/utils/aiWorkoutPlan/templateShare';
import { parseProgressionRule } from '@/utils/progressionRuleSchema';
import { dayNameToIndex } from '@/utils/weekdays';

import { WorkoutPlanService } from './WorkoutPlanService';
import { WorkoutTemplateService } from './WorkoutTemplateService';

export type WorkoutExportTarget = { kind: 'workout' | 'plan'; id: string };

export type WorkoutJsonExport = {
  json: string;
  losses: ExportLoss[];
  skippedExercises: number;
  ownExercises: number;
};

export type WorkoutExport = {
  message: string;
  hasLink: boolean;
  file: WorkoutJsonExport | null;
};

type LoadedWorkout = ShareableTemplate & { exerciseNames: string[] };

type LoadedPlan = Omit<ShareablePlan, 'workouts'> & { workouts: LoadedWorkout[] };

async function loadWorkout(templateId: string): Promise<LoadedWorkout | null> {
  const { template, templateExercises, sets, schedule } =
    await WorkoutTemplateService.getTemplateWithDetails(templateId);
  if (template.deletedAt) {
    return null;
  }

  const exercises = await fetchMapByIds<Exercise>(
    'exercises',
    'id',
    templateExercises.map((templateExercise) => templateExercise.exerciseId)
  );

  return {
    name: template.name ?? '',
    description: template.description,
    weekDays: schedule.map((entry) => dayNameToIndex(entry.dayOfWeek)).filter((day) => day >= 0),
    exerciseNames: templateExercises.flatMap(
      (templateExercise) => exercises.get(templateExercise.exerciseId)?.name ?? []
    ),
    exercises: templateExercises.map((templateExercise) => ({
      exerciseId: templateExercise.exerciseId,
      name: exercises.get(templateExercise.exerciseId)?.name,
      notes: templateExercise.notes,
      groupId: templateExercise.groupId,
      hasProgressionRule: parseProgressionRule(templateExercise.progressionJson) !== null,
      sets: sets
        .filter((set) => set.templateExerciseId === templateExercise.id)
        .map((set) => ({
          targetReps: set.targetReps,
          targetWeight: set.targetWeight,
          restTimeAfter: set.restTimeAfter,
          setType: set.setType,
        })),
    })),
  };
}

async function loadPlan(planId: string): Promise<LoadedPlan> {
  const snapshot = await WorkoutPlanService.getPlanSnapshot(planId);
  if (!snapshot) {
    throw new Error('Workout plan not found');
  }

  const { plan, memberships } = snapshot;
  const workouts = await Promise.all(
    memberships.map(async (membership) => {
      const workout = await loadWorkout(membership.templateId);
      const weekDays = plan.cycleType === 'weekly' ? membership.weekDays : undefined;

      return workout ? { ...workout, weekDays } : null;
    })
  );

  return {
    name: plan.name,
    description: plan.description,
    difficulty: plan.difficulty,
    workouts: workouts.filter((workout) => workout !== null),
  };
}

function toFile(built: PlanExport | null): WorkoutJsonExport | null {
  if (!built) {
    return null;
  }

  const { document, losses, skippedExercises, ownExercises } = built;
  const readable = JSON.stringify(document, null, 2);

  return {
    json: utf8ByteLength(readable) <= MAX_PLAN_BYTES ? readable : JSON.stringify(document),
    losses,
    skippedExercises,
    ownExercises,
  };
}

function planMessage(plan: LoadedPlan, url: string | null) {
  return [
    plan.name,
    ...(plan.description ? [plan.description] : []),
    ...plan.workouts.flatMap((workout) => [
      '',
      workout.name,
      ...workout.exerciseNames.map((name) => `• ${name}`),
    ]),
    ...(url ? ['', i18n.t('workouts.shareOpenLink'), url] : []),
  ].join('\n');
}

export class WorkoutExportService {
  static async build({ kind, id }: WorkoutExportTarget): Promise<WorkoutExport> {
    if (kind === 'workout') {
      const [message, workout] = await Promise.all([
        WorkoutTemplateService.getShareMessage(id),
        loadWorkout(id),
      ]);

      return {
        message,
        hasLink: !!workout && buildTemplateShare(workout) !== null,
        file: toFile(workout ? templateToPlanDocument(workout, 'byName') : null),
      };
    }

    const plan = await loadPlan(id);
    const forLink = buildPlanExport(plan, 'leaveOut');
    const url = forLink ? planShareUrl(forLink.document) : null;

    return {
      message: planMessage(plan, url),
      hasLink: url !== null,
      file: toFile(buildPlanExport(plan, 'byName')),
    };
  }
}
