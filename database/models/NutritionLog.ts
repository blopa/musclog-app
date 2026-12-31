import type { Relation } from '@nozbe/watermelondb';
import { Model } from '@nozbe/watermelondb';
import { field, relation, writer } from '@nozbe/watermelondb/decorators';

import { decryptJson, decryptNumber, decryptOptionalString } from '@/database/encryptionHelpers';
import i18n from '@/lang/lang';
import { formatLocalCalendarDayIso, localDayStartFromUtcMs } from '@/utils/calendarDate';
import { dropUnstatedZeros, isExternalMicroSource } from '@/utils/foodMicrosPolicy';
import { handleError } from '@/utils/handleError';
import { inferCaloriesFromMacrosPer100g } from '@/utils/inferCaloriesFromMacros';
import type { MealType } from '@/utils/mealTypes';
import type { MicrosData } from '@/utils/microsData';

import type { FoodNutritionBasis } from './Food';
import Food from './Food';
import FoodPortion from './FoodPortion';

export type { MealType };

function scaleMicros(micros: MicrosData, scale: number): MicrosData {
  const scaled: MicrosData = {};
  for (const [key, value] of Object.entries(micros)) {
    if (typeof value === 'number') {
      scaled[key] = Math.max(0, value) * scale;
    }
  }

  return scaled;
}

export interface DecryptedNutritionLogSnapshot {
  loggedFoodName?: string;
  loggedCalories: number;
  loggedProtein: number;
  loggedCarbs: number;
  loggedFat: number;
  loggedFiber: number;
  loggedNutriscore?: string;
  loggedEcoscore?: string;
  loggedNovaGroup?: number;
  loggedMicros?: MicrosData;
  snapshotBasis?: FoodNutritionBasis;
}

type LoggedNutrientSnapshot = Pick<
  DecryptedNutritionLogSnapshot,
  'loggedCalories' | 'loggedProtein' | 'loggedCarbs' | 'loggedFat' | 'loggedFiber' | 'loggedMicros'
>;

type LoggedNutrientTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  alcohol: number;
};

type ConsumedNutrients = LoggedNutrientTotals & {
  recordedMicros: MicrosData | undefined;
  scale: number;
};

const NOTHING_CONSUMED: LoggedNutrientTotals = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  alcohol: 0,
};

function isCompleteSnapshot(s: LoggedNutrientSnapshot): boolean {
  return (
    typeof s.loggedCalories === 'number' &&
    !Number.isNaN(s.loggedCalories) &&
    typeof s.loggedProtein === 'number' &&
    typeof s.loggedCarbs === 'number' &&
    typeof s.loggedFat === 'number' &&
    typeof s.loggedFiber === 'number'
  );
}

export default class NutritionLog extends Model {
  static table = 'nutrition_logs';

  static associations = {
    foods: { type: 'belongs_to' as const, key: 'food_id' },
    food_portions: { type: 'belongs_to' as const, key: 'portion_id' },
  };

  @field('food_id') declare foodId: string;
  @field('external_id') externalId?: string;
  @field('date') declare date: number;
  @field('timezone') timezone?: string;
  @field('type') declare type: MealType;

  @field('amount') declare amount: number;
  @field('portion_id') portionId?: string;
  @field('entered_unit') enteredUnit?: string;
  @field('entered_amount') enteredAmount?: number;

  @field('logged_food_name') loggedFoodNameRaw?: string;
  @field('logged_calories') loggedCaloriesRaw?: string;
  @field('logged_protein') loggedProteinRaw?: string;
  @field('logged_carbs') loggedCarbsRaw?: string;
  @field('logged_fat') loggedFatRaw?: string;
  @field('logged_fiber') loggedFiberRaw?: string;
  @field('logged_nutriscore') loggedNutriscore?: string;
  @field('logged_ecoscore') loggedEcoscore?: string;
  @field('logged_nova_group') loggedNovaGroup?: number;
  @field('logged_micros_json') loggedMicrosRaw?: string;
  @field('snapshot_basis') snapshotBasis?: FoodNutritionBasis;

  @field('group_id') groupId?: string;
  @field('logged_meal_name') loggedMealName?: string;

  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @relation('foods', 'food_id') declare food: Relation<Food>;
  @relation('food_portions', 'portion_id') portion?: Relation<FoodPortion>;

  @writer
  async markAsDeleted(): Promise<void> {
    await this.update((record) => {
      record.deletedAt = Date.now();
      record.updatedAt = Date.now();
    });
  }

  @writer
  async updateAmount(amount: number): Promise<void> {
    await this.update((record) => {
      record.amount = amount;
      record.updatedAt = Date.now();
    });
  }

