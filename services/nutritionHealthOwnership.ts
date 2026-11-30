/**
 * Who owns a nutrition record found in Health Connect / HealthKit?
 *
 * Musclog writes `nutrition_logs.id` into every record it exports (`clientRecordId` on Android,
 * `HKExternalUUID` on iOS), so a record that names a local log is Musclog's own echo, and
 * the local log stays the authority for it. Only records written by other apps are imported
 * and overwritten from the health platform. Pure decision + one thin loader, shared by the
 * Android and iOS pulls.
 */

import { Q } from '@nozbe/watermelondb';

import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { NutritionHealthRepository } from '@/database/repositories/NutritionHealthRepository';

import { HC_SENTINEL_FOOD_SOURCE } from './healthConnectConstants';

export type OwnershipContext = {
  ownLogs: ReadonlyMap<string, NutritionLog>;
  tombstonedExternalIds: ReadonlySet<string>;
  ignoredRecordIds: ReadonlySet<string>;
  ownedLogIds: ReadonlySet<string>;
  ownedExternalIds: ReadonlySet<string>;
};

export type HealthRecordDisposition = 'adopt' | 'orphan' | 'tombstoned' | 'foreign';

export function classifyHealthRecord(
  externalId: string,
  originLogId: string | undefined,
  context: OwnershipContext
): HealthRecordDisposition {
  const own = originLogId ? context.ownLogs.get(originLogId) : undefined;
  if (own) {
    return own.deletedAt ? 'orphan' : 'adopt';
  }

  if (context.ownedExternalIds.has(externalId)) {
    return 'adopt';
  }

  if (originLogId && context.ownedLogIds.has(originLogId)) {
    return 'orphan';
  }

  return context.tombstonedExternalIds.has(externalId) || context.ignoredRecordIds.has(externalId)
    ? 'tombstoned'
    : 'foreign';
}

export async function reconcileOwnedRecord(
  externalId: string,
  originLogId: string | undefined,
  context: OwnershipContext
): Promise<HealthRecordDisposition> {
  const disposition = classifyHealthRecord(externalId, originLogId, context);
  if (disposition === 'adopt') {
    const own = context.ownLogs.get(originLogId ?? '');
    if (own && !own.externalId) {
      await own.update((log) => {
        log.externalId = externalId;
      });
    }
  }

  return disposition;
}

export function importedOriginalRecordId(
  log: Pick<NutritionLog, 'id' | 'externalId'>,
  context: OwnershipContext
): string | undefined {
  if (!log.externalId) {
    return undefined;
  }

  return context.ignoredRecordIds.has(log.externalId) || !context.ownedLogIds.has(log.id)
    ? log.externalId
    : undefined;
}

export async function loadOwnershipContext(
  originLogIds: readonly string[],
  externalIds: readonly string[],
  localLogs: readonly NutritionLog[] = []
): Promise<OwnershipContext> {
  const [ownLogs, tombstones, persisted, foods] = await Promise.all([
    fetchMapByIds<NutritionLog>('nutrition_logs', 'id', originLogIds),
    fetchByIds<NutritionLog>(
      'nutrition_logs',
      'external_id',
      externalIds,
      Q.where('deleted_at', Q.notEq(null))
    ),
    NutritionHealthRepository.loadState(
      [...originLogIds, ...localLogs.map((log) => log.id)],
      externalIds
    ),
    fetchMapByIds<Food>(
      'foods',
      'id',
      localLogs.map((log) => log.foodId)
    ),
  ]);

  const ownedLogIds = new Set([...persisted.ownedLogIds, ...ownLogs.keys()]);
  for (const log of localLogs) {
    const food = foods.get(log.foodId);
    if (food && food.source !== HC_SENTINEL_FOOD_SOURCE) {
      ownedLogIds.add(log.id);
    }
  }

  return {
    ownLogs,
    tombstonedExternalIds: new Set(
      tombstones.flatMap((log) => (log.externalId ? [log.externalId] : []))
    ),
    ignoredRecordIds: persisted.ignoredRecordIds,
    ownedLogIds,
    ownedExternalIds: new Set(
      localLogs.flatMap((log) =>
        ownedLogIds.has(log.id) && log.externalId ? [log.externalId] : []
      )
    ),
  };
}
