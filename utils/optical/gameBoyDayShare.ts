/**
 * Musclog GB's `SHARE DAY` payload, and its expansion into a `nutritionDay` share envelope.
 *
 * The cartridge has no JSON library and a few KB of RAM, so — exactly as it does for the
 * whole-database export — it writes a compact tuple schema and the app expands it before any
 * validation runs. This is the share equivalent of `gameBoyExportToDatabaseDump`, and the two
 * deliberately share the food tuple and the day→instant anchoring in `./gameBoyExport.ts`: the same
 * cartridge data must land on the same day at the same time whichever way it arrived.
 *
 * What the cartridge can and cannot say shapes the result:
 *
 * - **No time of day and no meal type.** The food log stores `{ day, food index, grams }` and
 *   nothing else, so every entry is filed at local noon under `other`, and the envelope sets
 *   `summary.timesUnknown` so the receive screen can explain that rather than let it look like the
 *   transfer dropped something.
 * - **No `external_id` or barcode, and only 16 characters of a food's name.** So a bundled food is
 *   identified by its INDEX, which `./gameBoyFoodMapping.ts` resolves to the `external_id` (and the
 *   full seed row) the receiver already knows — that is what makes the importer's food dedupe reuse
 *   the receiver's own copy instead of growing a truncated near-duplicate. The cartridge still sends
 *   every referenced food's tuple, which is the fallback for a custom food (there is nothing to
 *   resolve) and for an index a newer cartridge added that this build has never heard of.
 */

import { z } from 'zod';

import gameBoyOpticalProtocol from '@/data/gameBoyOpticalProtocol.json';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import {
  cartridgeDay,
  cartridgeDaySchema,
  cartridgeFoodTupleSchema,
  GameBoyExportError,
  hasCartridgeMarker,
  parseCartridgePayload,
} from '@/utils/optical/gameBoyExport';
import {
  catalogueFoodForCartridgeIndex,
  externalIdForCartridgeFoodIndex,
  isCartridgeCustomFoodIndex,
  type LocalizeFoundationFood,
} from '@/utils/optical/gameBoyFoodMapping';
import {
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  type NutritionDayShareEntry,
  type NutritionDayShareEnvelope,
  type ShareNutrients,
  type ShareRow,
} from '@/utils/share/shareEnvelope';
import { NUTRITION_DAY_SHARE_SPEC } from '@/utils/share/shareKinds';

export const GAME_BOY_DAY_SHARE_VERSION = gameBoyOpticalProtocol.gameBoyDayShareVersion;

const GAME_BOY_DAY_SHARE_MARKER = '_gameBoyShare';

const dayLogSchema = z.tuple([
  z.number().int().min(0).max(65_535),
  z.number().int().min(0).max(65_535),
]);

const compactGameBoyDayShareSchema = z
  .object({
    _gameBoyShare: z.literal(GAME_BOY_DAY_SHARE_VERSION),
    day: cartridgeDaySchema,
    foods: z.array(cartridgeFoodTupleSchema).min(1).max(255),
    kind: z.literal('day'),
    logs: z.array(dayLogSchema).min(1).max(255),
  })
  .strict();

export type CompactGameBoyDayShare = z.infer<typeof compactGameBoyDayShareSchema>;

export function parseGameBoyDayShare(value: unknown): CompactGameBoyDayShare {
  const compact = parseCartridgePayload(value, {
    label: 'share',
    marker: GAME_BOY_DAY_SHARE_MARKER,
    schema: compactGameBoyDayShareSchema,
    version: GAME_BOY_DAY_SHARE_VERSION,
  });

  const foodIndexes = new Set(compact.foods.map(([index]) => index));
  if (foodIndexes.size !== compact.foods.length) {
    throw new GameBoyExportError('malformed', 'Day share repeats a food index');
  }

  for (const [foodIndex] of compact.logs) {
    if (!foodIndexes.has(foodIndex)) {
      throw new GameBoyExportError('malformed', `Day share references missing food ${foodIndex}`);
    }
  }

  return compact;
}

function foodRowId(index: number): string {
  return `gb-day-food-${index}`;
}

interface WireFood {
  row: ShareRow;
  per100g: ShareNutrients;
  name: string;
}

