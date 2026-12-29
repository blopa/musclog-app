import { render } from '@testing-library/react';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import type { ReactNode } from 'react';

import { WeeklyStreakCard } from '@/components/cards/WeeklyStreakCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('lucide-react-native', () => ({ Trophy: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn(() => false) }));
jest.mock('platework/src/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ width: 130, fontScale: 1, onLayout: () => undefined }),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

describe('WeeklyStreakCard loading', () => {
  it('is hidden from assistive tech, with a bar over each piece of copy', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { container, getByText, queryByText } = render(
      <WeeklyStreakCard
        isLoading
        workoutsThisWeek={0}
        weeklyGoal={3}
        streakDays={10}
        bestStreakDays={12}
        bestStreakLabel="Best"
      />
    );
    const card = container.firstChild as HTMLElement;

    expect(card.getAttribute('aria-hidden')).toBe('true');
    expect(queryByText('weeklyStreakCard.workoutsThisWeek', { exact: false })).toBeNull();

    for (const figure of ['10', 'weeklyStreakCard.dayStreak', 'Best:', 'weeklyStreakCard.days']) {
      const bar = getByText(figure).closest('[aria-hidden="true"]');
      expect(bar).not.toBeNull();
      expect(bar).not.toBe(card);
    }
  });
});

describe('WeeklyStreakCard long copy', () => {
  it('shrinks the type until the longest word fits its column', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { getByText } = render(
      <WeeklyStreakCard
        workoutsThisWeek={2}
        weeklyGoal={3}
        streakDays={10}
        streakLabel="entrenamientos"
        bestStreakDays={12}
        bestStreakLabel="Best"
      />
    );

    expect((getByText('entrenamientos') as HTMLElement).style.fontSize).toBe('14px');
  });
});

describe('WeeklyStreakCard cramped', () => {
  it('stacks its two halves so neither has to break a word', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    jest.mocked(useIsCramped).mockReturnValue(true);
    const { container } = render(
      <WeeklyStreakCard
        workoutsThisWeek={2}
        weeklyGoal={3}
        streakDays={10}
        bestStreakDays={12}
        bestStreakLabel="Best"
      />
    );

    expect(container.querySelector('[class*="flex-row items-stretch"]')).toBeNull();
    jest.mocked(useIsCramped).mockReturnValue(false);
  });
});

describe('WeeklyStreakCard without a goal', () => {
  it('shows the count and a text button to set a goal', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { getByText } = render(
      <WeeklyStreakCard
        hideStreak
        workoutsThisWeek={2}
        weeklyGoal={null}
        streakDays={0}
        bestStreakDays={0}
        bestStreakLabel="Best"
        onCreateWorkoutGoalPress={() => undefined}
      />
    );

    expect(getByText('weeklyStreakCard.workoutsThisWeek', { exact: false })).not.toBeNull();
    expect(getByText('weeklyStreakCard.setWeeklyGoal')).not.toBeNull();
  });

  it('shows no goal button when a goal is set', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { queryByText } = render(
      <WeeklyStreakCard
        workoutsThisWeek={2}
        weeklyGoal={3}
        streakDays={0}
        bestStreakDays={0}
        bestStreakLabel="Best"
        onCreateWorkoutGoalPress={() => undefined}
      />
    );

    expect(queryByText('weeklyStreakCard.setWeeklyGoal')).toBeNull();
  });
});
