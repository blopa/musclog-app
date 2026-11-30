import type { Model } from '@nozbe/watermelondb';
import type Collection from '@nozbe/watermelondb/Collection';

export function prepareLocalCreateFromRaw<TModel extends Model>(
  collection: Collection<TModel>,
  raw: Record<string, unknown>
): TModel {
  return collection.prepareCreateFromDirtyRaw({
    ...raw,
    _status: 'created',
    _changed: '',
  });
}
