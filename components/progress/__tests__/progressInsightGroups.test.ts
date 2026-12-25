import type { TFunction } from 'i18next';

import { buildProgressInsightGroups } from '@/components/progress/progressInsightGroups';
import type { ProgressInsights } from '@/database/services/ProgressService';

const t = ((key: string) => key) as unknown as TFunction;

const formatters = {
  t,
  formatDecimal: (value: number, decimals: number) => value.toFixed(decimals),
  formatEnergy: (kcal: number) => `${Math.round(kcal)}`,
  unitLabel: 'kcal',
  hideIntake: false,
};

function insightsWith(overrides: Partial<ProgressInsights>): ProgressInsights {
  return {
    averageIntake: null,
    statisticalTdee: null,
    empiricalTdee: null,
    weightChangeWeekly: null,
    fatMassChange: null,
    leanBodyMassChange: null,
    targetWeights: { bf5: 0, bf10: 0, bf15: 0, bf20: 0 },
    ...overrides,
  } as unknown as ProgressInsights;
}

describe('buildProgressInsightGroups expenditure', () => {
  it('has no expenditure group when neither TDEE is known', () => {
    const groups = buildProgressInsightGroups(insightsWith({}), formatters);

    expect(groups.find((group) => group.key === 'expenditure')).toBeUndefined();
  });

  it('has one expenditure figure when only the statistical TDEE is known', () => {
    const groups = buildProgressInsightGroups(insightsWith({ statisticalTdee: 2400 }), formatters);
    const group = groups.find((item) => item.key === 'expenditure');

    expect(group?.figures).toHaveLength(1);
    expect(group?.figures[0]).toEqual(
      expect.objectContaining({ label: 'progress.statisticalTdee', value: '2400' })
    );
  });

  it('puts the empirical figure first when both TDEEs are known', () => {
    const groups = buildProgressInsightGroups(
      insightsWith({ statisticalTdee: 2400, empiricalTdee: 2600 }),
      formatters
    );
    const group = groups.find((item) => item.key === 'expenditure');

    expect(group?.figures.map((figure) => figure.label)).toEqual([
      'progress.empiricalTdee',
      'progress.statisticalTdee',
    ]);
    expect(group?.figures[0].value).toBe('2600');
  });
});

describe('buildProgressInsightGroups intake', () => {
  const insights = insightsWith({
    statisticalTdee: 2400,
    averageIntake: { calories: 1258, protein: 128, carbs: 100, fat: 35, fiber: 9, dayCount: 3 },
  });
  const keys = (hideIntake: boolean) =>
    buildProgressInsightGroups(insights, { ...formatters, hideIntake }).map((group) => group.key);

  it('leaves the average intake out, and nothing else, in intuitive mode', () => {
    expect(keys(false)).toEqual(['intake', 'expenditure']);
    expect(keys(true)).toEqual(['expenditure']);
  });
});
