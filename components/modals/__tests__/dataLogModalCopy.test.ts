import type { DataLogModalVariant } from '@/components/modals/DataLogModal';
import { getDataLogModalTranslations } from '@/components/modals/dataLogModalCopy';

const VARIANTS: DataLogModalVariant[] = [
  'meal',
  'nutrition_log',
  'food',
  'foodPortion',
  'exercise',
  'workoutLog',
  'workoutTemplate',
  'userMetric',
  'nutritionGoal',
  'nutritionCheckin',
  'chatMessage',
];

const t = ((key: string, options?: unknown) =>
  typeof options === 'object' && options !== null
    ? `${key}|${JSON.stringify(options)}`
    : key) as never;

function copyFor<Variant extends DataLogModalVariant>(
  variant: Variant,
  units: 'metric' | 'imperial' = 'metric',
  hideAmounts = false
) {
  return getDataLogModalTranslations(variant, t, {
    units,
    formatEnergyWithUnit: (kcal) => `${kcal} kcal`,
    formatMass: (grams) => `${grams} g`,
    hideAmounts,
  });
}

describe('getDataLogModalTranslations', () => {
  it.each(['meal', 'nutrition_log', 'food'] as const)(
    'says no calories or macros for %s in intuitive mode',
    (variant) => {
      const item = { calories: 340, protein: 5, carbs: 40, fat: 12 } as never;

      expect(copyFor(variant).formatItemSubtitle(item)).toContain('340 kcal');
      expect(copyFor(variant, 'metric', true).formatItemSubtitle(item)).toBe('');
    }
  );

  it.each(VARIANTS)(
    'names the list, its menu and its edit and delete actions for %s',
    (variant) => {
      const copy = copyFor(variant);

      expect(copy.title).not.toBe('');
      expect(copy.searchPlaceholder).not.toBe('');
      expect(copy.noItemsText).not.toBe('');
      expect(copy.menuTitle).not.toBe('');
      expect(copy.editTitle).not.toBe('');
      expect(copy.deleteTitle).not.toBe('');
    }
  );

  it('offers favorites only for meals and foods', () => {
    expect(VARIANTS.filter((variant) => copyFor(variant).favorite)).toEqual(['meal', 'food']);
  });

  it('offers duplicating only for what can be duplicated', () => {
    expect(VARIANTS.filter((variant) => copyFor(variant).duplicate).sort()).toEqual([
      'exercise',
      'food',
      'foodPortion',
      'meal',
      'nutrition_log',
      'workoutTemplate',
    ]);
  });

  it('writes calories and macros under a food, a meal and a logged entry', () => {
    const item = {
      id: '1',
      name: 'Oats',
      icon: 'restaurant' as const,
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      calories: 380,
      protein: 13.04,
      carbs: 66,
      fat: 6.9,
      mealId: 'meal-1',
      logId: 'log-1',
      isFavorite: false,
      isAiGenerated: false,
    };

    for (const variant of ['meal', 'food', 'nutrition_log'] as const) {
      const subtitle = copyFor(variant).formatItemSubtitle(item);

      expect(subtitle).toContain('caloriesMacrosFormat');
      expect(subtitle).toContain('"calories":"380 kcal"');
      expect(subtitle).toContain('"protein":13');
    }
  });

  it('reads the exercise subtitle from its muscle group and equipment', () => {
    const subtitle = copyFor('exercise').formatItemSubtitle({
      id: '1',
      name: 'Row',
      icon: 'fitness_center',
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      muscleGroup: 'Back',
      equipmentType: 'Cable',
    });

    expect(subtitle).toContain('exercises.manageExerciseData.detailFormat');
    expect(subtitle).toContain('exercises.muscleGroups.back');
    expect(subtitle).toContain('exercises.equipmentTypes.cable');
  });

  it('shows the chat message preview as its subtitle', () => {
    const subtitle = copyFor('chatMessage').formatItemSubtitle({
      id: 'chat-1',
      name: 'Coach',
      icon: 'chat',
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      messageText: 'Preview',
    });

    expect(subtitle).toBe('Preview');
  });

  it('shows a metric value with its unit', () => {
    expect(
      copyFor('userMetric').formatItemSubtitle({
        id: '1',
        name: 'Weight',
        icon: 'monitor_weight',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        metricValue: 80.04,
        metricUnit: 'kg',
      })
    ).toBe('80 kg');
  });

  it('puts a goal target weight in the units the person chose', () => {
    const goal = {
      id: '1',
      name: 'Goal',
      icon: 'restaurant' as const,
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      goalCalories: 2000,
      goalEatingPhase: 'cut',
      goalTargetWeight: 100,
    };

    expect(copyFor('nutritionGoal', 'metric').formatItemSubtitle(goal)).toContain(
      '"targetWeight":100'
    );
    expect(copyFor('nutritionGoal', 'imperial').formatItemSubtitle(goal)).toContain(
      '"targetWeight":220.5'
    );
  });
});
