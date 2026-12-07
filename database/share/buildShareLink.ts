import type NutritionLog from '@/database/models/NutritionLog';
import { OPEN_LINK_SUGGESTED_MAX_CHARS } from '@/utils/openLink';
import type { FoodShareEnvelope, MealShareEnvelope } from '@/utils/share/shareEnvelope';
import { buildShareLinkUrl } from '@/utils/share/shareLink';

import { buildFoodShareEnvelope } from './buildFoodShare';
import { buildLoggedMealShareEnvelope } from './buildLoggedMealShare';
import { buildMealShareEnvelope } from './buildMealShare';

export type ShareLinkTarget =
  | { kind: 'food'; foodId: string }
  | { kind: 'meal'; mealId: string }
  | { kind: 'loggedMeal'; logs: NutritionLog[]; name: string };

export interface ShareLink {
  envelope: FoodShareEnvelope | MealShareEnvelope;
  url: string;
}

async function buildLinkEnvelope(
  target: ShareLinkTarget
): Promise<FoodShareEnvelope | MealShareEnvelope> {
  switch (target.kind) {
    case 'food':
      return (await buildFoodShareEnvelope(target.foodId, { includeImage: false })).envelope;
    case 'meal':
      return (await buildMealShareEnvelope(target.mealId, { includeImage: false })).envelope;
    case 'loggedMeal':
      return (await buildLoggedMealShareEnvelope(target.logs, { name: target.name })).envelope;
  }
}

export async function buildShareLink(target: ShareLinkTarget): Promise<ShareLink | null> {
  const envelope = await buildLinkEnvelope(target);
  const url = await buildShareLinkUrl(envelope);
  return url.length > OPEN_LINK_SUGGESTED_MAX_CHARS ? null : { envelope, url };
}