function wireFood(
  tuple: CompactGameBoyDayShare['foods'][number],
  nowMs: number,
  localizeFood: LocalizeFoundationFood
): WireFood {
  const [index, cartridgeName, kcal, proteinDg, fatDg, carbsDg, fiberDg] = tuple;

  const seed = isCartridgeCustomFoodIndex(index)
    ? undefined
    : catalogueFoodForCartridgeIndex(index);
  const catalogue = seed && localizeFood(seed);

  const per100g: ShareNutrients = catalogue
    ? {
        calories: catalogue.calories,
        carbs: catalogue.carbs,
        fat: catalogue.fat,
        fiber: catalogue.fiber,
        protein: catalogue.protein,
      }
    : {
        calories: kcal,
        carbs: carbsDg / 10,
        fat: fatDg / 10,
        fiber: fiberDg / 10,
        protein: proteinDg / 10,
      };
  const name = catalogue?.name || cartridgeName;
  const externalId = catalogue ? externalIdForCartridgeFoodIndex(index) : undefined;
  const micros = catalogue?.micros ?? {};

  const row: ShareRow = {
    ...per100g,
    created_at: nowMs,
    id: foodRowId(index),
    is_ai_generated: false,
    is_favorite: false,
    name,
    nutrition_basis: 'per_100g',
    source: catalogue ? 'foundation' : 'gameboy',
    updated_at: nowMs,
    ...(catalogue?.barcode ? { barcode: catalogue.barcode } : undefined),
    ...(catalogue?.description ? { description: catalogue.description } : undefined),
    ...(Object.keys(micros).length > 0 ? { micros_json: JSON.stringify(micros) } : undefined),
    ...(externalId ? { external_id: externalId } : undefined),
  };

  return { name, per100g, row };
}

export function gameBoyDayShareToEnvelope(
  compact: CompactGameBoyDayShare,
  nowMs = Date.now(),
  localizeFood: LocalizeFoundationFood = (food) => food
): NutritionDayShareEnvelope {
  const day = cartridgeDay(compact.day);
  const foods = new Map(
    compact.foods.map((tuple) => [tuple[0], wireFood(tuple, nowMs, localizeFood)] as const)
  );

  const resolvedLogs = compact.logs.map(([foodIndex, grams], position) => {
    const food = foods.get(foodIndex);
    if (!food) {
      throw new GameBoyExportError('malformed', `Day share references missing food ${foodIndex}`);
    }

    return { food, foodIndex, grams, position, scale: grams / 100 };
  });

  const entries: NutritionDayShareEntry[] = resolvedLogs.map(({ food, grams, scale }) => ({
    amount: grams,
    calories: food.per100g.calories * scale,
    mealType: 'other',
    name: food.name,
    unit: 'g',
  }));

  const totals = resolvedLogs.reduce<ShareNutrients>(
    (sum, { food, scale }) => ({
      calories: sum.calories + food.per100g.calories * scale,
      carbs: sum.carbs + food.per100g.carbs * scale,
      fat: sum.fat + food.per100g.fat * scale,
      fiber: sum.fiber + food.per100g.fiber * scale,
      protein: sum.protein + food.per100g.protein * scale,
    }),
    { calories: 0, carbs: 0, fat: 0, fiber: 0, protein: 0 }
  );

  const logs = resolvedLogs.map(
    ({ food, foodIndex, grams, position }) =>
      ({
        amount: grams,
        created_at: nowMs,
        date: day.eventTimestamp,
        food_id: foodRowId(foodIndex),
        id: `gb-day-log-${position}`,
        logged_calories: food.per100g.calories,
        logged_carbs: food.per100g.carbs,
        logged_fat: food.per100g.fat,
        logged_fiber: food.per100g.fiber,
        logged_food_name: food.name,
        logged_protein: food.per100g.protein,
        snapshot_basis: 'per_100g',
        timezone: day.eventTimezone,
        type: 'other',
        updated_at: nowMs,
      }) satisfies ShareRow
  );

  return {
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    createdAtMs: nowMs,
    kind: 'nutritionDay',
    kindVersion: NUTRITION_DAY_SHARE_SPEC.kindVersion,
    records: {
      foods: [...foods.values()].map((food) => food.row),
      nutrition_logs: logs,
    },
    summary: {
      dayKey: formatLocalCalendarDayIso(new Date(day.eventTimestamp)),
      entries,
      timesUnknown: true,
      totals,
    },
  };
}

export function isGameBoyDayShareJson(value: unknown): boolean {
  return hasCartridgeMarker(value, GAME_BOY_DAY_SHARE_MARKER);
}
