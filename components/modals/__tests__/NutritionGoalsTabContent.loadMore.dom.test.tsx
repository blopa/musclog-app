import { fireEvent, render, screen } from '@testing-library/react';

import { NutritionGoalsTabContent } from '@/components/modals/NutritionGoalsTabContent';
import { useNutritionGoalHistory } from '@/hooks/useNutritionGoalHistory';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useNutritionGoalHistory', () => ({
  useNutritionGoalHistory: jest.fn(),
}));
jest.mock('@/components/cards/CurrentGoalsCard', () => ({
  CurrentGoalsCard: () => null,
}));
jest.mock('@/components/cards/GoalHistoryCard', () => ({
  GoalHistoryCard: ({ goal }: { goal: { id: string } }) =>
    require('react').createElement('div', { 'data-testid': `history-${goal.id}` }),
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: () => null,
}));
jest.mock('lucide-react-native', () => ({ Target: () => null }));

const mockedHook = useNutritionGoalHistory as jest.Mock;

const historyGoal = {
  id: 'goal-old',
  createdAt: new Date('2026-01-01').getTime(),
  effectiveUntil: new Date('2026-02-01').getTime(),
  eatingPhase: 'maintenance',
  totalCalories: 2000,
  protein: 150,
  carbs: 200,
  fats: 60,
  targetWeight: null,
  targetBodyFat: null,
  isDynamic: false,
};

function hookState(overrides: Record<string, unknown>) {
  return {
    goals: [historyGoal],
    current: null,
    resolvedMacros: null,
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: jest.fn(() => Promise.resolve()),
    refresh: jest.fn(() => Promise.resolve()),
    ...overrides,
  };
}

function renderTab() {
  return render(
    <NutritionGoalsTabContent
      visible
      onEditGoal={jest.fn()}
      onCreateGoal={jest.fn()}
      onDeleteGoal={jest.fn()}
      onRegenerateCheckins={jest.fn()}
      isRegenerating={false}
    />
  );
}

describe('NutritionGoalsTabContent load more', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows Load more when older goals remain and calls loadMore on press', () => {
    const state = hookState({ hasMore: true });
    mockedHook.mockReturnValue(state);

    renderTab();
    fireEvent.click(screen.getByText('common.loadMore'));

    expect(state.loadMore).toHaveBeenCalledTimes(1);
  });

  it('hides Load more when there are no older goals', () => {
    mockedHook.mockReturnValue(hookState({ hasMore: false }));

    renderTab();

    expect(screen.queryByText('common.loadMore')).toBeNull();
  });

  it('shows Loading and does not call loadMore while a page is loading', () => {
    const state = hookState({ hasMore: true, isLoadingMore: true });
    mockedHook.mockReturnValue(state);

    renderTab();

    expect(screen.queryByText('common.loadMore')).toBeNull();
    fireEvent.click(screen.getByText('common.loading'));

    expect(state.loadMore).not.toHaveBeenCalled();
  });

  it('shows Load more when the first page has no visible history rows', () => {
    const state = hookState({ goals: [{ ...historyGoal, effectiveUntil: null }], hasMore: true });
    mockedHook.mockReturnValue(state);

    renderTab();
    fireEvent.click(screen.getByText('common.loadMore'));

    expect(state.loadMore).toHaveBeenCalledTimes(1);
  });
});