  @writer
  async updateMealType(type: MealType): Promise<void> {
    await this.update((record) => {
      record.type = type;
      record.updatedAt = Date.now();
    });
  }

  @writer
  async updatePortion(portionId?: string): Promise<void> {
    await this.update((record) => {
      record.portionId = portionId;
      record.updatedAt = Date.now();
    });
  }

  @writer
  async updateDate(date: number): Promise<void> {
    await this.update((record) => {
      record.date = date;
      record.updatedAt = Date.now();
    });
  }

  async getDecryptedSnapshot(): Promise<DecryptedNutritionLogSnapshot> {
    const [
      loggedFoodName,
      loggedCalories,
      loggedProtein,
      loggedCarbs,
      loggedFat,
      loggedFiber,
      loggedMicros,
    ] = await Promise.all([
      decryptOptionalString(this.loggedFoodNameRaw),
      decryptNumber(this.loggedCaloriesRaw),
      decryptNumber(this.loggedProteinRaw),
      decryptNumber(this.loggedCarbsRaw),
      decryptNumber(this.loggedFatRaw),
      decryptNumber(this.loggedFiberRaw),
      decryptJson(this.loggedMicrosRaw),
    ]);
    return {
      loggedFoodName: loggedFoodName || undefined,
      loggedCalories,
      loggedProtein,
      loggedCarbs,
      loggedFat,
      loggedFiber,
      loggedNutriscore: this.loggedNutriscore || undefined,
      loggedEcoscore: this.loggedEcoscore || undefined,
      loggedNovaGroup: this.loggedNovaGroup ?? undefined,
      loggedMicros: Object.keys(loggedMicros).length > 0 ? loggedMicros : undefined,
      snapshotBasis: this.snapshotBasis ?? 'per_100g',
    };
  }

  async hasSnapshot(): Promise<boolean> {
    return isCompleteSnapshot(await this.getDecryptedNutrients());
  }

  private async getDecryptedNutrients(): Promise<LoggedNutrientSnapshot> {
    const [loggedCalories, loggedProtein, loggedCarbs, loggedFat, loggedFiber, loggedMicros] =
      await Promise.all([
        decryptNumber(this.loggedCaloriesRaw),
        decryptNumber(this.loggedProteinRaw),
        decryptNumber(this.loggedCarbsRaw),
        decryptNumber(this.loggedFatRaw),
        decryptNumber(this.loggedFiberRaw),
        decryptJson(this.loggedMicrosRaw),
      ]);

    return {
      loggedCalories,
      loggedProtein,
      loggedCarbs,
      loggedFat,
      loggedFiber,
      loggedMicros: Object.keys(loggedMicros).length > 0 ? loggedMicros : undefined,
    };
  }

  async getGramWeight(fallbackPortion?: FoodPortion | null): Promise<number> {
    if (this.snapshotBasis === 'per_serving') {
      return 0;
    }

    if (this.portionId) {
      try {
        const portion = fallbackPortion !== undefined ? fallbackPortion : await this.portion;
        if (portion) {
          return this.amount * (portion.gramWeight ?? 0);
        }
      } catch (error) {
        handleError(error, 'NutritionLog.getGramWeight');
      }
    }

    return this.amount;
  }

  async getDisplayAmount(): Promise<{ value: number; unit: string }> {
    if (this.snapshotBasis === 'per_serving') {
      try {
        const portion = this.portionId ? await this.portion : null;
        return {
          value: this.amount,
          unit: portion?.name || i18n.t('food.foodDetails.serving'),
        };
      } catch {
        return {
          value: this.amount,
          unit: i18n.t('food.foodDetails.serving'),
        };
      }
    }

    return { value: await this.getGramWeight(), unit: 'g' };
  }

  async getMacroGrams(): Promise<{ protein: number; carbs: number; fat: number }> {
    const [protein, carbs, fat] = await Promise.all([
      decryptNumber(this.loggedProteinRaw),
      decryptNumber(this.loggedCarbsRaw),
      decryptNumber(this.loggedFatRaw),
    ]);
    const scale =
      this.snapshotBasis === 'per_serving' ? this.amount : (await this.getGramWeight()) / 100;

    return {
      protein: Math.max(0, protein) * scale,
      carbs: Math.max(0, carbs) * scale,
      fat: Math.max(0, fat) * scale,
    };
  }

  async getNutrients(): Promise<LoggedNutrientTotals> {
    try {
      const { calories, protein, carbs, fat, fiber, alcohol } = await this.readConsumed();
      return { calories, protein, carbs, fat, fiber, alcohol };
    } catch (error) {
      console.error('Error getting nutrients for nutrition log:', error);
      return { ...NOTHING_CONSUMED };
    }
  }

