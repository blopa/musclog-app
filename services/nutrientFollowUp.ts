import {
  EstimatedNutrientsService,
  type PendingFood,
} from '@/database/services/EstimatedNutrientsService';
import { AiService } from '@/services/AiService';
import { canEstimateNutrients, estimateNutrients } from '@/utils/coachNutrients';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { providerPolicyFor } from '@/utils/providerPolicy';

export type LoggedFood = { foodId: string; logId?: string };

const COALESCE_MS = 1500;

let waiting: LoggedFood[] = [];
let isRunning = false;

async function estimateAndSave(items: readonly LoggedFood[]): Promise<void> {
  const config = await AiService.getAiConfig();
  if (!config) {
    return;
  }

  const foodIds = items.map(({ foodId }) => foodId);
  const logIds = items.flatMap(({ logId }) => logId ?? []);
  if (providerPolicyFor(config).usesFoodTable) {
    await EstimatedNutrientsService.fillGapsFromFoodTable(foodIds, logIds);

    return;
  }

  const foods: PendingFood[] = await EstimatedNutrientsService.findFoodsToEstimate(foodIds);
  if (foods.length === 0 || !canEstimateNutrients(config)) {
    return;
  }

  const micros = await estimateNutrients(config, foods);
  await EstimatedNutrientsService.save(
    foods.flatMap(({ foodId, name }, index) => {
      const microsPer100g = micros[index];

      return microsPer100g ? [{ foodId, name, microsPer100g }] : [];
    }),
    logIds
  );
}

async function drain(): Promise<void> {
  isRunning = true;
  while (waiting.length > 0) {
    await new Promise((resolve) => setTimeout(resolve, COALESCE_MS));
    const items = waiting;
    waiting = [];
    try {
      await estimateAndSave(items);
    } catch (error) {
      handleError(error, 'nutrientFollowUp', { showSnackbar: false });
    }
  }

  isRunning = false;
}

export function estimateNutrientsLater(items: readonly LoggedFood[]): void {
  if (items.length === 0) {
    return;
  }

  waiting.push(...items);
  if (!isRunning) {
    inBackground(drain(), 'nutrientFollowUp.drain');
  }
}
