import type NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import type { TableRow } from '@/database/portableRows';
import { fetchByIds, fetchRawByIds } from '@/database/queryByIds';
import { ExerciseService } from '@/database/services/ExerciseService';
import { NutritionService, publishNutritionChanges } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import i18n from '@/lang/lang';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';

import type { AppliedRow } from './inbox';

const isNewFromAssistant = ({ change, isFromAssistant }: AppliedRow): boolean =>
  isFromAssistant && change === 'created';

async function mirrorWeighIns(rows: readonly AppliedRow[]): Promise<void> {
  const metrics = await fetchByIds<UserMetric>(
    'user_metrics',
    'id',
    rows.map(({ id }) => id)
  );
  const plains = await Promise.all(
    metrics.map(async (metric) => ({
      ...(await metric.getDecrypted()),
      type: metric.type,
      timezone: metric.timezone ?? '',
    }))
  );
  await UserMetricService.mirrorToHealthPlatform(metrics, plains);
}

async function refreshExerciseSearch(rows: readonly AppliedRow[]): Promise<void> {
  const idsIn = (name: string) => rows.filter(({ table }) => table === name).map(({ id }) => id);
  const aliases = await fetchRawByIds<TableRow>(
    'exercise_aliases',
    'id',
    idsIn('exercise_aliases')
  );
  const exercises = new Set([
    ...idsIn('exercises'),
    ...aliases.map(({ exercise_id }) => String(exercise_id)),
  ]);

  if (exercises.size > 0) {
    await ExerciseService.refreshSearchText([...exercises]);
  }
}

function announce(logs: NutritionLog[]): void {
  showSnackbar('success', i18n.t('cloud.assistants.added', { count: logs.length }), {
    action: i18n.t('snackbar.undo'),
    onAction: () =>
      inBackground(NutritionService.deleteNutritionLogsBatch(logs), 'cloud.undoAssistant'),
  });
}

export async function publishPulledRows(
  rows: readonly AppliedRow[],
  { isJoining, writesHealth }: { isJoining: boolean; writesHealth: boolean }
): Promise<void> {
  await refreshExerciseSearch(rows);
  const diary = new Map(
    rows.filter(({ table }) => table === 'nutrition_logs').map((row) => [row.id, row])
  );

  if (diary.size > 0) {
    const logs = await fetchByIds<NutritionLog>('nutrition_logs', 'id', [...diary.keys()]);
    const live = logs.filter(({ deletedAt }) => !deletedAt);
    const isNew = ({ id }: NutritionLog) =>
      !isJoining && isNewFromAssistant(diary.get(id) as AppliedRow);
    const added = live.filter(isNew);
    publishNutritionChanges('cloud.pulled', {
      updated: live.filter((log) => log.externalId || (writesHealth && isNew(log))),
      deleted: logs.filter(({ deletedAt, externalId }) => deletedAt && externalId),
    });

    if (added.length > 0) {
      announce(added);
    }
  }

  const weighIns = rows.filter((row) => row.table === 'user_metrics' && isNewFromAssistant(row));

  if (writesHealth && !isJoining && weighIns.length > 0) {
    await mirrorWeighIns(weighIns);
  }
}