  async getNutrientsAndMicros(
    fallbackFood?: Food | null,
    fallbackPortion?: FoodPortion | null
  ): Promise<LoggedNutrientTotals & { micros: MicrosData }> {
    try {
      const { recordedMicros, scale, ...totals } = await this.readConsumed(
        fallbackFood,
        fallbackPortion
      );
      const food = fallbackFood ?? (await this.currentFood());
      const micros = recordedMicros ?? food?.micros ?? {};
      const stated = isExternalMicroSource(food?.source, food?.isAiGenerated)
        ? dropUnstatedZeros(micros, food?.micros)
        : micros;

      return { ...totals, micros: scaleMicros(stated, scale) };
    } catch (error) {
      handleError(error, 'NutritionLog.getNutrientsAndMicros');
      return { ...NOTHING_CONSUMED, micros: {} };
    }
  }

  private async readConsumed(
    fallbackFood?: Food | null,
    fallbackPortion?: FoodPortion | null
  ): Promise<ConsumedNutrients> {
    const snapshot = await this.getDecryptedNutrients();

    return isCompleteSnapshot(snapshot)
      ? this.consumedFromSnapshot(snapshot, fallbackPortion)
      : this.consumedFromFood(fallbackFood, fallbackPortion);
  }

  private async consumedFromSnapshot(
    snapshot: LoggedNutrientSnapshot,
    fallbackPortion?: FoodPortion | null
  ): Promise<ConsumedNutrients> {
    const isPerServing = this.snapshotBasis === 'per_serving';
    const scale = isPerServing ? this.amount : (await this.getGramWeight(fallbackPortion)) / 100;
    const loggedAlcohol = snapshot.loggedMicros?.alcohol ?? 0;
    const loggedCalories = snapshot.loggedCalories ?? 0;
    const calories =
      !isPerServing && loggedCalories === 0 && loggedAlcohol > 0
        ? inferCaloriesFromMacrosPer100g(
            snapshot.loggedProtein,
            snapshot.loggedCarbs,
            snapshot.loggedFat,
            snapshot.loggedFiber,
            loggedAlcohol
          )
        : loggedCalories;
    const consumed = (amount: number | undefined) => Math.max(0, amount ?? 0) * scale;

    return {
      calories: consumed(calories),
      protein: consumed(snapshot.loggedProtein),
      carbs: consumed(snapshot.loggedCarbs),
      fat: consumed(snapshot.loggedFat),
      fiber: consumed(snapshot.loggedFiber),
      alcohol: consumed(loggedAlcohol),
      recordedMicros: snapshot.loggedMicros,
      scale,
    };
  }

  private async consumedFromFood(
    fallbackFood?: Food | null,
    fallbackPortion?: FoodPortion | null
  ): Promise<ConsumedNutrients> {
    const food = fallbackFood ?? (await this.food);
    if (!food) {
      throw new Error('Food not found for nutrition log');
    }

    const isPerServing = food.resolvedNutritionBasis === 'per_serving';
    const totalGrams = isPerServing ? 0 : await this.getGramWeight(fallbackPortion);
    const scale = isPerServing ? this.amount : totalGrams / 100;
    const nutrients = isPerServing
      ? food.getNutrientsForServingCount(this.amount)
      : food.getNutrientsForAmount(totalGrams);

    return {
      calories: nutrients.calories,
      protein: nutrients.protein,
      carbs: nutrients.carbs,
      fat: nutrients.fat,
      fiber: nutrients.fiber,
      alcohol: Math.max(0, food.micros?.alcohol ?? 0) * scale,
      recordedMicros: food.micros ?? {},
      scale,
    };
  }

  private async currentFood(): Promise<Food | null> {
    try {
      return (await this.food) ?? null;
    } catch {
      return null;
    }
  }

  async getConsumedMicros(
    fallbackFood?: Food | null,
    fallbackPortion?: FoodPortion | null
  ): Promise<MicrosData> {
    return (await this.getNutrientsAndMicros(fallbackFood, fallbackPortion)).micros;
  }

  async getDisplayName(): Promise<string> {
    const s = await this.getDecryptedSnapshot();
    if (s.loggedFoodName?.trim()) {
      return s.loggedFoodName.trim();
    }

    try {
      const food = await this.food;
      return food?.name ?? i18n.t('meals.unknownFood');
    } catch {
      return i18n.t('meals.unknownFood');
    }
  }

  getDateString(): string {
    return formatLocalCalendarDayIso(new Date(localDayStartFromUtcMs(this.date)));
  }

  getMealTypeLabel(): string {
    return i18n.t(`meals.tags.${this.type}`);
  }
}
