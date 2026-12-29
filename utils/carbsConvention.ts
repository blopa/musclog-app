/**
 * Single source of truth for carbohydrate convention math.
 *
 * Carbohydrate labelling differs by region/source, and the app must normalize every food source to
 * ONE canonical convention before storing it. The canonical convention here — matching AGENTS.md
 * ("Carbs vs fiber convention") and {@link inferCaloriesFromMacrosPer100g} — is **total carbohydrate
 * including fiber** (the US/FDA "Total Carbohydrate"). Digestible/net carbs are then `total − fiber`.
 *
 * Per-source conventions (verified against the source standards, June 2026):
 *
 * - **US / Canada (FDA)** — "Total Carbohydrate" is computed *by subtraction* and **includes fiber**;
 *   the app normalizes this label shape to total carbs before applying its own energy convention.
 *   21 CFR 101.9(c)(6):
 *   https://www.ecfr.gov/current/title-21/section-101.9
 * - **USDA FoodData Central** — `Carbohydrate, by difference` (nutrient 1005/205) =
 *   `100 − (water + protein + fat + ash + alcohol)`, so it **includes fiber** → already `total`.
 *   https://fdc.nal.usda.gov/
 * - **EU (Reg. 1169/2011, Annex I)** — the declared "carbohydrate" means *available* carbohydrate and
 *   **excludes fiber** (fiber is a separate declared nutrient, counted at 2 kcal/g) → `net`;
 *   total = carbs + fiber. https://eur-lex.europa.eu/eli/reg/2011/1169/oj
 *   Plain-language US-vs-EU comparison:
 *   https://blog.trustwell.com/how-carbs-are-calculated-in-different-countries
 * - **Canadian Nutrient File (Health Canada)** — nutrient 205 is named "Carbohydrate, total (by
 *   difference)" (INFOODS tag CHOCDF) and fiber is the separate nutrient 291, so it **includes
 *   fiber** → already `total`. https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109
 * - **Open Food Facts** — stores a single `carbohydrates` field copied from the package without
 *   recording the convention, so it is *mixed*: EU products are net, US/Canada products already total.
 *   https://github.com/openfoodfacts/openfoodfacts-server/issues/5675
 *   Resolved as {@link 'off-mixed'} in three steps: (1) prefer OFF's explicit `carbohydrates-total`
 *   nutriment when present; (2) else reconcile the stated label energy against both interpretations
 *   (they differ by exactly `4 × fiber` kcal/100g) and keep `carbs` as-is only when the energy
 *   clearly fits the total interpretation; (3) else assume the EU/net convention (OFF is EU-dominant)
 *   and add fiber. Step 2 is heuristic (label rounding, Atwater-factor variance, polyols), so it is
 *   deliberately conservative — it never deviates from the net default without strong evidence.
 * - **Musclog REST API** — scraped from EU (Dutch) supermarkets (Albert Heijn, Lidl, Jumbo, Aldi,
 *   Dirk, Plus, Vomar); the scrapers map the Dutch label "Koolhydraten" (available carbohydrate,
 *   fiber-excluded) → `carbs` and "Voedingsvezel"/"Vezels" → `fiber`. So Musclog follows the EU/`net`
 *   convention. Source repo: ah_scraper (`ah.js`, `jumbo.js`, `lidl.js`, … map `Koolhydraten`→carbs).
 */

