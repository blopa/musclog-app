import type { TFunction } from 'i18next';

import type { PersonalRecord } from '@/database/services/WorkoutAnalytics';

const TYPE_ORDER: PersonalRecord['type'][] = ['weight', 'reps', 'volume'];

const RECORD_TYPE_KEYS = {
  weight: 'weeklyReview.prTypes.weight',
  reps: 'weeklyReview.prTypes.reps',
  volume: 'weeklyReview.prTypes.volume',
} as const;

export type WeeklyRecordRow = {
  exerciseId: string;
  exerciseName: string;
  types: PersonalRecord['type'][];
  best: PersonalRecord['newRecord'];
};

export function joinRecordTypes(types: PersonalRecord['type'][], t: TFunction): string {
  return types
    .map((type) => t(RECORD_TYPE_KEYS[type]))
    .reduce((first, second) => (first ? t('common.joinDot', { first, second }) : second), '');
}

export function summarizeWeeklyRecords(records: PersonalRecord[]): WeeklyRecordRow[] {
  const rows = new Map<string, WeeklyRecordRow>();
  for (const record of records) {
    const row = rows.get(record.exerciseId);
    if (!row) {
      rows.set(record.exerciseId, {
        exerciseId: record.exerciseId,
        exerciseName: record.exerciseName,
        types: [record.type],
        best: record.newRecord,
      });
      continue;
    }

    if (!row.types.includes(record.type)) {
      row.types.push(record.type);
    }

    const better =
      record.newRecord.weight > row.best.weight ||
      (record.newRecord.weight === row.best.weight && record.newRecord.reps > row.best.reps);
    if (better) {
      row.best = record.newRecord;
    }
  }

  return [...rows.values()].map((row) => ({
    ...row,
    types: TYPE_ORDER.filter((type) => row.types.includes(type)),
  }));
}
