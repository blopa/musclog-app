import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { encryptUserMetricFields } from '@/database/encryptionHelpers';
import type UserMetric from '@/database/models/UserMetric';
import type UserMetricsNote from '@/database/models/UserMetricsNote';
import { MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';
import { ImportedActiveCaloriesPurge } from '@/database/services/ImportedActiveCaloriesPurge';

const DAY = new Date(2026, 10, 26).getTime();

type SeedOptions = {
  type: string;
  externalId?: string | null;
  deletedAt?: number;
};

const seedMetric = async ({ type, externalId = null, deletedAt }: SeedOptions) => {
  const encrypted = await encryptUserMetricFields({ value: 500, unit: 'kcal', date: DAY });

  return database.write(() =>
    database.get<UserMetric>('user_metrics').create((record) => {
      record.type = type as UserMetric['type'];
      record.externalId = externalId ?? undefined;
      record.valueRaw = encrypted.value;
      record.unitRaw = encrypted.unit;
      record.date = DAY;
      record.timezone = 'UTC';
      record.createdAt = DAY;
      record.updatedAt = DAY;
      record.deletedAt = deletedAt;
    })
  );
};

const seedNote = (userMetricId: string, note: string) =>
  database.write(() =>
    database.get<UserMetricsNote>('user_metrics_notes').create((record) => {
      record.userMetricId = userMetricId;
      record.note = note;
      record.createdAt = DAY;
      record.updatedAt = DAY;
    })
  );

const allMetricIds = async () =>
  (await database.get<UserMetric>('user_metrics').query().fetch()).map((row) => row.id);

describe('ImportedActiveCaloriesPurge', () => {
  it('destroys imported active-calorie rows, including a soft-deleted one, and returns their count', async () => {
    const imported = await seedMetric({ type: 'active_calories_burned', externalId: 'hc-1' });
    const importedDeleted = await seedMetric({
      type: 'active_calories_burned',
      externalId: 'hc-2',
      deletedAt: DAY,
    });

    const purged = await ImportedActiveCaloriesPurge.run();

    expect(purged).toBe(2);
    const remaining = await database
      .get<UserMetric>('user_metrics')
      .query(Q.where('id', Q.oneOf([imported.id, importedDeleted.id])))
      .fetch();
    expect(remaining).toHaveLength(0);
  });

  it('keeps a manually entered active-calorie row', async () => {
    const manual = await seedMetric({ type: 'active_calories_burned' });

    await ImportedActiveCaloriesPurge.run();

    expect(await allMetricIds()).toContain(manual.id);
  });

  it('keeps other imported types that carry an external id', async () => {
    const weight = await seedMetric({ type: 'weight', externalId: 'hc-w' });
    const bmr = await seedMetric({ type: 'basal_metabolic_rate', externalId: 'hc-b' });
    const total = await seedMetric({ type: 'total_calories_burned', externalId: 'hc-t' });

    await ImportedActiveCaloriesPurge.run();

    const ids = await allMetricIds();
    expect(ids).toEqual(expect.arrayContaining([weight.id, bmr.id, total.id]));
  });

  it('destroys the notes of a purged row and keeps the notes of a kept row', async () => {
    const purgedRow = await seedMetric({ type: 'active_calories_burned', externalId: 'hc-1' });
    const keptRow = await seedMetric({ type: 'active_calories_burned' });
    await seedNote(purgedRow.id, 'imported note');
    await seedNote(keptRow.id, 'manual note');

    await ImportedActiveCaloriesPurge.run();

    const notes = await database.get<UserMetricsNote>('user_metrics_notes').query().fetch();
    expect(notes.map((note) => note.userMetricId)).toEqual([keptRow.id]);
  });

  it('returns 0 and performs no write when there is nothing to purge', async () => {
    await seedMetric({ type: 'active_calories_burned' });
    const writeSpy = jest.spyOn(database, 'write');

    const purged = await ImportedActiveCaloriesPurge.run();

    expect(purged).toBe(0);
    expect(writeSpy).not.toHaveBeenCalled();
    writeSpy.mockRestore();
  });

  it('removes every imported row when there are more than one batch of them', async () => {
    const rows = [];
    for (let index = 0; index < 1200; index += 1) {
      rows.push(await seedMetric({ type: 'active_calories_burned', externalId: `hc-${index}` }));
    }
    const keptRow = await seedMetric({ type: 'active_calories_burned' });

    const purged = await ImportedActiveCaloriesPurge.run();

    expect(purged).toBe(1200);
    const ids = await allMetricIds();
    expect(ids).toEqual([keptRow.id]);
  });

  it('can retry after an interrupted batch without orphaning notes', async () => {
    const rows = [];
    for (let index = 0; index < MAX_BATCH_OPERATIONS; index += 1) {
      rows.push(await seedMetric({ type: 'active_calories_burned', externalId: `hc-${index}` }));
    }
    const manual = await seedMetric({ type: 'active_calories_burned' });
    await seedNote(rows[0].id, 'imported note');
    const manualNote = await seedNote(manual.id, 'manual note');

    const realBatch = database.batch.bind(database);
    const batchSpy = jest.spyOn(database, 'batch');
    batchSpy.mockImplementationOnce((...records) => realBatch(...records));
    batchSpy.mockImplementationOnce(async () => {
      throw new Error('injected batch interruption');
    });

    try {
      await expect(ImportedActiveCaloriesPurge.run()).rejects.toThrow(
        'injected batch interruption'
      );
    } finally {
      batchSpy.mockRestore();
    }

    const afterFailureMetrics = await database
      .get<UserMetric>('user_metrics')
      .query(Q.where('type', 'active_calories_burned'), Q.where('external_id', Q.notEq(null)))
      .fetch();
    expect(afterFailureMetrics).toHaveLength(MAX_BATCH_OPERATIONS);
    const afterFailureNotes = await database
      .get<UserMetricsNote>('user_metrics_notes')
      .query()
      .fetch();
    expect(afterFailureNotes.map((note) => note.id)).toEqual([manualNote.id]);

    await ImportedActiveCaloriesPurge.run();

    const remainingMetrics = await database.get<UserMetric>('user_metrics').query().fetch();
    const remainingNotes = await database
      .get<UserMetricsNote>('user_metrics_notes')
      .query()
      .fetch();
    expect(remainingMetrics.map((row) => row.id)).toEqual([manual.id]);
    expect(remainingNotes.map((note) => note.id)).toEqual([manualNote.id]);
  });

  it('returns 0 on a second run after the rows are gone', async () => {
    await seedMetric({ type: 'active_calories_burned', externalId: 'hc-1' });
    await ImportedActiveCaloriesPurge.run();

    const second = await ImportedActiveCaloriesPurge.run();

    expect(second).toBe(0);
  });
});
