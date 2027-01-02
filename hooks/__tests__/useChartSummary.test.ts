import { useChartSummary } from '@/hooks/useChartSummary';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values: Record<string, string>) =>
      key === 'common.labelColonValue'
        ? `${values.label}: ${values.value}`
        : `low ${values.lowest} high ${values.highest} latest ${values.latest}`,
  }),
}));

const format = (value: number) => `${value} kg`;

describe('useChartSummary', () => {
  const { describeItems, describeSeries } = useChartSummary();

  it('states the lowest, highest and latest value of each series', () => {
    expect(
      describeSeries([
        { values: [3, 9, 5], format },
        { label: 'Fat', values: [2, Number.NaN, 1], format },
      ])
    ).toBe('low 3 kg high 9 kg latest 5 kg. Fat: low 1 kg high 2 kg latest 1 kg');
  });

  it('says nothing for a chart with no values', () => {
    expect(describeSeries([{ values: [], format }])).toBeUndefined();
  });

  it('lists named items', () => {
    expect(
      describeItems([
        { label: 'Chest', value: '4' },
        { label: 'Back', value: '2' },
      ])
    ).toBe('Chest: 4. Back: 2');
  });
});
