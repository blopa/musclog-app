import { render } from '@testing-library/react';

import { WeeklyHomeSummary } from '@/components/home/WeeklyHomeSummary';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/database/services/ComebackProgressService', () => ({ ComebackProgressService: {} }));
jest.mock('@/hooks/useComebackState', () => ({
  useComebackState: () => ({ state: { status: 'idle' }, phase: null, today: 0 }),
}));
jest.mock('@/hooks/useMacroStreak', () => ({ useMacroStreak: () => ({ isLoading: true }) }));
jest.mock('@/hooks/useWeeklyWorkoutProgress', () => ({
  useWeeklyWorkoutProgress: () => ({ isLoading: false }),
}));
jest.mock('@/components/theme/AnimatedContent', () => ({ AnimatedContent: () => null }));
jest.mock('@/components/cards/WeeklyStreakCard', () => ({
  WeeklyStreakCard: ({ isLoading }: { isLoading?: boolean }) => (
    <div data-testid="card">{isLoading ? 'loading' : 'ready'}</div>
  ),
}));

describe('WeeklyHomeSummary loading', () => {
  it('shows the loading state of the card it is waiting for', () => {
    const { getByTestId } = render(
      <WeeklyHomeSummary date={new Date()} onCreateWorkoutGoalPress={jest.fn()} />
    );

    expect(getByTestId('card').textContent).toBe('loading');
  });
});
