import { Q } from '@nozbe/watermelondb';

import { HEALTH_NUTRITION_TAKEOVERS_SETTING_TYPE } from '@/constants/settings';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type Setting from '@/database/models/Setting';
import {
  NutritionHealthRepository,
  type OwnershipFact,
} from '@/database/repositories/NutritionHealthRepository';
import { parseHealthTakeovers } from '@/utils/healthTakeover';

export class NutritionHealthOwnershipMigration {
  static async run(): Promise<void> {
    await database.write(async () => {
      const legacy = (
        await database
          .get<Setting>('settings')
          .query(
            Q.where('type', HEALTH_NUTRITION_TAKEOVERS_SETTING_TYPE),
            Q.where('deleted_at', Q.eq(null))
          )
          .fetch()
      ).filter((setting) => setting.value !== '{}');
      if (legacy.length === 0) {
        return;
      }

      const facts: OwnershipFact[] = legacy.flatMap((setting) => {
        const { ownedLogIds, ignoredRecordIds } = parseHealthTakeovers(setting.value);

        return [
          ...ownedLogIds.map((recordId) => ({ kind: 'owned_log' as const, recordId })),
          ...ignoredRecordIds.map((recordId) => ({ kind: 'ignored_record' as const, recordId })),
        ];
      });
      const created = await NutritionHealthRepository.prepareMissing(facts);
      const now = Date.now();

      await commitPrepared(database, legacy, () => [
        ...created,
        ...legacy.map((setting) =>
          setting.prepareUpdate((row) => {
            row.value = '{}';
            row.updatedAt = now;
          })
        ),
      ]);
    });
  }
}
