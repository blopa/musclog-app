/**
 * @jest-environment jsdom
 */

import { fireEvent, render } from '@testing-library/react';

import { HomeBody, type HomeBodyProps } from '@/components/home/HomeBody';
import { homeSections } from '@/components/home/homeSections';
import type { AppLockScope } from '@/constants/settings';
import type { TrackingFocus } from '@/constants/trackingFocus';

const mockUnlock = jest.fn(async () => true);
let mockLockedScopes = new Set<AppLockScope>();
let mockLockPending = false;

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: AppLockScope) => mockLockPending || mockLockedScopes.has(scope),
    pending: mockLockPending,
    unlock: mockUnlock,
    runWhenUnlocked: (scope: AppLockScope, action: () => void) => {
      if (mockLockPending || mockLockedScopes.has(scope)) {
        void mockUnlock().then((ok: boolean) => {
          if (ok) {
            action();
          }
        });
        return;
      }

      action();
    },
  }),
}));

jest.mock('lucide-react-native', () => ({
  Lock: () => <span data-testid="lock-icon" />,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    iconSize: { lg: 20 },
    colors: { text: { secondary: '#888' } },
  }),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 5, 11).getTime(),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    intuitiveEatingMode: false,
    nutritionDisplay: 'both',
    homeActions: ['start_workout'],
  }),
}));
jest.mock('@/hooks/useReconciledHomeActions', () => ({
  useReconciledHomeActions: (selected: string[]) => selected,
}));
jest.mock('@/components/cards/HomeMoodPrompt', () => ({
  HomeMoodPrompt: () => <div data-testid="mood-prompt" />,
}));
jest.mock('@/components/cards/HomeSupplementPrompt', () => ({
  HomeSupplementPrompt: ({
    blockedByHigherPriorityPrompt,
  }: {
    blockedByHigherPriorityPrompt: boolean;
  }) => (
    <div data-testid="supplement-prompt" data-blocked={String(blockedByHigherPriorityPrompt)} />
  ),
}));
jest.mock('@/components/cards/HomeWaterPrompt', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');

  return {
    HomeWaterPrompt: ({
      onVisibilityChange,
    }: {
      onVisibilityChange: (visible: boolean) => void;
    }) => {
      useEffect(() => {
        onVisibilityChange(true);
      }, [onVisibilityChange]);

      return <div data-testid="water-prompt" />;
    },
  };
});
let mockRestartSlot: 'comeback' | 'freshStart' | null = null;
jest.mock('@/hooks/useRestartSlot', () => ({
  useRestartSlot: () => ({
    slot: mockRestartSlot,
    freshStart: { view: { kind: 'hidden', tracks: [] } },
  }),
}));
jest.mock('@/components/freshStart/FreshStartCard', () => ({
  FreshStartCard: () =>
    mockRestartSlot === 'freshStart' ? <div data-testid="fresh-start" /> : null,
}));
jest.mock('@/components/comeback/ComebackCard', () => ({
  ComebackCard: () => (mockRestartSlot === 'comeback' ? <div data-testid="comeback" /> : null),
}));
jest.mock('@/components/home/AppUpdateBanner', () => ({ AppUpdateBanner: () => null }));
jest.mock('@/components/home/YearInReviewCard', () => ({ YearInReviewCard: () => null }));
jest.mock('@/components/home/HomeBalanceScores', () => ({
  HomeBalanceScores: () => <div data-testid="balance-scores" />,
}));
jest.mock('@/components/home/HomeHeatmaps', () => ({
  HomeHeatmaps: () => <div data-testid="heatmaps" />,
}));
jest.mock('@/components/WeeklyReviewCard', () => ({
  WeeklyReviewCard: () => <div data-testid="weekly-review" />,
}));
jest.mock('@/components/ShowMoreButton', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/home/HomeActionsRow', () => ({
  HomeActionsRow: () => <div data-testid="actions-row" />,
}));
jest.mock('@/components/home/DailyHomeSummary', () => ({
  DailyHomeSummary: () => <div data-testid="daily-summary" />,
}));
jest.mock('@/components/home/WeeklyHomeSummary', () => ({
  WeeklyHomeSummary: ({ includeFoodStreak }: { includeFoodStreak: boolean }) => (
    <div data-testid="weekly-summary" data-food-streak={String(includeFoodStreak)} />
  ),
}));
jest.mock('@/components/home/DailyHomeFooter', () => ({
  DailyHomeFooter: ({
    cardShowsEaten,
    consumedKcal,
    date,
  }: {
    date: Date;
    cardShowsEaten: boolean;
    consumedKcal: number | null;
  }) => (
    <div
      data-testid="footer"
      data-day={date.getDate()}
      data-shows-eaten={String(cardShowsEaten)}
      data-consumed={String(consumedKcal)}
    />
  ),
}));
jest.mock('@/components/home/HomeRecentFoods', () => ({
  HomeRecentFoods: () => <div data-testid="recent-foods" />,
}));
jest.mock('@/components/home/HomeRecentWorkouts', () => ({
  HomeRecentWorkouts: ({ showStartWorkoutLink }: { showStartWorkoutLink: boolean }) => (
    <div data-testid="recent-workouts" data-start-link={String(showStartWorkoutLink)} />
  ),
}));
jest.mock('@/components/workout/WorkoutTodayCard', () => ({
  WorkoutTodayCard: ({ activeOnly }: { activeOnly?: boolean }) => (
    <div data-testid="workout-today" data-active-only={String(!!activeOnly)} />
  ),
}));
jest.mock('@/components/workout/WorkoutTodayModals', () => ({
  WorkoutTodayModals: () => <div data-testid="workout-today-modals" />,
}));
jest.mock('@/components/workout/useWorkoutTodayActions', () => ({
  useWorkoutTodayActions: () => ({ todayCardProps: {} }),
}));

