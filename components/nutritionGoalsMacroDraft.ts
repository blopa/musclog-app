import {
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import type { EatingPhase } from '@/database/models';
import { nutritionRules } from '@/utils/rules/nutrition';

export type MacroKey = 'protein' | 'carbs' | 'fats' | 'fiber';

export type Macros = Record<MacroKey, number>;

export type MacroPlan = { totalCalories: number; macros: Macros };

export type MacroDraft = {
  phase: EatingPhase;
  totalCalories: number;
  macros: Macros;
  precise: Macros;
  ratios: Macros;
  pristine: boolean;
};

export type MacroDraftAction =
  | { type: 'setMacro'; key: MacroKey; value: number }
  | { type: 'setCalories'; kcal: number }
  | { type: 'setPhase'; phase: EatingPhase; plan: MacroPlan | null };

const MACRO_KEYS: readonly MacroKey[] = ['protein', 'carbs', 'fats', 'fiber'];

const KCAL_PER_GRAM: Macros = {
  protein: CALORIES_FOR_PROTEIN,
  carbs: CALORIES_FOR_CARBS,
  fats: CALORIES_FOR_FAT,
  fiber: CALORIES_FOR_FIBER,
};

const { proteinPct, carbsPct, fatsPct } = nutritionRules.macroSplits.general;

const STARTING_RATIOS: Macros = {
  protein: proteinPct / 100,
  carbs: carbsPct / 100,
  fats: fatsPct / 100,
  fiber: 0,
};

const PHASE_LIMITS: Record<EatingPhase, Macros> = {
  cut: { protein: 400, carbs: 350, fats: 150, fiber: 80 },
  maintain: { protein: 600, carbs: 800, fats: 600, fiber: 200 },
  bulk: { protein: 800, carbs: 1000, fats: 600, fiber: 200 },
};

export function macroLimitsFor(phase: EatingPhase): Macros {
  return PHASE_LIMITS[phase] ?? PHASE_LIMITS.maintain;
}

function mapMacros(compute: (key: MacroKey) => number): Macros {
  return {
    protein: compute('protein'),
    carbs: compute('carbs'),
    fats: compute('fats'),
    fiber: compute('fiber'),
  };
}

function caloriesOf(macros: Macros): number {
  return MACRO_KEYS.reduce((total, key) => total + macros[key] * KCAL_PER_GRAM[key], 0);
}

function ratiosOf(precise: Macros, fallback: Macros): Macros {
  const total = caloriesOf(precise);

  return total > 0 ? mapMacros((key) => (precise[key] * KCAL_PER_GRAM[key]) / total) : fallback;
}

function clampToPhase(draft: MacroDraft): MacroDraft {
  const limits = macroLimitsFor(draft.phase);

  if (MACRO_KEYS.every((key) => draft.macros[key] <= limits[key])) {
    return draft;
  }

  const macros = mapMacros((key) => Math.min(draft.macros[key], limits[key]));
  const precise = mapMacros((key) =>
    draft.macros[key] > limits[key] ? limits[key] : draft.precise[key]
  );

  return {
    ...draft,
    macros,
    precise,
    ratios: ratiosOf(precise, draft.ratios),
    totalCalories: Math.round(caloriesOf(precise)),
  };
}

export function createMacroDraft(goals: {
  totalCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  eatingPhase: EatingPhase;
}): MacroDraft {
  const macros = mapMacros((key) => goals[key]);

  return clampToPhase({
    phase: goals.eatingPhase,
    totalCalories: goals.totalCalories,
    macros,
    precise: macros,
    ratios: ratiosOf(macros, STARTING_RATIOS),
    pristine: true,
  });
}

export function macroDraftReducer(draft: MacroDraft, action: MacroDraftAction): MacroDraft {
  switch (action.type) {
    case 'setMacro': {
      const precise = { ...draft.precise, [action.key]: action.value };

      return {
        ...draft,
        macros: { ...draft.macros, [action.key]: action.value },
        precise,
        ratios: ratiosOf(precise, draft.ratios),
        totalCalories: Math.round(caloriesOf(precise)),
        pristine: false,
      };
    }

    case 'setCalories': {
      const kcal = Math.max(0, action.kcal);

      if (kcal === draft.totalCalories) {
        return draft;
      }

      const precise = mapMacros((key) => (kcal * draft.ratios[key]) / KCAL_PER_GRAM[key]);

      return {
        ...draft,
        totalCalories: Math.round(kcal),
        precise,
        macros: mapMacros((key) => Math.round(precise[key])),
        pristine: false,
      };
    }

    case 'setPhase': {
      if (action.phase === draft.phase) {
        return draft;
      }

      if (draft.pristine && action.plan) {
        const limits = macroLimitsFor(action.phase);
        const { macros: planned, totalCalories } = action.plan;
        const macros = mapMacros((key) => Math.min(planned[key], limits[key]));

        return {
          ...draft,
          phase: action.phase,
          totalCalories,
          macros,
          precise: macros,
          ratios: ratiosOf(macros, draft.ratios),
        };
      }

      return clampToPhase({ ...draft, phase: action.phase });
    }
  }
}