import {
  CALORIES_FOR_ALCOHOL,
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import { amountPer100g } from '@/utils/nutrientUnits';

export type CarbsConvention = 'total' | 'net' | 'off-mixed';

export type FoodSourceForCarbs = 'usda' | 'openfood' | 'musclog' | 'ai' | 'aiLabel' | 'cnf';

export const FOOD_SOURCE_CARBS_CONVENTION: Record<FoodSourceForCarbs, CarbsConvention> = {
  // USDA "Carbohydrate, by difference" already includes fiber. No transform today, but routed through
  // the helper so it has an explicit, future-proof entry point if normalization is ever needed.
  usda: 'total',
  // Canadian Nutrient File nutrient 205 is "Carbohydrate, total (by difference)": it includes fiber.
  cnf: 'total',
  // Open Food Facts is mixed (EU net vs US total); resolved per product.
  openfood: 'off-mixed',
  // Musclog scrapes EU (Dutch) supermarket labels → available carbohydrate (fiber-excluded).
  musclog: 'net',
  ai: 'net',
  aiLabel: 'off-mixed',
};

export function manualEntryCarbsConvention(includesFiber: boolean): CarbsConvention {
  return includesFiber ? 'total' : 'net';
}

export interface RawCarbsInput {
  carbs: number;
  fiber: number;
  offCarbsTotal?: number;
  energyReconciliation?: {
    statedKcalPer100g: number;
    protein: number;
    fat: number;
    alcohol?: number;
  };
}

const OFF_ENERGY_RECONCILIATION_TOLERANCE_KCAL = 3;

const nonNegative = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;

const isFinitePositiveOrZero = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function offEnergyConventionHint(input: RawCarbsInput): 'total' | 'net' | null {
  const reconcile = input.energyReconciliation;
  if (!reconcile) {
    return null;
  }

  const statedKcal = nonNegative(reconcile.statedKcalPer100g);
  const fiber = nonNegative(input.fiber);
  if (statedKcal <= 0 || fiber <= 0) {
    return null;
  }

  const carbs = nonNegative(input.carbs);
  const base =
    CALORIES_FOR_PROTEIN * nonNegative(reconcile.protein) +
    CALORIES_FOR_FAT * nonNegative(reconcile.fat) +
    CALORIES_FOR_ALCOHOL * nonNegative(reconcile.alcohol) +
    CALORIES_FOR_FIBER * fiber;

  const energyIfTotal = base + CALORIES_FOR_CARBS * digestibleCarbs(carbs, fiber);
  const energyIfNet = base + CALORIES_FOR_CARBS * carbs;

  const errTotal = Math.abs(statedKcal - energyIfTotal);
  const errNet = Math.abs(statedKcal - energyIfNet);

  if (errTotal + OFF_ENERGY_RECONCILIATION_TOLERANCE_KCAL < errNet) {
    return 'total';
  }

  if (errNet + OFF_ENERGY_RECONCILIATION_TOLERANCE_KCAL < errTotal) {
    return 'net';
  }

  return null;
}

export function totalCarbsFromSource(convention: CarbsConvention, input: RawCarbsInput): number {
  const carbs = nonNegative(input.carbs);
  const fiber = nonNegative(input.fiber);

  switch (convention) {
    case 'total':
      return carbs;
    case 'net':
      return carbs + fiber;
    case 'off-mixed': {
      if (isFinitePositiveOrZero(input.offCarbsTotal) && input.offCarbsTotal >= carbs) {
        return nonNegative(input.offCarbsTotal);
      }

      if (offEnergyConventionHint(input) === 'total') {
        return carbs;
      }

      return carbs + fiber;
    }
  }
}

export function totalCarbsForFoodSource(source: FoodSourceForCarbs, input: RawCarbsInput): number {
  return totalCarbsFromSource(FOOD_SOURCE_CARBS_CONVENTION[source], input);
}

export function storedMealCarbs(ingredient: {
  carbs: number;
  fiber?: number;
  foodId?: string;
  mealId?: string;
}): number {
  return ingredient.foodId || ingredient.mealId
    ? ingredient.carbs
    : totalCarbsForFoodSource('ai', { carbs: ingredient.carbs, fiber: ingredient.fiber ?? 0 });
}

export function digestibleCarbs(totalCarbs: unknown, fiber: unknown): number {
  return Math.max(0, nonNegative(totalCarbs) - nonNegative(fiber));
}

export interface AiIngredientMacros {
  grams: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  calories?: number;
  kcal?: number;
}

export interface AiIngredientMacrosPer100g {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export function aiIngredientMacrosPer100g(
  ingredient: AiIngredientMacros
): AiIngredientMacrosPer100g {
  const per100g = (value: number): number => amountPer100g(value, ingredient.grams);
  const fiber = per100g(ingredient.fiber ?? 0);

  return {
    calories: per100g(ingredient.calories ?? ingredient.kcal ?? 0),
    protein: per100g(ingredient.protein),
    carbs: totalCarbsForFoodSource('ai', { carbs: per100g(ingredient.carbs), fiber }),
    fat: per100g(ingredient.fat),
    fiber,
  };
}

export function goalCaloriesFromMacros(macros: {
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
}): number {
  return macros.protein * 4 + macros.carbs * 4 + macros.fats * 9 + macros.fiber * 2;
}
