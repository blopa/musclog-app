import type { MicrosData } from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import type { MealNutrients } from '@/utils/recipeGraph';

export type MealPrepIngredient = {
  foodId: string;
  name: string;
  grams: number;
  nutrients: MealNutrients;
  micros: MicrosData;
};
export type MealPrepUnit = 'servings' | 'grams';
export type MealPrepBatchInput = {
  recipeId: string;
  multiplier: number;
  servings: number;
  cookedGrams?: number;
  cookedOn: string;
  note?: string;
};
export type MealPrepBatchData = MealPrepBatchInput & {
  name: string;
  ingredients: MealPrepIngredient[];
};
export type MealPrepBatch = MealPrepBatchData & {
  id: string;
  remaining: number;
  unassigned: number;
  closed: boolean;
  yieldLocked?: boolean;
  portions: MealPrepPortion[];
};
export type MealPrepPortionData = {
  batchId?: string;
  reservationId?: string;
  kind: 'logged' | 'discarded' | 'closed';
  servings: number;
  grams?: number;
  date?: string;
  mealType?: MealType;
  groupId?: string;
  logIds?: string[];
  undone?: boolean;
  /** Kept on recipe-only portions so an edit never re-resolves the current recipe. */
  snapshot?: MealPrepBatchData;
};
export type MealPrepPortion = MealPrepPortionData & { id: string };
export type MealPrepPortionInput = {
  batchId: string;
  quantity: number;
  unit: MealPrepUnit;
  operationId?: string;
};
export type MealPrepLogInput = MealPrepPortionInput & {
  date: Date;
  mealType: MealType;
  consumedTime?: Date;
  reservationId?: string;
};
export type MealPrepLogReservationInput = {
  reservationId: string;
  date: Date;
  servings?: number;
  mealType?: MealType;
  consumedTime?: Date;
  operationId?: string;
};
export type MealPrepCookInput = {
  id?: string;
  recipeId: string;
  multiplier: number;
  expectedServings: number;
  date: string;
  note?: string;
};
export type MealPrepCookPlan = Omit<MealPrepCookInput, 'id'> & {
  id: string;
  name: string;
  status: 'planned' | 'cooked' | 'cancelled';
  batchId?: string;
  ingredients: MealPrepIngredient[];
};
export type MealPrepReservationInput = {
  id?: string;
  recipeId?: string;
  batchId?: string;
  date: string;
  mealType: MealType;
  servings: number;
  note?: string;
};
export type MealPrepImportItem = Omit<MealPrepReservationInput, 'id' | 'batchId' | 'recipeId'> & {
  recipeId: string;
  name: string;
};
export type MealPrepReservation = Omit<MealPrepReservationInput, 'id'> & {
  id: string;
  name: string;
  status: 'planned' | 'logged' | 'skipped';
};
export type MealPrepShoppingItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  checked: boolean;
  sources: string[];
  manual: boolean;
  changed?: boolean;
  /** Present when this row represents only some of the cooks using this ingredient. */
  cookScope?: string[];
};
export type MealPrepShoppingInput = Omit<
  MealPrepShoppingItem,
  'id' | 'sources' | 'manual' | 'checked'
> & {
  id?: string;
  sources?: string[];
  manual?: boolean;
  checked?: boolean;
};
export type MealPrepShoppingOverride = MealPrepShoppingItem & {
  hidden?: boolean;
  baseQuantity?: number;
  baseSourceIds?: string[];
};
export type MealPrepBudgetInput = { date: string; shares: Partial<Record<MealType, number>> };
export type MealPrepBudget = MealPrepBudgetInput & {
  targets: MealNutrients | null;
  allocations: Partial<Record<MealType, MealNutrients>>;
  unallocated: MealNutrients | null;
};
export type MealPrepState = {
  planningEnabled?: boolean;
  batches: MealPrepBatch[];
  cookPlans: MealPrepCookPlan[];
  reservations: MealPrepReservation[];
  budgets: MealPrepBudget[];
};
export type MealPrepRecords = {
  batch: MealPrepBatchData;
  portion: MealPrepPortionData;
  cook: Omit<MealPrepCookPlan, 'id'>;
  reservation: Omit<MealPrepReservation, 'id'>;
  shopping: MealPrepShoppingOverride;
  budget: MealPrepBudgetInput;
  preference: { planningEnabled: boolean };
};
export type MealPrepRecordKind = keyof MealPrepRecords;
