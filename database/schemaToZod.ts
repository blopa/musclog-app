import { type ColumnSchema, type TableSchema } from '@nozbe/watermelondb/Schema';
import { z } from 'zod';

import { EXPORT_PLATFORMS } from '@/constants/platform';
import { WORKOUT_SET_COMPLETION_STATUSES } from '@/utils/workoutSetCompletion';

import { schema as watermelonSchema } from './schema';

const typeMapping: Record<string, () => z.ZodTypeAny> = {
  string: () => z.string(),
  number: () => z.number(),
  // SQLite has no native boolean type — WatermelonDB stores booleans as 0/1 integers on native.
  // Coerce 0→false and 1→true so exports from mobile validate and import correctly on web.
  boolean: () =>
    z.preprocess((v) => {
      if (v === 0) {
        return false;
      }

      if (v === 1) {
        return true;
      }

      return v;
    }, z.boolean()),
};

const ENCRYPTED_NUMBER_FIELDS: Record<string, string[]> = {
  user_metrics: ['value'],
  nutrition_logs: [
    'logged_calories',
    'logged_protein',
    'logged_carbs',
    'logged_fat',
    'logged_fiber',
  ],
  saved_for_later_items: [
    'logged_calories',
    'logged_protein',
    'logged_carbs',
    'logged_fat',
    'logged_fiber',
  ],
};

function columnToZodType(
  tableName: string,
  column: {
    name: string;
    type: string;
    isOptional?: boolean;
  }
): z.ZodTypeAny {
  if (tableName === 'workout_log_sets' && column.name === 'completion_status') {
    return z.enum(WORKOUT_SET_COMPLETION_STATUSES);
  }

  if (tableName === 'workout_log_sets' && column.name === 'difficulty_level') {
    const difficultyLevel = z.number().finite().min(1).max(10);
    return column.isOptional ? difficultyLevel.optional().nullable() : difficultyLevel;
  }

  const encryptedFields = ENCRYPTED_NUMBER_FIELDS[tableName] || [];
  if (encryptedFields.includes(column.name)) {
    let zodType: z.ZodTypeAny = z.union([z.string(), z.number()]);

    if (column.isOptional) {
      zodType = zodType.optional().nullable();
    }

    return zodType;
  }

  const typeFn = typeMapping[column.type];
  if (!typeFn) {
    console.warn(`Unknown column type: ${column.type}, defaulting to string`);
    return z.string();
  }

  let zodType = typeFn();

  if (column.isOptional) {
    zodType = zodType.optional().nullable();
  }

  return zodType;
}

function generateTableSchema(
  tableName: string,
  columns: { name: string; type: string; isOptional?: boolean }[]
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};

  shape.id = z.string().min(1).max(100);

  for (const column of columns) {
    if (column.name === 'id') {
      continue;
    }

    shape[column.name] = columnToZodType(tableName, column);
  }

  return z.object(shape).passthrough();
}

function getColumnsFromTable(
  table: TableSchema
): { name: string; type: string; isOptional?: boolean }[] {
  if (!table) {
    return [];
  }

  if (Array.isArray(table.columnArray)) {
    return table.columnArray.map((col: ColumnSchema) => ({
      name: col.name,
      type: col.type,
      isOptional: col.isOptional,
    }));
  }

  if (table.columns && typeof table.columns === 'object') {
    return Object.values(table.columns).map((col: ColumnSchema) => ({
      name: col.name,
      type: col.type,
      isOptional: col.isOptional,
    }));
  }

  return [];
}

function getTablesFromSchema(): {
  name: string;
  columns: { name: string; type: string; isOptional?: boolean }[];
}[] {
  const tablesMap = watermelonSchema.tables;

  return Object.entries(tablesMap).map(([name, table]) => ({
    name,
    columns: getColumnsFromTable(table),
  }));
}

export function generateExportValidationSchema(): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const tableSchemas: Record<string, z.ZodTypeAny> = {};
  const tables = getTablesFromSchema();

  for (const table of tables) {
    const tableName = table.name;
    tableSchemas[tableName] = z.array(generateTableSchema(tableName, table.columns)).optional();
  }

  return z
    .object({
      _exportVersion: z.number().int().min(1).max(100),
      _exportPlatform: z.enum(EXPORT_PLATFORMS).optional(),
      ...tableSchemas,
      _async_storage_: z.record(z.string(), z.string().nullable().optional()).optional(),
    })
    .passthrough();
}

export const ExportDumpSchema = generateExportValidationSchema();

export type ValidatedExportDump = z.infer<typeof ExportDumpSchema>;

export type ValidationResult =
  | { success: true; data: ValidatedExportDump }
  | { success: false; error: string; details: string[] };

export function validateExportDump(data: unknown): ValidationResult {
  const result = ExportDumpSchema.safeParse(data);

  if (!result.success) {
    const issues = result.error.issues;
    const errors = issues.map((err) => {
      const path = err.path.map(String).join('.');
      return `${path}: ${err.message}`;
    });

    return {
      success: false,
      error: `Export validation failed with ${errors.length} error(s)`,
      details: errors,
    };
  }

  return { success: true, data: result.data };
}
