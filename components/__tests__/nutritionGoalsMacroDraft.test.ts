import {
  createMacroDraft,
  type MacroDraft,
  macroDraftReducer,
  macroLimitsFor,
} from '@/components/nutritionGoalsMacroDraft';

const goals = {
  totalCalories: 2500,
  protein: 150,
  carbs: 300,
  fats: 80,
  fiber: 30,
  eatingPhase: 'maintain' as const,
};

const kcalOf = ({ protein, carbs, fats, fiber }: MacroDraft['macros']) =>
  protein * 4 + carbs * 4 + fats * 9 + fiber * 2;

describe('createMacroDraft', () => {
  it('keeps the stored total when the macros fit the phase', () => {
    const draft = createMacroDraft(goals);

    expect(draft.totalCalories).toBe(2500);
    expect(draft.macros).toEqual({ protein: 150, carbs: 300, fats: 80, fiber: 30 });
    expect(draft.pristine).toBe(true);
  });

  it('clamps macros above the phase limits and totals the clamped macros', () => {
    const draft = createMacroDraft({ ...goals, eatingPhase: 'cut', carbs: 500, fats: 200 });

    expect(draft.macros).toEqual({ protein: 150, carbs: 350, fats: 150, fiber: 30 });
    expect(draft.totalCalories).toBe(kcalOf(draft.macros));
  });
});

describe('macroDraftReducer', () => {
  it('totals the macros after one is edited and marks the draft as touched', () => {
    const next = macroDraftReducer(createMacroDraft(goals), {
      type: 'setMacro',
      key: 'protein',
      value: 151,
    });

    expect(next.macros.protein).toBe(151);
    expect(next.totalCalories).toBe(kcalOf(next.macros));
    expect(next.pristine).toBe(false);
  });

  it('scales every macro by its share of the calories when the total changes', () => {
    const start = createMacroDraft(goals);
    const next = macroDraftReducer(start, { type: 'setCalories', kcal: 2512 });

    expect(next.totalCalories).toBe(2512);
    expect(next.precise.protein / start.precise.protein).toBeCloseTo(
      2512 / kcalOf(start.precise),
      10
    );
    expect(next.macros.protein).toBe(Math.round(next.precise.protein));
    expect(next.pristine).toBe(false);
  });

  it('ignores a total that is already the current one, or below zero once clamped', () => {
    const start = createMacroDraft(goals);

    expect(macroDraftReducer(start, { type: 'setCalories', kcal: 2500 })).toBe(start);
    expect(macroDraftReducer(start, { type: 'setCalories', kcal: -40 }).totalCalories).toBe(0);
  });

  it('keeps the precise macros across repeated total changes', () => {
    const start = createMacroDraft(goals);
    let draft = macroDraftReducer(start, { type: 'setCalories', kcal: 2512 });
    draft = macroDraftReducer(draft, { type: 'setCalories', kcal: kcalOf(start.precise) });

    expect(draft.precise.protein).toBeCloseTo(150, 10);
    expect(draft.precise.carbs).toBeCloseTo(300, 10);
  });

  it('applies a new plan on a phase change while the macros are untouched', () => {
    const next = macroDraftReducer(createMacroDraft(goals), {
      type: 'setPhase',
      phase: 'cut',
      plan: { totalCalories: 2000, macros: { protein: 170, carbs: 400, fats: 60, fiber: 28 } },
    });

    expect(next.phase).toBe('cut');
    expect(next.totalCalories).toBe(2000);
    expect(next.macros).toEqual({
      protein: 170,
      carbs: macroLimitsFor('cut').carbs,
      fats: 60,
      fiber: 28,
    });
    expect(next.pristine).toBe(true);
  });

  it('keeps edited macros on a phase change and only clamps them to the new limits', () => {
    const touched = macroDraftReducer(createMacroDraft(goals), {
      type: 'setMacro',
      key: 'carbs',
      value: 500,
    });
    const next = macroDraftReducer(touched, {
      type: 'setPhase',
      phase: 'cut',
      plan: { totalCalories: 1800, macros: { protein: 1, carbs: 1, fats: 1, fiber: 1 } },
    });

    expect(next.macros).toEqual({ protein: 150, carbs: 350, fats: 80, fiber: 30 });
    expect(next.totalCalories).toBe(kcalOf(next.macros));
  });

  it('only records the phase when there is no plan and nothing exceeds the limits', () => {
    const start = createMacroDraft(goals);
    const next = macroDraftReducer(start, { type: 'setPhase', phase: 'bulk', plan: null });

    expect(next.phase).toBe('bulk');
    expect(next.macros).toBe(start.macros);
    expect(next.totalCalories).toBe(2500);
  });

  it('returns the same draft when the phase does not change', () => {
    const start = createMacroDraft(goals);

    expect(macroDraftReducer(start, { type: 'setPhase', phase: 'maintain', plan: null })).toBe(
      start
    );
  });
});
