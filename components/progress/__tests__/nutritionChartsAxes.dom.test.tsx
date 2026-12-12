/**
 * @jest-environment jsdom
 */
import { fireEvent, render } from '@testing-library/react';

import { BarLineChart, BarLineChartProps } from '@/components/charts/BarLineChart';
import {
  StackedBarLineChart,
  StackedBarLineChartProps,
} from '@/components/charts/StackedBarLineChart';
import { NutritionCharts } from '@/components/progress/NutritionCharts';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/utils/calendarDate', () => ({ formatUtcNormalizedDayIntl: String }));
jest.mock('@/utils/chartUtils', () => ({
  ...jest.requireActual('@/utils/chartUtils'),
  getXAxisLabels: () => [],
}));
jest.mock('@/lang/lang', () => ({ language: 'en-US' }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ toDisplay: (kcal: number) => kcal, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (value: number, digits: number) => value.toFixed(digits),
    formatInteger: String,
  }),
}));
jest.mock('@/components/charts/BarChart', () => ({ BarChart: () => null }));
jest.mock('@/components/charts/StackedBarChart', () => ({ StackedBarChart: () => null }));
jest.mock('@/components/charts/BarLineChart', () => ({ BarLineChart: jest.fn(() => null) }));
jest.mock('@/components/charts/StackedBarLineChart', () => ({
  StackedBarLineChart: jest.fn(() => null),
}));
jest.mock('@/components/progress/ProgressChartSection', () => ({
  ProgressChartSection: ({ children }: any) => children,
}));
const DAY_MS = 24 * 60 * 60 * 1000;

const nutritionHistory = [1100, 1300, 1250].map((calories, i) => ({
  date: i * DAY_MS,
  calories,
  protein: 120,
  carbs: 90,
  fat: 30,
  fiber: 10,
}));

const weightHistory = [174.6, 174.4, 174.2].map((value, i) => ({ date: i * DAY_MS, value }));

const parseLabel = (label: string) =>
  label.endsWith('k') ? Number(label.slice(0, -1)) * 1000 : Number(label);

function evenlySpaced(domain: [number, number] | undefined, count = 0) {
  const [min, max] = domain ?? [NaN, NaN];
  return Array.from({ length: count }, (_, i) => min + ((max - min) / (count - 1)) * i);
}

function openView(view: string) {
  const screen = render(
    <NutritionCharts
      nutritionHistory={nutritionHistory}
      weightHistory={weightHistory}
      units="imperial"
    />
  );
  fireEvent.click(screen.getByText(`progress.nutritionView.${view}`));
}

const lastProps = <T,>(chart: unknown): T => jest.mocked(chart as jest.Mock).mock.calls.at(-1)![0];

describe('NutritionCharts combined views', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it('labels both axes of the weight and calories chart with its plotted range', () => {
    openView('combined');

    const props = lastProps<BarLineChartProps>(BarLineChart);
    expect(props.leftAxisLabels?.map(parseLabel)).toEqual(
      evenlySpaced(props.stepsDomain, props.leftAxisLabels?.length)
    );
    expect(props.rightAxisLabels?.map(parseLabel)).toEqual(
      evenlySpaced(props.heartRateDomain, props.rightAxisLabels?.length)
    );
  });

  it('labels both axes of the macros and weight chart with its plotted range', () => {
    openView('macrosCombined');

    const props = lastProps<StackedBarLineChartProps>(StackedBarLineChart);
    expect(props.leftAxisLabels?.map(parseLabel)).toEqual(
      evenlySpaced(props.stackedDomain, props.leftAxisLabels?.length)
    );
    expect(props.rightAxisLabels?.map(parseLabel)).toEqual(
      evenlySpaced(props.lineDomain, props.rightAxisLabels?.length)
    );
  });
});
