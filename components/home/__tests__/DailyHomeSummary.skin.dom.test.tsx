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
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/components/theme/AnimatedContent', () => ({
  AnimatedContent: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/cards/DailySummaryCard/DailySummaryCard', () => ({
  DailySummaryCard: ({ menuButton }: { menuButton: React.ReactNode }) => menuButton,
}));
jest.mock('@/components/theme/MenuButton', () => ({
  MenuButton: ({ color, onPress }: { color: string; onPress: () => void }) => (
    <button style={{ color }} onClick={onPress}>
      menu
    </button>
  ),
}));

describe('DailyHomeSummary skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('uses the card ink on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const macro = { value: 0, goal: 0 };
    const summary = {
      calories: { consumed: 0, remaining: 0, goal: 0 },
      macros: { protein: macro, carbs: macro, fat: macro, fiber: macro },
      nutritionGoal: {},
      isLoading: false,
    } as unknown as DailyNutritionSummary;
    const { getByRole } = render(
      <DailyHomeSummary
        date={new Date()}
        summary={summary}
        intuitiveEatingMode={false}
        nutritionDisplay="11111"
        onOpenMenu={jest.fn()}
        onSetGoals={jest.fn()}
      />
    );
    const expected = document.createElement('span');
    expected.style.color = theme.colors.colorfulCard.ink;
    expect((getByRole('button') as HTMLElement).style.color).toBe(expected.style.color);
  });
});