const noop = () => undefined;

function props(focus: TrackingFocus, overrides: Partial<HomeBodyProps> = {}): HomeBodyProps {
  return {
    sections: homeSections(focus, 'daily_summary', true),
    today: new Date(2026, 5, 10),
    currentTdee: 2200,
    dailySummary: {
      nutritionGoal: { id: 'goal' },
      calories: { consumed: 1500 },
    } as unknown as HomeBodyProps['dailySummary'],
    recentFoods: { entries: [], isLoading: false },
    recentWorkouts: { workouts: [], isLoading: false },
    homeActionHandlers: {} as HomeBodyProps['homeActionHandlers'],
    triggerConfetti: noop,
    onOpenDailySummaryMenu: noop,
    onOpenNutritionGoals: noop,
    onOpenFitnessGoalsManagement: noop,
    onOpenAddFood: noop,
    onSeeAllFoods: noop,
    onSelectFoodEntry: noop,
    onOpenWorkoutHistory: noop,
    onStartWorkout: noop,
    onSelectWorkout: noop,
    ...overrides,
  };
}

function ids(container: HTMLElement) {
  return [...container.querySelectorAll('[data-testid]')].map((node) =>
    node.getAttribute('data-testid')
  );
}

describe('HomeBody', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLockedScopes = new Set();
    mockLockPending = false;
    mockRestartSlot = null;
  });
  it('puts the Fresh start card right below the summary and its steps strip', () => {
    mockRestartSlot = 'freshStart';
    const { container } = render(<HomeBody {...props('both')} />);

    expect(ids(container).slice(0, 5)).toEqual([
      'workout-today',
      'daily-summary',
      'footer',
      'fresh-start',
      'mood-prompt',
    ]);
  });

  it('shows the Comeback card and no Fresh start card when the slot is comeback', () => {
    mockRestartSlot = 'comeback';
    const { queryByTestId } = render(<HomeBody {...props('both')} />);

    expect(queryByTestId('comeback')).not.toBeNull();
    expect(queryByTestId('fresh-start')).toBeNull();
  });

  it('counts steps on the calendar day while the food day is still the one before', () => {
    const { getByTestId } = render(<HomeBody {...props('both')} />);

    expect(getByTestId('footer').getAttribute('data-day')).toBe('11');
  });

  it('shows neither restart card when the slot is empty', () => {
    const { queryByTestId } = render(<HomeBody {...props('both')} />);

    expect(queryByTestId('comeback')).toBeNull();
    expect(queryByTestId('fresh-start')).toBeNull();
  });

  it('draws every section for both areas', () => {
    const { container } = render(<HomeBody {...props('both')} />);

    expect(ids(container)).toEqual([
      'workout-today',
      'daily-summary',
      'footer',
      'mood-prompt',
      'water-prompt',
      'supplement-prompt',
      'actions-row',
      'weekly-review',
      'balance-scores',
      'heatmaps',
      'recent-foods',
      'recent-workouts',
    ]);
  });

  it('leaves out the water prompt, food and the eaten figure for a workout focus', () => {
    const { container, getByTestId } = render(<HomeBody {...props('workout')} />);

    expect(ids(container)).toEqual([
      'workout-today',
      'workout-today-modals',
      'weekly-summary',
      'footer',
      'mood-prompt',
      'supplement-prompt',
      'actions-row',
      'weekly-review',
      'balance-scores',
      'heatmaps',
      'recent-workouts',
    ]);
    expect(getByTestId('workout-today').getAttribute('data-active-only')).toBe('false');
    expect(getByTestId('weekly-summary').getAttribute('data-food-streak')).toBe('false');
    expect(getByTestId('footer').getAttribute('data-consumed')).toBe('null');
  });

  it('keeps the today card to a running workout and drops recent workouts for a nutrition focus', () => {
    const { container, getByTestId } = render(<HomeBody {...props('nutrition')} />);

    expect(getByTestId('workout-today').getAttribute('data-active-only')).toBe('true');
    expect(ids(container)).toContain('recent-foods');
    expect(ids(container)).not.toContain('recent-workouts');
    expect(ids(container)).not.toContain('workout-today-modals');
  });

  it('swaps the daily summary for the weekly one and hands the eaten figure to the footer', () => {
    const { getByTestId, queryByTestId } = render(
      <HomeBody {...props('both', { sections: homeSections('both', 'weekly_streak', true) })} />
    );

    expect(queryByTestId('daily-summary')).toBeNull();
    expect(getByTestId('weekly-summary').getAttribute('data-food-streak')).toBe('true');
    expect(getByTestId('footer').getAttribute('data-shows-eaten')).toBe('false');
    expect(getByTestId('footer').getAttribute('data-consumed')).toBe('1500');
  });

  it('stops blocking the supplement prompt when the focus change removes a visible water prompt', () => {
    const { getByTestId, rerender } = render(<HomeBody {...props('both')} />);

    expect(getByTestId('supplement-prompt').getAttribute('data-blocked')).toBe('true');

    rerender(<HomeBody {...props('workout')} />);

    expect(getByTestId('supplement-prompt').getAttribute('data-blocked')).toBe('false');
  });

  it('drops the steps footer when steps are off', () => {
    const { queryByTestId } = render(
      <HomeBody {...props('both', { sections: homeSections('both', 'daily_summary', false) })} />
    );

    expect(queryByTestId('footer')).toBeNull();
  });

  it('hides nutrition summary, eaten calories, water prompt, and recent foods when nutrition is locked', () => {
    mockLockedScopes = new Set(['nutrition']);
    const { container, getByTestId, queryByTestId } = render(<HomeBody {...props('both')} />);

    expect(queryByTestId('daily-summary')).toBeNull();
    expect(queryByTestId('recent-foods')).toBeNull();
    expect(queryByTestId('water-prompt')).toBeNull();
    expect(getByTestId('footer').getAttribute('data-consumed')).toBe('null');
    expect(getByTestId('workout-today')).not.toBeNull();
    expect(getByTestId('recent-workouts')).not.toBeNull();
    expect(ids(container)).toContain('home-locked-nutrition');

    fireEvent.click(getByTestId('home-locked-nutrition').querySelector('button')!);
    expect(mockUnlock).toHaveBeenCalledTimes(1);
  });

  it('hides workout today, weekly workout summary, and recent workouts when workout is locked', () => {
    mockLockedScopes = new Set(['workout']);
    const { getByTestId, queryByTestId, rerender } = render(<HomeBody {...props('both')} />);

    expect(queryByTestId('workout-today')).toBeNull();
    expect(queryByTestId('recent-workouts')).toBeNull();
    expect(getByTestId('daily-summary')).not.toBeNull();
    expect(getByTestId('recent-foods')).not.toBeNull();
    expect(getByTestId('home-locked-workout')).not.toBeNull();

    rerender(
      <HomeBody {...props('both', { sections: homeSections('both', 'weekly_streak', true) })} />
    );
    expect(queryByTestId('weekly-summary')).toBeNull();
    expect(getByTestId('home-locked-workout')).not.toBeNull();
  });

  it('suppresses locked sections without flashing lock cards while lock settings are pending', () => {
    mockLockPending = true;
    const { queryByTestId } = render(<HomeBody {...props('both')} />);

    expect(queryByTestId('daily-summary')).toBeNull();
    expect(queryByTestId('recent-foods')).toBeNull();
    expect(queryByTestId('workout-today')).toBeNull();
    expect(queryByTestId('recent-workouts')).toBeNull();
    expect(queryByTestId('home-locked-nutrition')).toBeNull();
    expect(queryByTestId('home-locked-workout')).toBeNull();
  });
});
