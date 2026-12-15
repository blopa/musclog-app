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

function copyFor(variant: DataLogModalVariant, units: 'metric' | 'imperial' = 'metric') {
  return getDataLogModalTranslations(variant, t, {
    units,
    formatEnergyWithUnit: (kcal) => `${kcal} kcal`,
    formatMass: (grams) => `${grams} g`,
  });
}

describe('getDataLogModalTranslations', () => {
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

  it('reads the exercise subtitle from its muscle group and equipment', () => {
    const subtitle = copyFor('exercise').formatItemSubtitle?.({
      id: '1',
      name: 'Row',
      muscleGroup: 'Back',
      equipmentType: 'Cable',
    });

    expect(subtitle).toContain('exercises.manageExerciseData.detailFormat');
    expect(subtitle).toContain('exercises.muscleGroups.back');
    expect(subtitle).toContain('exercises.equipmentTypes.cable');
  });

  it('shows a metric value with its unit', () => {
    expect(
      copyFor('userMetric').formatItemSubtitle?.({
        id: '1',
        name: 'Weight',
        metricValue: 80.04,
        metricUnit: 'kg',
      })
    ).toBe('80 kg');
  });

  it('puts a goal target weight in the units the person chose', () => {
    const goal = { id: '1', name: 'Goal', goalCalories: 2000, goalTargetWeight: 100 };

    expect(copyFor('nutritionGoal', 'metric').formatItemSubtitle?.(goal)).toContain(
      '"targetWeight":100'
    );
    expect(copyFor('nutritionGoal', 'imperial').formatItemSubtitle?.(goal)).toContain(
      '"targetWeight":220.5'
    );
  });
});
