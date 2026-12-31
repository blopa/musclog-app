import { Q } from '@nozbe/watermelondb';

import type { TableRow } from '@/database/portableRows';
import { fetchRawByIds } from '@/database/queryByIds';
import { markUnsynced, readRows } from '@/database/quietWrites';
import { sharedFoodId } from '@/utils/cloud/sharedFoods';

import { type Ledger, NOWHERE } from './ledger';

const MUSCLE = 'muscle:';
const BASIC_PORTION = 'basic:';
const FOUNDATION = 'foundation:';

const isLive = Q.where('deleted_at', Q.eq(null));

const text = (value: unknown): string | null => (value == null ? null : String(value));

export const isBasicPortion = (row: TableRow): boolean =>
  row.source === 'basic' && row.gram_weight != null && row.owner_id == null;

export const isBasicPortionId = (wireId: string): boolean => wireId.startsWith(BASIC_PORTION);

export const isUntouched = (row: TableRow): boolean =>
  row.created_at === row.updated_at && !row.is_favorite;

export const isUntouchedFoundationFood = (row: TableRow): boolean =>
  row.source === 'foundation' && isUntouched(row);

function commonId(table: string, row: TableRow): string | null {
  if (row.deleted_at != null) {
    return null;
  }

  if (table === 'foods') {
    return sharedFoodId(text(row.source), text(row.external_id));
  }

  return table === 'food_portions' && isBasicPortion(row)
    ? `${BASIC_PORTION}${String(row.gram_weight)}`
    : null;
}

const byAge = (a: TableRow, b: TableRow): number =>
  Number(a.created_at) - Number(b.created_at) || String(a.id).localeCompare(String(b.id));

export class WireIds {
  private muscles: Promise<TableRow[]> | null = null;

  constructor(private readonly ledger: Ledger) {}

  async toWire(table: string, localIds: Iterable<string>): Promise<Map<string, string>> {
    const ids = [...new Set(localIds)];

    if (ids.length === 0) {
      return new Map();
    }

    if (table === 'muscles') {
      const names = new Map((await this.allMuscles()).map(({ id, name }) => [id, name]));
      return new Map(ids.map((id) => [id, names.has(id) ? `${MUSCLE}${names.get(id)}` : id]));
    }

    if (table !== 'foods' && table !== 'food_portions') {
      return new Map(ids.map((id) => [id, id]));
    }

    await this.ledger.load(table, ids);
    const unnamed = ids.filter((id) => !this.ledger.get(table, id));

    if (unnamed.length > 0) {
      await this.name(table, unnamed);
    }

    return new Map(ids.map((id) => [id, this.ledger.get(table, id)?.wireId ?? id]));
  }

  async toLocal(table: string, wireIds: Iterable<string>): Promise<Map<string, string>> {
    const ids = [...new Set(wireIds)];

    if (ids.length === 0) {
      return new Map();
    }

    if (table === 'muscles') {
      const byName = new Map(
        (await this.allMuscles()).map(({ id, name }) => [`${MUSCLE}${String(name)}`, String(id)])
      );
      return new Map(ids.map((id) => [id, byName.get(id) ?? id]));
    }

    if (table !== 'foods' && table !== 'food_portions') {
      return new Map(ids.map((id) => [id, id]));
    }

    await this.ledger.loadByWire(table, ids);
    const unknown = ids.filter((id) => !this.ledger.withWireId(table, id));

    if (unknown.length > 0) {
      await (table === 'foods' ? this.adoptFoods(unknown) : this.adoptPortions(unknown));
    }

    return new Map(ids.map((id) => [id, this.ledger.withWireId(table, id)?.localId ?? id]));
  }

  private async name(table: string, localIds: string[]): Promise<void> {
    const rows = (await fetchRawByIds<TableRow>(table, 'id', localIds)).sort(byAge);
    const wanted = new Map(rows.map((row) => [String(row.id), commonId(table, row)]));
    await this.ledger.loadByWire(
      table,
      [...wanted.values()].filter((id) => id !== null)
    );
    const taken = new Set<string>();
    const entries = rows.map((row) => {
      const localId = String(row.id);
      const common = wanted.get(localId) ?? null;
      const isFree =
        common !== null && !taken.has(common) && !this.ledger.withWireId(table, common);
      const wireId = isFree ? common : localId;
      taken.add(wireId);

      return { table, localId, wireId, document: NOWHERE };
    });
    await this.ledger.put(entries);
    await this.sendFoundationFoods(
      entries.filter(({ wireId }) => wireId.startsWith(FOUNDATION)).map(({ localId }) => localId)
    );
  }

  private async sendFoundationFoods(localIds: string[]): Promise<void> {
    const links = await fetchRawByIds<TableRow>('food_food_portions', 'food_id', localIds, isLive);
    await markUnsynced('foods', localIds);
    await markUnsynced(
      'food_food_portions',
      links.map(({ id }) => String(id))
    );
  }

  private async adoptFoods(wireIds: string[]): Promise<void> {
    const externalIds = wireIds.flatMap((id) => [id, id.slice(id.indexOf(':') + 1)]);
    const rows = await fetchRawByIds<TableRow>('foods', 'external_id', externalIds, isLive);
    await this.adopt('foods', wireIds, rows);
  }

  private async adoptPortions(wireIds: string[]): Promise<void> {
    const rows = wireIds.some(isBasicPortionId)
      ? await readRows('food_portions', Q.where('source', 'basic'), isLive)
      : [];
    await this.adopt('food_portions', wireIds, rows);
  }

  private async adopt(table: string, wireIds: string[], rows: TableRow[]): Promise<void> {
    const wanted = new Set(wireIds);
    await this.ledger.load(
      table,
      rows.map(({ id }) => String(id))
    );

    for (const row of [...rows].sort(byAge)) {
      const wireId = commonId(table, row);
      const localId = String(row.id);

      if (wireId !== null && wanted.has(wireId) && !this.ledger.get(table, localId)) {
        wanted.delete(wireId);
        await this.ledger.put([{ table, localId, wireId, document: NOWHERE }]);
      }
    }
  }

  private allMuscles(): Promise<TableRow[]> {
    this.muscles ??= readRows('muscles', isLive);
    return this.muscles;
  }
}
