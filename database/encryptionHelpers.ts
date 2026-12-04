import {
  decryptDatabaseValue,
  encrypt,
  encryptDatabaseValue,
  getEncryptionKey,
} from '@/utils/encryption';

export type NutritionLogSnapshotPlain = {
  loggedFoodName?: string;
  loggedCalories: number;
  loggedProtein: number;
  loggedCarbs: number;
  loggedFat: number;
  loggedFiber: number;
  loggedMicros?: Record<string, number | undefined>;
};

export type NutritionLogSnapshotExportFields = {
  logged_food_name: string;
  logged_calories: number;
  logged_protein: number;
  logged_carbs: number;
  logged_fat: number;
  logged_fiber: number;
  logged_micros_json: string;
  _decrypted: true;
};

function parsePlainMicrosJson(value: unknown): Record<string, number> | undefined {
  if (value == null || value === '') {
    return undefined;
  }

  if (typeof value === 'object') {
    const out: Record<string, number> = {};
    for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
      if (typeof raw === 'number' && !Number.isNaN(raw)) {
        out[key] = raw;
      }
    }

    return Object.keys(out).length > 0 ? out : undefined;
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  try {
    const parsed = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null) {
      return undefined;
    }

    const out: Record<string, number> = {};
    for (const [key, raw] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof raw === 'number' && !Number.isNaN(raw)) {
        out[key] = raw;
      }
    }

    return Object.keys(out).length > 0 ? out : undefined;
  } catch {
    return undefined;
  }
}

export function readPlainNutritionLogSnapshotRow(
  row: Record<string, unknown>
): NutritionLogSnapshotPlain {
  return {
    loggedFoodName: row.logged_food_name != null ? String(row.logged_food_name) : undefined,
    loggedCalories: Number(row.logged_calories ?? 0),
    loggedProtein: Number(row.logged_protein ?? 0),
    loggedCarbs: Number(row.logged_carbs ?? 0),
    loggedFat: Number(row.logged_fat ?? 0),
    loggedFiber: Number(row.logged_fiber ?? 0),
    loggedMicros: parsePlainMicrosJson(row.logged_micros_json),
  };
}

export async function decryptNutritionLogSnapshotRow(
  row: Record<string, unknown>
): Promise<NutritionLogSnapshotPlain> {
  const [
    loggedFoodName,
    loggedCalories,
    loggedProtein,
    loggedCarbs,
    loggedFat,
    loggedFiber,
    micros,
  ] = await Promise.all([
    decryptOptionalString(row.logged_food_name as string | undefined),
    decryptNumber(row.logged_calories as string | undefined),
    decryptNumber(row.logged_protein as string | undefined),
    decryptNumber(row.logged_carbs as string | undefined),
    decryptNumber(row.logged_fat as string | undefined),
    decryptNumber(row.logged_fiber as string | undefined),
    decryptJson(row.logged_micros_json as string | undefined),
  ]);

  return {
    loggedFoodName: loggedFoodName || undefined,
    loggedCalories,
    loggedProtein,
    loggedCarbs,
    loggedFat,
    loggedFiber,
    loggedMicros: Object.keys(micros).length > 0 ? micros : undefined,
  };
}

export function nutritionLogSnapshotToExportFields(
  snapshot: NutritionLogSnapshotPlain
): NutritionLogSnapshotExportFields {
  return {
    logged_food_name: snapshot.loggedFoodName ?? '',
    logged_calories: snapshot.loggedCalories,
    logged_protein: snapshot.loggedProtein,
    logged_carbs: snapshot.loggedCarbs,
    logged_fat: snapshot.loggedFat,
    logged_fiber: snapshot.loggedFiber,
    logged_micros_json: snapshot.loggedMicros ? JSON.stringify(snapshot.loggedMicros) : '',
    _decrypted: true,
  };
}

export async function readSavedForLaterGroupNote(row: Record<string, unknown>): Promise<string> {
  if (row._decrypted === true) {
    return row.note != null ? String(row.note) : '';
  }

  return decryptOptionalString(row.note as string | undefined);
}

export async function encryptOptionalString(value: string | undefined | null): Promise<string> {
  if (value === undefined || value === null) {
    return '';
  }

  const trimmed = String(value).trim();
  if (!trimmed) {
    return '';
  }

  return encryptDatabaseValue(trimmed);
}

export async function decryptOptionalString(cipher: string | undefined | null): Promise<string> {
  if (!cipher || !String(cipher).trim()) {
    return '';
  }

  return decryptDatabaseValue(cipher);
}

export async function encryptNumber(value: number): Promise<string> {
  const text = String(value);
  if (text === '' || (text !== '0' && Number.isNaN(Number(text)))) {
    return '';
  }

  const key = await getEncryptionKey();
  return encrypt(text, key);
}

export async function decryptNumber(cipher: string | undefined | null): Promise<number> {
  if (!cipher || String(cipher).trim() === '') {
    return 0;
  }

  const trimmed = String(cipher).trim();
  let decrypted: string | undefined;
  try {
    decrypted = await decryptDatabaseValue(cipher);
  } catch {
    // Pre-encryption rows are not valid ciphertext and some byte sequences make CryptoJS throw.
  }

  if (decrypted && decrypted.trim()) {
    const n = parseFloat(decrypted);
    if (!Number.isNaN(n)) {
      return n;
    }
  }

  const asNum = parseFloat(trimmed);
  return Number.isNaN(asNum) ? 0 : asNum;
}

