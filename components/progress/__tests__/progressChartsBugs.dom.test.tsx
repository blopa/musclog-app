/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import React from 'react';

import { BarLineChart } from '@/components/charts/BarLineChart';
import { LineChart } from '@/components/charts/LineChart';
import { MultipleLinesChart } from '@/components/charts/MultipleLinesChart';
import { BodyCompProteinChart } from '@/components/progress/BodyCompProteinChart';
import { MacroMuscleChart } from '@/components/progress/MacroMuscleChart';
import { MenstrualPerformanceChart } from '@/components/progress/MenstrualPerformanceChart';
import { MoodVolumeChart } from '@/components/progress/MoodVolumeChart';
import { VolumeCaloriesChart } from '@/components/progress/VolumeCaloriesChart';
import { WorkoutCharts } from '@/components/progress/WorkoutCharts';
import { useAppLock } from '@/context/AppLockContext';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

const mockLinePointsSpy = jest.fn();

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  default: { language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts?.label !== undefined && opts?.value !== undefined ? `${opts.label}: ${opts.value}` : key,
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale/en-US').enUS,
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ toDisplay: (kcal: number) => kcal, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (v: number, d = 1) => v.toFixed(d),
    formatInteger: (v: number) => String(Math.round(v)),
    formatRoundedDecimal: (v: number, d = 1) => v.toFixed(d),
  }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: jest.fn(() => ({ isLocked: () => false })),
}));
jest.mock('@/utils/calendarDate', () => ({
  formatUtcNormalizedDayIntl: jest.fn((ms: number) => `UTC:${ms}`),
}));
jest.mock('@/utils/chartUtils', () => ({
  ...jest.requireActual('@/utils/chartUtils'),
  getXAxisLabels: jest.fn(() => []),
}));
jest.mock('@/components/progress/ProgressChartSection', () => ({
  ProgressChartSection: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div data-testid="chart-section" data-title={title}>
      {children}
    </div>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({ children, onPress }: any) => <button onClick={onPress}>{children}</button>,
}));
jest.mock('@/components/charts/BarLineChart', () => ({
  BarLineChart: jest.fn(() => null),
}));
jest.mock('@/components/charts/LineChart', () => ({
  LineChart: jest.fn(() => null),
}));
jest.mock('@/components/charts/BarChart', () => ({
  BarChart: jest.fn(() => null),
}));
jest.mock('@/components/charts/AreaChart', () => ({
  AreaChart: jest.fn(() => null),
}));
jest.mock('@/components/charts/MultipleLinesChart', () => ({
  MultipleLinesChart: jest.fn(() => null),
}));
jest.mock('victory-native', () => ({
  CartesianChart: ({ children }: any) => children({ points: { y: [{ x: 0, y: 0 }] } }),
  Scatter: () => null,
  Line: (props: any) => {
    mockLinePointsSpy(props.points);
    return null;
  },
}));

