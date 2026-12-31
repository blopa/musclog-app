import { decryptDatabaseValue, encryptDatabaseValue } from '@/utils/encryption';

import {
  decryptNumber,
  decryptNutritionLogSnapshotRow,
  decryptOptionalString,
  encryptNutritionLogSnapshot,
  encryptOptionalString,
  encryptUserMetricFields,
  nutritionLogSnapshotToExportFields,
  readPlainNutritionLogSnapshotRow,
} from './encryptionHelpers';

export const TABLES_KEPT_SEALED: ReadonlySet<string> = new Set([
  'scale_readings',
  'meal_prep_records',
]);

export type TableRow = Record<string, unknown>;

interface RowCipher {
  open: (row: TableRow) => Promise<TableRow>;
  seal: (row: TableRow) => Promise<TableRow>;
}

const optionalText = (value: unknown): string | undefined =>
  value == null ? undefined : String(value);

const loggedFood: RowCipher = {
  open: async (row) => {
    const { _decrypted, ...plain } = nutritionLogSnapshotToExportFields(
      await decryptNutritionLogSnapshotRow(row)
    );

    return { ...row, ...plain };
  },
  seal: async (row) => {
    const sealed = await encryptNutritionLogSnapshot(readPlainNutritionLogSnapshotRow(row));

    return {
      ...row,
      logged_food_name: sealed.loggedFoodName,
      logged_calories: sealed.loggedCalories,
      logged_protein: sealed.loggedProtein,
      logged_carbs: sealed.loggedCarbs,
      logged_fat: sealed.loggedFat,
      logged_fiber: sealed.loggedFiber,
      logged_micros_json: sealed.loggedMicrosJson,
    };
  },
};

const measurement: RowCipher = {
  open: async (row) => {
    const [value, unit] = await Promise.all([
      decryptNumber(optionalText(row.value)),
      decryptOptionalString(optionalText(row.unit)),
    ]);

    return { ...row, value, unit };
  },
  seal: async (row) => {
    const { value, unit } = await encryptUserMetricFields({
      value: Number(row.value),
      unit: optionalText(row.unit) ?? '',
      date: Number(row.date),
    });

    return { ...row, value, unit };
  },
};

const note: RowCipher = {
  open: async (row) => ({ ...row, note: await decryptOptionalString(optionalText(row.note)) }),
  seal: async (row) => ({ ...row, note: await encryptOptionalString(optionalText(row.note)) }),
};

const isJsonObject = (text: string): boolean => {
  const value: unknown = JSON.parse(text);
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const payload: RowCipher = {
  open: async (row) => {
    const text = await decryptDatabaseValue(optionalText(row.payload));

    if (!text || !isJsonObject(text)) {
      throw new Error('This record cannot be read');
    }

    return { ...row, payload: text };
  },
  seal: async (row) => ({ ...row, payload: await encryptDatabaseValue(String(row.payload)) }),
};

const CIPHERS: Readonly<Record<string, RowCipher>> = {
  nutrition_logs: loggedFood,
  saved_for_later_items: loggedFood,
  saved_for_later_groups: note,
  user_metrics: measurement,
  scale_readings: payload,
  meal_prep_records: payload,
};

export const hasEncryptedColumns = (table: string): boolean => table in CIPHERS;

export const openRow = async (table: string, row: TableRow): Promise<TableRow> =>
  CIPHERS[table]?.open(row) ?? row;

export const sealRow = async (table: string, row: TableRow): Promise<TableRow> =>
  CIPHERS[table]?.seal(row) ?? row;
