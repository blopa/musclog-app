import { exerciseSlugFromId } from '@/utils/exerciseImage';
import type { ShareRow } from '@/utils/share/shareEnvelope';

type ShareRecords = Record<string, ShareRow[]>;

function catalogueOrigin(row: ShareRow): string | undefined {
  if (row.source !== 'app' && row.source !== 'user') {
    return undefined;
  }

  const id = row.source === 'app' ? row.id : row.catalogue_origin_id;
  return typeof id === 'string' && exerciseSlugFromId(id) ? id : undefined;
}

// A forwarded plan may contain both the original and a previously imported copy.
function collapseCatalogueCopies(records: ShareRecords): ShareRecords {
  const preferred = new Map<string, ShareRow>();
  const exercises = records.exercises ?? [];
  for (const row of exercises) {
    const origin = catalogueOrigin(row);
    if (origin && (!preferred.has(origin) || row.source === 'app')) {
      preferred.set(origin, row);
    }
  }

  const redundant = new Map<unknown, unknown>(
    exercises.flatMap((row) => {
      const match = preferred.get(catalogueOrigin(row) ?? '');
      return match && match !== row ? [[row.id, match.id] as const] : [];
    })
  );
  if (redundant.size === 0) {
    return records;
  }

  return {
    ...records,
    exercises: exercises.filter((row) => !redundant.has(row.id)),
    workout_template_exercises: (records.workout_template_exercises ?? []).map((row) => ({
      ...row,
      exercise_id: redundant.get(row.exercise_id) ?? row.exercise_id,
    })),
    exercise_aliases: (records.exercise_aliases ?? []).filter(
      (row) => !redundant.has(row.exercise_id)
    ),
    exercise_muscles: (records.exercise_muscles ?? []).filter(
      (row) => !redundant.has(row.exercise_id)
    ),
  };
}

export function prepareWorkoutShareRecords(records: ShareRecords): ShareRecords {
  const collapsed = collapseCatalogueCopies(records);

  return {
    ...collapsed,
    exercises: (collapsed.exercises ?? []).map((row) => ({
      ...row,
      catalogue_origin_id: catalogueOrigin(row) ?? null,
    })),
  };
}
