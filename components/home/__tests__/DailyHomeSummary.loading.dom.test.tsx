import { render } from '@testing-library/react';

import { DailyHomeSummary } from '@/components/home/DailyHomeSummary';
import type { DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useNutritionLogs', () => ({ useNutritionLogs: () => ({}) }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/components/theme/MenuButton', () => ({ MenuButton: () => null }));
jest.mock('@/components/cards/DailySummaryCard/DailySummaryCard', () => ({
  DailySummaryCard: ({
    isLoading,
    nutritionDisplay,
    weeklyAverages,
  }: {
    isLoading?: boolean;
    nutritionDisplay: string;
    weeklyAverages?: object;
  }) => (
    <div data-testid="card">
      {`${isLoading ? 'loading' : 'ready'} ${nutritionDisplay} ${weeklyAverages ? 'weekly' : 'daily'}`}
    </div>
  ),
}));

describe('DailyHomeSummary loading', () => {
  it('shows the loading state of the card it is waiting for', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { getByTestId } = render(
      <DailyHomeSummary
        date={new Date()}
        summary={{ isLoading: true } as unknown as DailyNutritionSummary}
        intuitiveEatingMode={false}
        nutritionDisplay="11010"
        onOpenMenu={jest.fn()}
        onSetGoals={jest.fn()}
      />
    );

    expect(getByTestId('card').textContent).toBe('loading 11010 weekly');
  });
});
