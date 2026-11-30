import type { Model } from '@nozbe/watermelondb';

interface SoftDeletable extends Model {
  deletedAt?: number | null;
  updatedAt: number;
}

export function prepareSoftDelete<TModel extends SoftDeletable>(record: TModel, now: number) {
  return record.prepareUpdate((draft: TModel) => {
    draft.deletedAt = now;
    draft.updatedAt = now;
  });
}