export async function encryptDate(value: number): Promise<string> {
  return encryptNumber(value);
}

export async function decryptDate(cipher: string | undefined | null): Promise<number> {
  return decryptNumber(cipher);
}

export async function encryptJson(
  value: Record<string, number | undefined> | undefined | null
): Promise<string> {
  if (value === undefined || value === null || Object.keys(value).length === 0) {
    return '';
  }

  const text = JSON.stringify(value);
  return encryptDatabaseValue(text);
}

export async function decryptJson(
  cipher: string | undefined | null
): Promise<Record<string, number>> {
  if (!cipher || String(cipher).trim() === '') {
    return {};
  }

  const trimmed = String(cipher).trim();
  const tryParse = (s: string): Record<string, number> | undefined => {
    try {
      const parsed = JSON.parse(s);
      if (typeof parsed !== 'object' || parsed === null) {
        return undefined;
      }

      const out: Record<string, number> = {};
      for (const k of Object.keys(parsed)) {
        const v = parsed[k];
        if (typeof v === 'number' && !Number.isNaN(v)) {
          out[k] = v;
        }
      }

      return out;
    } catch {
      return undefined;
    }
  };

  let decrypted: string | undefined;
  try {
    decrypted = await decryptDatabaseValue(cipher);
  } catch {
    // Legacy JSON is plaintext, so feeding it to the cipher can fail before fallback parsing.
  }

  if (decrypted && decrypted.trim()) {
    const parsed = tryParse(decrypted);
    if (parsed) {
      return parsed;
    }
  }

  return tryParse(trimmed) ?? {};
}

export async function encryptNutritionLogSnapshot(plain: NutritionLogSnapshotPlain): Promise<{
  loggedFoodName: string;
  loggedCalories: string;
  loggedProtein: string;
  loggedCarbs: string;
  loggedFat: string;
  loggedFiber: string;
  loggedMicrosJson: string;
}> {
  const [
    loggedFoodName,
    loggedCalories,
    loggedProtein,
    loggedCarbs,
    loggedFat,
    loggedFiber,
    loggedMicrosJson,
  ] = await Promise.all([
    encryptOptionalString(plain.loggedFoodName),
    encryptNumber(plain.loggedCalories),
    encryptNumber(plain.loggedProtein),
    encryptNumber(plain.loggedCarbs),
    encryptNumber(plain.loggedFat),
    encryptNumber(plain.loggedFiber),
    encryptJson(plain.loggedMicros),
  ]);

  return {
    loggedFoodName,
    loggedCalories,
    loggedProtein,
    loggedCarbs,
    loggedFat,
    loggedFiber,
    loggedMicrosJson,
  };
}

export type NutritionLogSnapshotRawPatch = Partial<
  Record<
    | 'loggedFoodNameRaw'
    | 'loggedCaloriesRaw'
    | 'loggedProteinRaw'
    | 'loggedCarbsRaw'
    | 'loggedFatRaw'
    | 'loggedFiberRaw'
    | 'loggedMicrosRaw',
    string
  >
>;

const SNAPSHOT_NUMBER_RAW_FIELDS = [
  ['loggedCalories', 'loggedCaloriesRaw'],
  ['loggedProtein', 'loggedProteinRaw'],
  ['loggedCarbs', 'loggedCarbsRaw'],
  ['loggedFat', 'loggedFatRaw'],
  ['loggedFiber', 'loggedFiberRaw'],
] as const satisfies readonly (readonly [
  keyof NutritionLogSnapshotPlain,
  keyof NutritionLogSnapshotRawPatch,
])[];

export async function encryptNutritionLogSnapshotPatch(
  patch: Partial<NutritionLogSnapshotPlain>
): Promise<NutritionLogSnapshotRawPatch> {
  const pending: Promise<[keyof NutritionLogSnapshotRawPatch, string]>[] = [];
  const add = (field: keyof NutritionLogSnapshotRawPatch, value: Promise<string>) => {
    pending.push(value.then((cipher) => [field, cipher]));
  };

  if (patch.loggedFoodName !== undefined) {
    add('loggedFoodNameRaw', encryptOptionalString(patch.loggedFoodName));
  }

  for (const [key, field] of SNAPSHOT_NUMBER_RAW_FIELDS) {
    const value = patch[key];
    if (value !== undefined) {
      add(field, encryptNumber(value));
    }
  }

  if (patch.loggedMicros !== undefined) {
    add('loggedMicrosRaw', encryptJson({ ...patch.loggedMicros }));
  }

  return Object.fromEntries(await Promise.all(pending));
}

export async function encryptUserMetricFields(plain: {
  value: number;
  unit?: string;
  date: number;
}): Promise<{ value: string; unit: string }> {
  const [value, unit] = await Promise.all([
    encryptNumber(plain.value),
    encryptOptionalString(plain.unit),
  ]);

  return { value, unit: unit || '' };
}
