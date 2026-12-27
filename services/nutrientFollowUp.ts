import {
  EstimatedNutrientsService,
  type PendingFood,
} from '@/database/services/EstimatedNutrientsService';
import { AiService } from '@/services/AiService';
import { canEstimateNutrients, estimateNutrients } from '@/utils/coachNutrients';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

export type LoggedFood = { foodId: string; logId?: string };

const COALESCE_MS = 1500;

let waiting: LoggedFood[] = [];
let isRunning = false;

async function estimateAndSave(items: readonly LoggedFood[]): Promise<void> {
  const foods: PendingFood[] = await EstimatedNutrientsService.findFoodsToEstimate(
    items.map(({ foodId }) => foodId)
  );
  if (foods.length === 0) {
    return;
  }

  const config = await AiService.getAiConfig();
  if (!config || !canEstimateNutrients(config)) {
    return;
  }

  const micros = await estimateNutrients(config, foods);
  await EstimatedNutrientsService.save(
    foods.flatMap(({ foodId, name }, index) => {
      const microsPer100g = micros[index];

      return microsPer100g ? [{ foodId, name, microsPer100g }] : [];
    }),
    items.flatMap(({ logId }) => logId ?? [])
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
