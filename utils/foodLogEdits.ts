import type { EditedFoodOverrides } from '@/types/foodEditing';
import type { MicrosData } from '@/utils/microsData';

const EDIT_FORM_PRECISION = 0.01;
const MICRO_FLOAT_NOISE_G = 1e-12;

const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;
export const OPTIONAL_FOOD_TEXT_KEYS = ['brand', 'barcode', 'description', 'imageUrl'] as const;

type MacroKey = (typeof MACRO_KEYS)[number];

type FoodEditableFields = {
  name: string;
  brand?: string | null;
  barcode?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  isFavorite?: boolean;
  micros: MicrosData;
} & Record<MacroKey, number>;

export type FoodLogEditFood = { [K in keyof FoodEditableFields]?: FoodEditableFields[K] | null };

export type FoodLogEditSnapshot = {
  loggedFoodName?: string;
  loggedMicros?: MicrosData;
} & Record<
  'loggedCalories' | 'loggedProtein' | 'loggedCarbs' | 'loggedFat' | 'loggedFiber',
  number
>;

export type FoodLogFoodPatch = Partial<FoodEditableFields>;

export type FoodLogSnapshotPatch = Partial<FoodLogEditSnapshot>;

export type FoodLogEditPlan = {
  food: FoodLogFoodPatch;
  snapshot: FoodLogSnapshotPatch;
};

const SNAPSHOT_MACRO_KEY = {
  calories: 'loggedCalories',
  protein: 'loggedProtein',
  carbs: 'loggedCarbs',
  fat: 'loggedFat',
  fiber: 'loggedFiber',
} as const satisfies Record<MacroKey, keyof FoodLogEditSnapshot>;

function numberChanged(next: number, current: number | null | undefined): boolean {
  return Math.abs(next - (current ?? 0)) >= EDIT_FORM_PRECISION;
}

function microChanged(next: number, current: number | undefined): boolean {
  return current === undefined || Math.abs(next - current) > MICRO_FLOAT_NOISE_G;
}

function textChanged(next: string, current: string | null | undefined): boolean {
  return next !== (current ?? '').trim();
}

export function planFoodLogEdits(
  overrides: EditedFoodOverrides,
  food: FoodLogEditFood | null,
  snapshot: FoodLogEditSnapshot
): FoodLogEditPlan {
  const plan: FoodLogEditPlan = { food: {}, snapshot: {} };
  const shownName = food ? food.name : snapshot.loggedFoodName;

  if (overrides.name != null && overrides.name !== '' && textChanged(overrides.name, shownName)) {
    plan.snapshot.loggedFoodName = overrides.name;
    if (food) {
      plan.food.name = overrides.name;
    }
  }

  for (const key of OPTIONAL_FOOD_TEXT_KEYS) {
    if (food && overrides[key] !== undefined) {
      const next = (overrides[key] ?? '').trim();
      if (textChanged(next, food[key])) {
        plan.food[key] = next || undefined;
      }
    }
  }

  if (
    food &&
    overrides.isFavorite !== undefined &&
    overrides.isFavorite !== Boolean(food.isFavorite)
  ) {
    plan.food.isFavorite = overrides.isFavorite;
  }

  for (const key of MACRO_KEYS) {
    const next = overrides[key];
    if (next == null) {
      continue;
    }

    const shown = food ? food[key] : snapshot[SNAPSHOT_MACRO_KEY[key]];
    if (numberChanged(next, shown)) {
      plan.snapshot[SNAPSHOT_MACRO_KEY[key]] = next;
      if (food) {
        plan.food[key] = next;
      }
    }
  }

  const shownMicros = (food ? food.micros : snapshot.loggedMicros) ?? {};
  const changedMicros: MicrosData = {};
  for (const [key, next] of Object.entries(overrides.micros ?? {})) {
    if (typeof next === 'number' && microChanged(next, shownMicros[key as keyof MicrosData])) {
      changedMicros[key as keyof MicrosData] = next;
    }
  }

  if (Object.keys(changedMicros).length > 0) {
    plan.snapshot.loggedMicros = { ...snapshot.loggedMicros, ...changedMicros };
    if (food) {
      plan.food.micros = { ...food.micros, ...changedMicros };
    }
  }

  return plan;
}
