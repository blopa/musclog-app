import type { MicrosData } from '@/database/models/Food';
import type { FoodEditUpdates } from '@/utils/foodEditForm';
import type {
  FoodShareEnvelope,
  FoodSharePortion,
  ShareNutrients,
} from '@/utils/share/shareEnvelope';
import { editedFoodRow, localFoodStub, readMicros } from '@/utils/share/shareReviewFoods';

export interface FoodShareReview {
  name: string;
  brand?: string;
  description?: string;
  basis: 'per_100g' | 'per_serving';
  nutrients: ShareNutrients;
  micros?: MicrosData;
  portions: FoodSharePortion[];
  hasImage: boolean;
}

export interface OwnShareFood {
  id: string;
  name: string;
  brand?: string;
  basis: 'per_100g' | 'per_serving';
  nutrients: ShareNutrients;
}

export type FoodShareChange =
  { type: 'update'; updates: FoodEditUpdates } | { type: 'useOwn'; food: OwnShareFood };

export interface FoodShareEdit {
  envelope: FoodShareEnvelope;
  localFoodIds: string[];
}

export function reviewFoodFromShare(envelope: FoodShareEnvelope): FoodShareReview {
  const { records, rootId, summary } = envelope;
  const food = records.foods?.find((row) => row.id === rootId);

  return {
    name: summary.name,
    brand: summary.brand,
    description: summary.description,
    basis: summary.nutritionBasis,
    nutrients: summary.nutrients,
    micros: readMicros(food?.micros_json),
    portions: summary.portions,
    hasImage: summary.hasImage,
  };
}

function updateFood(envelope: FoodShareEnvelope, updates: FoodEditUpdates): FoodShareEdit {
  const unchanged = { envelope, localFoodIds: [] };
  const foods = envelope.records.foods ?? [];
  const root = foods.find((row) => row.id === envelope.rootId);
  if (!root || Object.keys(updates).length === 0) {
    return unchanged;
  }

  const { summary } = envelope;
  const name = updates.name ?? summary.name;
  const nutrients: ShareNutrients = {
    calories: updates.calories ?? summary.nutrients.calories,
    protein: updates.protein ?? summary.nutrients.protein,
    carbs: updates.carbs ?? summary.nutrients.carbs,
    fat: updates.fat ?? summary.nutrients.fat,
    fiber: updates.fiber ?? summary.nutrients.fiber,
  };
  const row = editedFoodRow(root, { name, nutrients, micros: updates.micros });

  return {
    envelope: {
      ...envelope,
      records: {
        ...envelope.records,
        foods: foods.map((candidate) => (candidate.id === envelope.rootId ? row : candidate)),
      },
      summary: { ...summary, name, nutrients },
    },
    localFoodIds: [],
  };
}

function replaceWithOwnFood(envelope: FoodShareEnvelope, food: OwnShareFood): FoodShareEdit {
  const { assets: _, ...rest } = envelope;

  return {
    envelope: {
      ...rest,
      rootId: food.id,
      records: {
        foods: [localFoodStub(food.id, food.name, food.nutrients, food.basis)],
        food_food_portions: [],
        food_portions: [],
      },
      summary: {
        name: food.name,
        brand: food.brand,
        nutritionBasis: food.basis,
        nutrients: food.nutrients,
        hasImage: false,
        portions: [],
      },
    },
    localFoodIds: [food.id],
  };
}

export function editFoodShare(envelope: FoodShareEnvelope, change: FoodShareChange): FoodShareEdit {
  return change.type === 'update'
    ? updateFood(envelope, change.updates)
    : replaceWithOwnFood(envelope, change.food);
}
