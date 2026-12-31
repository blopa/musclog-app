import type { ReferencedTable } from './syncedTables';

export type IdMaps = Partial<Record<ReferencedTable, ReadonlyMap<string, string>>>;
export type IdSets = Record<ReferencedTable, Set<string>>;

export const emptyIdSets = (): IdSets => ({
  foods: new Set(),
  food_portions: new Set(),
  muscles: new Set(),
});

const TABLE_BY_KEY: Readonly<Record<string, ReferencedTable>> = {
  foodId: 'foods',
  food_id: 'foods',
  portionId: 'food_portions',
  portion_id: 'food_portions',
};

function visit(value: unknown, change: (table: ReferencedTable, id: string) => string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => visit(item, change));
  }

  if (typeof value !== 'object' || value === null) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => {
      const table = TABLE_BY_KEY[key];
      return [
        key,
        table && typeof inner === 'string' ? change(table, inner) : visit(inner, change),
      ];
    })
  );
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function collectJsonIds(text: string, into: IdSets): void {
  visit(parse(text), (table, id) => {
    into[table].add(id);
    return id;
  });
}

export function replaceJsonIds(text: string, maps: IdMaps): string {
  const document = parse(text);
  let changed = false;
  const translated = visit(document, (table, id) => {
    const next = maps[table]?.get(id) ?? id;
    changed ||= next !== id;
    return next;
  });

  return changed ? JSON.stringify(translated) : text;
}
