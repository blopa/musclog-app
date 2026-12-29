import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as ReactNative from 'react-native';

import { DailyIntakeCard } from '@/components/cards/DailySummaryCard/DailyIntakeCard';
import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () => ({ fontStyle: 'italic' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: String, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatDecimal: String }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('platework/src/components/MenuButton', () => ({ MenuButton: () => null }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
  };
});

const MACROS = {
  protein: { value: 108, goal: 139 },
  carbs: { value: 58, goal: 295 },
  fats: { value: 16, goal: 53 },
  fiber: { value: 3, goal: 31 },
};

describe('carbs labels on the daily cards', () => {
  const useWindowWidth = (width: number) =>
    jest
      .spyOn(ReactNative, 'useWindowDimensions')
      .mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });

  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shortens the daily goal tile to net carbs on a narrow screen, and the weekly tile to carbs', () => {
    useWindowWidth(360);
    const { queryByText } = render(
      <DailySummaryCard
        calories={{ consumed: 853, goal: 2210 }}
        macros={MACROS}
        weeklyAverages={{ calories: 2000, protein: 100, carbs: 220, fats: 60, fiber: 25 }}
      />
    );

    expect(queryByText('dailySummaryCard.carbsNetShort')).toBeTruthy();
    expect(queryByText('dailySummaryCard.carbsShort')).toBeTruthy();
    expect(queryByText('dailySummaryCard.carbs')).toBeNull();
  });

  it('names the daily goal tile net carbs, and the weekly average total carbs', () => {
    useWindowWidth(800);
    const { queryByText } = render(
      <DailySummaryCard
        calories={{ consumed: 853, goal: 2210 }}
        macros={MACROS}
        weeklyAverages={{ calories: 2000, protein: 100, carbs: 220, fats: 60, fiber: 25 }}
      />
    );

    expect(queryByText('dailySummaryCard.carbsNet')).toBeTruthy();
    expect(queryByText('dailySummaryCard.carbsTotal')).toBeTruthy();
    expect(queryByText('dailySummaryCard.carbs')).toBeNull();
  });

  it('names the carbs of the intake card without a goal net carbs', () => {
    const { queryByText } = render(
      <DailyIntakeCard
        consumed={853}
        macros={{ protein: 108, carbs: 58, fats: 16, fiber: 3 }}
        alcohol={0}
      />
    );

    expect(queryByText('dailySummaryCard.carbsNet')).toBeTruthy();
  });
});
