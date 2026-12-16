import { render } from '@testing-library/react';

import { DailyHomeSummary } from '@/components/home/DailyHomeSummary';
import type { DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useSetupNudge } from '@/hooks/useSetupNudge';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useNutritionLogs', () => ({ useNutritionLogs: () => ({}) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/components/theme/MenuButton', () => ({ MenuButton: () => null }));
jest.mock('@/components/cards/DailySummaryCard/DailySummaryCard', () => ({
  DailySummaryCard: () => <div data-testid="card" />,
}));
jest.mock('@/hooks/useNeedsSetup', () => ({
  useNeedsSetup: () => ({ needsSetup: true, finishSetup: jest.fn() }),
}));
jest.mock('@/hooks/useSetupNudge', () => ({
  useSetupNudge: jest.fn(),
}));
jest.mock('@/components/onboarding/SetupNudgeCard', () => ({
  SetupNudgeCard: ({ trigger }: { trigger: string }) => <div data-testid="nudge">{trigger}</div>,
}));
jest.mock('@/components/cards/DailySummaryCard/DailySummaryEmptyState', () => ({
  DailySummaryEmptyState: () => <div data-testid="empty" />,
}));

const noGoalSummary = {
  isLoading: false,
  nutritionGoal: null,
  calories: {},
  macros: {},
  secondaryNutrients: {},
} as unknown as DailyNutritionSummary;

function renderSummary(intuitiveEatingMode: boolean) {
  return render(
    <DailyHomeSummary
      date={new Date()}
      summary={noGoalSummary}
      intuitiveEatingMode={intuitiveEatingMode}
      nutritionDisplay="11010"
      onOpenMenu={jest.fn()}
      onSetGoals={jest.fn()}
    />
  );
}

describe('DailyHomeSummary setup nudge', () => {
  beforeEach(() => {
    jest.mocked(useSetupNudge).mockReset();
    jest.mocked(useSetupNudge).mockReturnValue({
      trigger: null,
      dismiss: jest.fn(),
      finishSetup: jest.fn(),
    } as unknown as ReturnType<typeof useSetupNudge>);
  });

  it('considers food and workout nudges when intuitive eating is off', () => {
    renderSummary(false);

    expect(useSetupNudge).toHaveBeenCalledWith(['food', 'workout']);
  });

  it('passes the same triggers in intuitive eating mode, leaving the food rule to useSetupNudge', () => {
    renderSummary(true);

    expect(useSetupNudge).toHaveBeenCalledWith(['food', 'workout']);
  });

  it('shows the returned workout nudge in intuitive eating mode', () => {
    jest.mocked(useSetupNudge).mockReturnValue({
      trigger: 'workout',
      dismiss: jest.fn(),
      finishSetup: jest.fn(),
    } as unknown as ReturnType<typeof useSetupNudge>);

    const { getByTestId, queryByTestId } = renderSummary(true);

    expect(getByTestId('nudge').textContent).toBe('workout');
    expect(queryByTestId('empty')).toBeNull();
  });

  it('shows the empty state when no nudge is due', () => {
    const { getByTestId, queryByTestId } = renderSummary(false);

    expect(getByTestId('empty')).toBeTruthy();
    expect(queryByTestId('nudge')).toBeNull();
  });
});
