import type { MicrosData } from '@/database/models';
import type { EditedFoodOverrides } from '@/types/foodEditing';

const EDIT_FORM_PRECISION = 0.01;

const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;

type MacroKey = (typeof MACRO_KEYS)[number];

export type FoodLogEditFood = {
  name?: string | null;
  barcode?: string | null;
  description?: string | null;
  micros?: MicrosData | null;
} & Partial<Record<MacroKey, number | null>>;

export type FoodLogEditSnapshot = {
  loggedFoodName?: string;
  loggedMicros?: MicrosData;
} & Record<
  'loggedCalories' | 'loggedProtein' | 'loggedCarbs' | 'loggedFat' | 'loggedFiber',
  number
>;

export type FoodLogFoodPatch = {
  name?: string;
  barcode?: string;
  description?: string;
  micros?: MicrosData;
} & Partial<Record<MacroKey, number>>;

export type FoodLogSnapshotPatch = {
  loggedFoodName?: string;
  loggedMicros?: MicrosData;
} & Partial<
  Record<'loggedCalories' | 'loggedProtein' | 'loggedCarbs' | 'loggedFat' | 'loggedFiber', number>
>;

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

  if (food && overrides.barcode != null && textChanged(overrides.barcode, food.barcode)) {
    plan.food.barcode = overrides.barcode;
  }

  if (
    food &&
    overrides.description != null &&
    textChanged(overrides.description, food.description)
  ) {
    plan.food.description = overrides.description;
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
    if (typeof next === 'number' && numberChanged(next, shownMicros[key as keyof MicrosData])) {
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
