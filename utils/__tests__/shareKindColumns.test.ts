import { schema } from '@/database/schema';
import { SHARE_KINDS } from '@/utils/share/shareKinds';

const NEVER_SHARED = new Set(['deleted_at']);

const DELIBERATELY_UNSHARED: Record<string, Record<string, string[]>> = {
  nutritionDay: { nutrition_logs: ['external_id'] },
};

describe('share kind column allowlists', () => {
  for (const [kind, spec] of Object.entries(SHARE_KINDS)) {
    describe(kind, () => {
      it('declares an allowlist for every table it imports', () => {
        expect(Object.keys(spec.columns).sort()).toEqual([...spec.tables].sort());
      });

      it.each([...spec.tables])('matches the real schema for %s', (table) => {
        const tableSchema = schema.tables[table];
        expect(tableSchema).toBeDefined();

        const excluded = new Set(DELIBERATELY_UNSHARED[kind]?.[table] ?? []);
        const schemaColumns = Object.keys(tableSchema.columns)
          .filter((column) => !NEVER_SHARED.has(column) && !excluded.has(column))
          .sort();
        expect([...spec.columns[table]].sort()).toEqual(schemaColumns);
      });

      it('does not list a column it declares as deliberately unshared', () => {
        for (const [table, columns] of Object.entries(DELIBERATELY_UNSHARED[kind] ?? {})) {
          for (const column of columns) {
            expect(spec.columns[table]).not.toContain(column);
          }
        }
      });

      it('covers every foreign key and asset column it relies on', () => {
        for (const [table, foreignKeys] of Object.entries(spec.foreignKeys)) {
          for (const column of Object.keys(foreignKeys)) {
            expect(spec.columns[table]).toContain(column);
          }
        }
        for (const [table, assetColumns] of Object.entries(spec.assetColumns)) {
          for (const column of assetColumns) {
            expect(spec.columns[table]).toContain(column);
          }
        }
      });

      it('covers the polymorphic type columns its foreign keys discriminate on', () => {
        for (const [table, foreignKeys] of Object.entries(spec.foreignKeys)) {
          for (const target of Object.values(foreignKeys)) {
            if (typeof target !== 'string') {
              expect(spec.columns[table]).toContain(target.polymorphic.typeColumn);
            }
          }
        }
      });
    });
  }
});
