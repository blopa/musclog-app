import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { PlannedMealsCard } from '@/components/nutrition/mealPrep/PlannedMealsCard';
import { plannedMealsOn } from '@/components/nutrition/mealPrep/plannedMeals';
import type { PrepReservation } from '@/components/nutrition/mealPrep/mealPrepUi';
import { PlannedMealsModal } from '@/components/modals/PlannedMealsModal';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';

jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, opts?: Record<string, unknown>) =>
      opts?.amount !== undefined ? `${key}:${String(opts.amount)}` : key,
    i18n: { language: 'en-US' },
  };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => {
  const theme: unknown = new Proxy(function () {}, {
    get: (_target, property) => (property === Symbol.toPrimitive ? () => 0 : theme),
  });
  return { useTheme: () => theme };
});
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/lang/lang', () => ({ DEFAULT_LANG: 'en-US', default: { t: (key: string) => key } }));
jest.mock('@/components/nutrition/mealPrep/mealPrepUi', () => ({
  TODAY: () => require('@/utils/calendarDate').formatLocalCalendarDayIso(new Date()),
  usePrepFormat: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts?.amount !== undefined ? `${key}:${String(opts.amount)}` : key,
    num: (value: number) => String(value),
    servings: (value: number) => `${value} servings`,
    mealOption: () => ({
      label: 'Lunch',
      icon: () => null,
      iconColor: '#000',
      iconBgColor: '#fff',
    }),
  }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    footer?: ReactNode;
    children: ReactNode;
  }) =>
    visible ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({
    onPress,
    testID,
    accessibilityLabel,
    children,
  }: {
    onPress: () => void;
    testID?: string;
    accessibilityLabel?: string;
    children: ReactNode;
  }) => (
    <button type="button" data-testid={testID} aria-label={accessibilityLabel} onClick={onPress}>
      {children}
    </button>
  ),
}));
jest.mock('platework/src/skin/Sticker', () => ({ Sticker: () => null }));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));

function reservation(overrides: Partial<PrepReservation>): PrepReservation {
  return {
    id: 'plan-1',
    recipeId: 'recipe-bowl',
    name: 'Planned rice bowl',
    date: '2026-12-19',
    mealType: 'lunch',
    servings: 1,
    status: 'planned',
    ...overrides,
  } as PrepReservation;
}

const TODAY = formatLocalCalendarDayIso(new Date());

describe('plannedMealsOn', () => {
  it('keeps only still-planned meals of the given day', () => {
    const items = [
      reservation({ id: 'planned-today', date: TODAY }),
      reservation({ id: 'logged-today', date: TODAY, status: 'logged' }),
      reservation({ id: 'other-day', date: '2020-01-01' }),
    ];

    expect(plannedMealsOn(items, TODAY).map((item) => item.id)).toEqual(['planned-today']);
  });
});

describe('PlannedMealsCard', () => {
  it('shows the today title and calls onPress when clicked', () => {
    const onPress = jest.fn();
    render(<PlannedMealsCard date={TODAY} count={2} onPress={onPress} />);

    expect(screen.getByText('meals.prep.plannedToday')).toBeTruthy();
    fireEvent.click(screen.getByTestId('planned-meals-card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the day title for another date', () => {
    render(<PlannedMealsCard date="2020-01-01" count={1} onPress={jest.fn()} />);

    expect(screen.getByText('meals.prep.plannedForDay')).toBeTruthy();
    expect(screen.queryByText('meals.prep.plannedToday')).toBeNull();
  });
});

describe('PlannedMealsModal', () => {
  const meals = [
    reservation({ id: 'meal-a', name: 'Rice bowl' }),
    reservation({ id: 'meal-b', name: 'Oat porridge', mealType: 'breakfast' }),
  ];

  it('renders every meal and logs the clicked one for today', () => {
    const onLog = jest.fn();
    render(
      <PlannedMealsModal
        visible
        onClose={jest.fn()}
        date={TODAY}
        meals={meals}
        onLog={onLog}
        onOpenPlanner={jest.fn()}
      />
    );

    expect(screen.getByText('Rice bowl')).toBeTruthy();
    expect(screen.getByText('Oat porridge')).toBeTruthy();
    const logButtons = screen.getAllByRole('button', { name: 'meals.prep.logPortion' });
    expect(logButtons).toHaveLength(2);
    fireEvent.click(logButtons[1]);
    expect(onLog).toHaveBeenCalledWith('meal-b');
  });

  it('renders no log button for a future date but still lists the meals', () => {
    render(
      <PlannedMealsModal
        visible
        onClose={jest.fn()}
        date="2099-01-01"
        meals={meals}
        onLog={jest.fn()}
        onOpenPlanner={jest.fn()}
      />
    );

    expect(screen.getByText('Rice bowl')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'meals.prep.logPortion' })).toBeNull();
  });

  it('renders no log button for today without an onLog handler', () => {
    render(
      <PlannedMealsModal
        visible
        onClose={jest.fn()}
        date={TODAY}
        meals={meals}
        onOpenPlanner={jest.fn()}
      />
    );

    expect(screen.getByText('Rice bowl')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'meals.prep.logPortion' })).toBeNull();
  });

  it('opens the planner from the See plan button', () => {
    const onOpenPlanner = jest.fn();
    render(
      <PlannedMealsModal
        visible
        onClose={jest.fn()}
        date={TODAY}
        meals={meals}
        onOpenPlanner={onOpenPlanner}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.seePlan' }));
    expect(onOpenPlanner).toHaveBeenCalledTimes(1);
  });

  it('renders none of the meals when hidden', () => {
    render(
      <PlannedMealsModal
        visible={false}
        onClose={jest.fn()}
        date={TODAY}
        meals={meals}
        onOpenPlanner={jest.fn()}
      />
    );

    expect(screen.queryByText('Rice bowl')).toBeNull();
    expect(screen.queryByText('Oat porridge')).toBeNull();
  });
});
