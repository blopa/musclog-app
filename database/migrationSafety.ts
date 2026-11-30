import type { SchemaMigrations } from '@nozbe/watermelondb/Schema/migrations';

// WatermelonDB migration step types that only add new, empty schema structures.
// Applying them leaves every existing row byte-for-byte unchanged, so there is
// nothing a pre-migration snapshot could protect. Only `sql` steps (raw SQL:
// backfills, rewrites, drops) can touch existing data.
const ADDITIVE_MIGRATION_STEP_TYPES: ReadonlySet<string> = new Set(['create_table', 'add_columns']);

export function pendingMigrationsCanTouchExistingData(
  migrations: SchemaMigrations,
  fromVersion: number,
  toVersion: number
): boolean {
  return migrations.sortedMigrations
    .filter((migration) => migration.toVersion > fromVersion && migration.toVersion <= toVersion)
    .some((migration) =>
      migration.steps.some((step) => !ADDITIVE_MIGRATION_STEP_TYPES.has(step.type))
    );
}
