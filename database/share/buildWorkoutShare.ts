import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type ExerciseAlias from '@/database/models/ExerciseAlias';
import type ExerciseMuscle from '@/database/models/ExerciseMuscle';
import type Muscle from '@/database/models/Muscle';
import type Schedule from '@/database/models/Schedule';
import type WorkoutPlan from '@/database/models/WorkoutPlan';
import type WorkoutPlanTemplate from '@/database/models/WorkoutPlanTemplate';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { fetchByIds } from '@/database/queryByIds';
import type { WorkoutExportTarget } from '@/database/services/WorkoutExportService';
import {
  decodedBase64Bytes,
  MAX_SHARE_ASSET_BYTES,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  type ShareAsset,
  validateShareEnvelope,
  type WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';
import { WORKOUT_PLAN_SHARE_SPEC, WORKOUT_SHARE_SPEC } from '@/utils/share/shareKinds';
import { shareSenderPayload } from '@/utils/share/shareSenderPayload';

import { applyShareImage, isRemoteImageUrl, prepareShareImage, shareRow } from './shareRecords';

const active = () => Q.where('deleted_at', Q.eq(null));

function requireAll<T extends { id: string }>(ids: string[], rows: T[], label: string): T[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return [...new Set(ids)].map((id) => {
    const row = byId.get(id);
    if (!row) {
      throw new Error(`${label} not found: ${id}`);
    }

    return row;
  });
}

export async function buildWorkoutShareEnvelope(
  target: WorkoutExportTarget,
  { includeImage = true }: { includeImage?: boolean } = {}
) {
  const spec = target.kind === 'plan' ? WORKOUT_PLAN_SHARE_SPEC : WORKOUT_SHARE_SPEC;
  // Fetch and copy every row inside one reader. Service detail loaders can repair data via
  // writers, so calling them here would deadlock and could silently discard broken links.
  const snapshot = await database.read(async () => {
    const plans =
      target.kind === 'plan'
        ? requireAll(
            [target.id],
            await fetchByIds<WorkoutPlan>('workout_plans', 'id', [target.id], active()),
            'Workout plan'
          )
        : [];
    const memberships =
      target.kind === 'plan'
        ? (
            await fetchByIds<WorkoutPlanTemplate>(
              'workout_plan_templates',
              'plan_id',
              [target.id],
              active()
            )
          ).sort((a, b) => a.position - b.position)
        : [];
    const templateIds =
      target.kind === 'plan' ? memberships.map((row) => row.templateId) : [target.id];
    const templates = requireAll(
      templateIds,
      await fetchByIds<WorkoutTemplate>('workout_templates', 'id', templateIds, active()),
      'Workout'
    );
    const templateExercises = (
      await fetchByIds<WorkoutTemplateExercise>(
        'workout_template_exercises',
        'template_id',
        templateIds,
        active()
      )
    ).sort((a, b) => a.exerciseOrder - b.exerciseOrder);
    const sets = (
      await fetchByIds<WorkoutTemplateSet>(
        'workout_template_sets',
        'template_exercise_id',
        templateExercises.map((row) => row.id),
        active()
      )
    ).sort((a, b) => a.setOrder - b.setOrder);
    const schedules = await fetchByIds<Schedule>('schedules', 'template_id', templateIds, active());
    const exerciseIds = templateExercises.map((row) => row.exerciseId);
    const exercises = requireAll(
      exerciseIds,
      await fetchByIds<Exercise>('exercises', 'id', exerciseIds, active()),
      'Exercise'
    );
    const exerciseMuscles = await fetchByIds<ExerciseMuscle>(
      'exercise_muscles',
      'exercise_id',
      exerciseIds,
      active()
    );
    const exerciseAliases = await fetchByIds<ExerciseAlias>(
      'exercise_aliases',
      'exercise_id',
      exerciseIds,
      active()
    );
    const muscleIds = exerciseMuscles.map((row) => row.muscleId);
    const muscles = requireAll(
      muscleIds,
      await fetchByIds<Muscle>('muscles', 'id', muscleIds, active()),
      'Muscle'
    );
    const root = plans[0] ?? templates[0];
    return {
      records: {
        exercises: exercises.map(shareRow),
        exercise_aliases: exerciseAliases.map(shareRow),
        exercise_muscles: exerciseMuscles.map(shareRow),
        muscles: muscles.map(shareRow),
        schedules: schedules.map(shareRow),
        workout_template_exercises: templateExercises.map(shareRow),
        workout_template_sets: sets.map(shareRow),
        workout_templates: templates.map(shareRow),
        ...(target.kind === 'plan'
          ? {
              workout_plans: plans.map(shareRow),
              workout_plan_templates: memberships.map(shareRow),
            }
          : {}),
      },
      summary: {
        name: root.name,
        ...(root.description ? { description: root.description } : {}),
        workouts: templates.map((template) => ({
          name: template.name,
          exerciseCount: templateExercises.filter((row) => row.templateId === template.id).length,
        })),
      },
    };
  });

  const assets: Record<string, ShareAsset> = {};
  let embeddedBytes = 0;
  let photo: 'embedded' | 'linked' | 'none' | 'unavailable' = 'none';
  for (const [index, row] of snapshot.records.exercises.entries()) {
    const assetId = `exerciseImage${index}`;
    const imageUrl = typeof row.image_url === 'string' ? row.image_url : undefined;
    const image = await prepareShareImage(
      imageUrl,
      assetId,
      includeImage || Boolean(imageUrl && isRemoteImageUrl(imageUrl))
    );
    if (image.asset) {
      const assetBytes = decodedBase64Bytes(image.asset.base64);
      if (embeddedBytes + assetBytes > MAX_SHARE_ASSET_BYTES) {
        applyShareImage(row, 'image_url', { outcome: 'unavailable' });
        if (photo === 'none') {
          photo = 'unavailable';
        }

        continue;
      }

      embeddedBytes += assetBytes;
      assets[assetId] = image.asset;
    }

    applyShareImage(row, 'image_url', image);

    if (
      image.outcome === 'embedded' ||
      (photo !== 'embedded' && image.outcome === 'linked') ||
      (photo === 'none' && image.outcome === 'unavailable')
    ) {
      photo = image.outcome;
    }
  }

  const records = Object.fromEntries(
    Object.entries(snapshot.records).map(([table, rows]) => {
      const columns = new Set(['id', ...spec.columns[table]]);
      return [
        table,
        rows.map((row) =>
          Object.fromEntries(Object.entries(row).filter(([column]) => columns.has(column)))
        ),
      ];
    })
  );
  const envelope: WorkoutShareEnvelope = {
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    kind: target.kind === 'plan' ? 'workoutPlan' : 'workout',
    kindVersion: spec.kindVersion,
    rootTable: spec.rootTable,
    rootId: target.id,
    createdAtMs: Date.now(),
    records,
    summary: snapshot.summary,
    ...(Object.keys(assets).length ? { assets } : {}),
  };
  validateShareEnvelope(envelope);
  return { envelope, photo };
}

export async function buildWorkoutSharePayload(
  target: WorkoutExportTarget,
  options?: { includeImage?: boolean }
) {
  return shareSenderPayload(await buildWorkoutShareEnvelope(target, options));
}