describe('Progress chart bug fixes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAppLock).mockReturnValue({ isLocked: () => false } as never);
  });

  it('converts kg volume to lbs in VolumeCaloriesChart when units is imperial', () => {
    render(
      <VolumeCaloriesChart
        allData={{
          daily: [{ date: Date.UTC(2026, 0, 1), weeklyVolume: 100, dailyCalories: 2000 }],
          weekly: [],
          monthly: [],
        }}
        units="imperial"
      />
    );

    const props = jest.mocked(BarLineChart).mock.calls.at(-1)?.[0];
    expect(props?.data[0].steps).toBeCloseTo(220.46, 1);
    expect(props?.leftAxisLabels).toEqual(['0', '110', '220']);
    expect(props?.stepsFormatter?.(props.data[0].steps)).toBe('220 lbs');
  });

  it('converts kg volume to lbs in MoodVolumeChart when units is imperial', () => {
    render(
      <MoodVolumeChart
        allData={{
          daily: [{ date: Date.UTC(2026, 0, 1), volume: 100, mood: 3 }],
          weekly: [],
          monthly: [],
        }}
        units="imperial"
      />
    );

    const props = jest.mocked(BarLineChart).mock.calls.at(-1)?.[0];
    expect(props?.data[0].steps).toBeCloseTo(220.46, 1);
    expect(props?.leftAxisLabels).toEqual(['0', '110', '220']);
    expect(props?.stepsFormatter?.(props.data[0].steps)).toBe('220 lbs');
  });

  it('converts kg muscle volume to lbs in MacroMuscleChart when units is imperial', () => {
    render(
      <MacroMuscleChart
        allData={{
          daily: [
            {
              date: Date.UTC(2026, 0, 1),
              protein: 150,
              carbs: 200,
              fat: 60,
              muscleGroupVolume: { chest: 100 },
            },
          ],
          weekly: [],
          monthly: [],
        }}
        units="imperial"
      />
    );

    expect(screen.getByText(/220 lbs/)).toBeTruthy();
  });

  it('passes formatUtcNormalizedDayIntl to getXAxisLabels in WorkoutCharts instead of undefined', () => {
    const day1 = Date.UTC(2026, 0, 1);
    const day2 = Date.UTC(2026, 0, 2);
    render(
      <WorkoutCharts
        workoutVolumeHistory={[
          { date: day1, volume: 1000 },
          { date: day2, volume: 1200 },
        ]}
        muscleGroupSets={[]}
      />
    );

    const formatFn = jest.mocked(getXAxisLabels).mock.calls.at(-1)?.[1];
    expect(typeof formatFn).toBe('function');
    expect(formatFn?.(day1)).toBe(`UTC:${day1}`);
    expect(formatUtcNormalizedDayIntl).toHaveBeenCalledWith(day1, 'en-US');
    expect(LineChart).toHaveBeenCalled();
  });

  it('does not emit NaN trend line coordinates in BodyCompProteinChart when all protein values are 0', () => {
    render(
      <BodyCompProteinChart
        allData={{
          daily: [
            { date: Date.UTC(2026, 0, 1), protein: 0, weightChange: -0.5, fatChange: 0 },
            { date: Date.UTC(2026, 0, 2), protein: 0, weightChange: -0.2, fatChange: 0 },
          ],
          weekly: [],
          monthly: [],
        }}
        units="metric"
      />
    );

    const points = mockLinePointsSpy.mock.calls.at(-1)?.[0] as { x: number; y: number }[];
    expect(points).toHaveLength(2);
    for (const pt of points) {
      expect(Number.isFinite(pt.x)).toBe(true);
      expect(Number.isFinite(pt.y)).toBe(true);
    }
  });

  it('hides MenstrualPerformanceChart when cycle is locked even with empty daily data, and uses dynamic yDomain', () => {
    jest.mocked(useAppLock).mockReturnValue({
      isLocked: (scope: string) => scope === 'cycle',
    } as never);

    const { container } = render(
      <MenstrualPerformanceChart
        allData={{
          daily: [],
          weekly: [
            {
              date: Date.UTC(2026, 0, 1),
              band: 'period',
              workoutScore: 8,
              energyLevel: 4,
              weight: 180,
            },
          ],
          monthly: [],
        }}
      />
    );
    expect(container.innerHTML).toBe('');

    jest.mocked(useAppLock).mockReturnValue({ isLocked: () => false } as never);
    render(
      <MenstrualPerformanceChart
        allData={{
          daily: [
            {
              date: Date.UTC(2026, 0, 1),
              band: 'period',
              workoutScore: 8,
              energyLevel: 4,
              weight: 180,
            },
          ],
          weekly: [],
          monthly: [],
        }}
      />
    );

    const props = jest.mocked(MultipleLinesChart).mock.calls.at(-1)?.[0];
    expect(props?.yDomain?.[1]).toBeGreaterThanOrEqual(180);
  });
});
