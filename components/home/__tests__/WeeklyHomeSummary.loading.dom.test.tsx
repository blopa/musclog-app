import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WeeklyHomeSummary } from '@/components/home/WeeklyHomeSummary';
import { useMacroStreak } from '@/hooks/useMacroStreak';

jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => 0 }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/database/services/ComebackProgressService', () => ({ ComebackProgressService: {} }));
const mockComeback = { state: { status: 'idle' }, phase: null as string | null, today: 0 };
jest.mock('@/hooks/useComebackState', () => ({ useComebackState: () => mockComeback }));
jest.mock('@/hooks/useMacroStreak', () => ({
  useMacroStreak: jest.fn(() => ({ isLoading: true })),
}));
jest.mock('@/hooks/useWeeklyWorkoutProgress', () => ({
  useWeeklyWorkoutProgress: () => ({ isLoading: false }),
}));
jest.mock('platework/src/components/AnimatedContent', () => ({
  AnimatedContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/cards/WeeklyStreakCard', () => ({
  WeeklyStreakCard: ({ isLoading, hideStreak }: { isLoading?: boolean; hideStreak?: boolean }) => (
    <div data-testid="card" data-hide-streak={String(Boolean(hideStreak))}>
      {isLoading ? 'loading' : 'ready'}
    </div>
  ),
}));

describe('WeeklyHomeSummary loading', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockComeback.phase = null;
  });

  it('shows no streak while the comeback is paused', () => {
    mockComeback.phase = 'paused';
    const { getByTestId } = render(
      <WeeklyHomeSummary date={new Date()} onCreateWorkoutGoalPress={jest.fn()} />
    );

    expect(getByTestId('card').getAttribute('data-hide-streak')).toBe('true');
  });

  it('shows the loading state of the card it is waiting for', () => {
    const { getByTestId } = render(
      <WeeklyHomeSummary date={new Date()} onCreateWorkoutGoalPress={jest.fn()} />
    );

    expect(getByTestId('card').textContent).toBe('loading');
  });

  it('skips food streak loading and hides the streak column when includeFoodStreak is false', () => {
    const date = new Date();
    const { getByTestId } = render(
      <WeeklyHomeSummary
        date={date}
        includeFoodStreak={false}
        onCreateWorkoutGoalPress={jest.fn()}
      />
    );

    expect(useMacroStreak).toHaveBeenCalledWith({ date, visible: false });
    expect(getByTestId('card').textContent).toBe('ready');
    expect(getByTestId('card').getAttribute('data-hide-streak')).toBe('true');
  });
});
