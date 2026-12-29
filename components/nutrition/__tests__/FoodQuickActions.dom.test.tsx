import { fireEvent, render, screen } from '@testing-library/react';

import { FoodQuickActions } from '@/components/nutrition/FoodQuickActions';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { accent: { primary: '#000' }, background: { ink10: '#000' } },
    size: { '3': 3, '4': 4, '20': 20 },
  }),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    presentationOnly,
  }: {
    label: string;
    onPress?: () => void;
    presentationOnly?: boolean;
  }) =>
    presentationOnly ? (
      <span>{label}</span>
    ) : (
      <button type="button" onClick={onPress}>
        {label}
      </button>
    ),
}));

test('renders default actions in order and dispatches each handler', () => {
  const scan = jest.fn();
  const search = jest.fn();
  const meals = jest.fn();
  const more = jest.fn();
  render(
    <FoodQuickActions
      selectedActions={['scan', 'search', 'myMeals']}
      handlers={{ scan, search, myMeals: meals }}
      onMoreOptions={more}
    />
  );
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'food.actions.scanBarcode',
    'food.actions.searchFood',
    'food.actions.myMeals',
    'food.actions.moreFoodOptions',
  ]);
  screen.getAllByRole('button').forEach((button) => fireEvent.click(button));
  expect(scan).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledTimes(1);
  expect(meals).toHaveBeenCalledTimes(1);
  expect(more).toHaveBeenCalledTimes(1);
  expect(more).toHaveBeenCalledWith(['scan', 'search', 'myMeals']);
});

test('uses chosen order and hides actions without an available handler', () => {
  const quick = jest.fn();
  const planner = jest.fn();
  const more = jest.fn();
  render(
    <FoodQuickActions
      selectedActions={['quick', 'scan', 'planner']}
      handlers={{ quick, planner }}
      onMoreOptions={more}
    />
  );
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'food.addFoodModal.quickTrackMeal',
    'meals.prep.planningTitle',
    'food.actions.moreFoodOptions',
  ]);
  screen.getAllByRole('button').forEach((button) => fireEvent.click(button));
  expect(quick).toHaveBeenCalledTimes(1);
  expect(planner).toHaveBeenCalledTimes(1);
  expect(more).toHaveBeenCalledTimes(1);
  expect(more).toHaveBeenCalledWith(['quick', 'planner']);
});

test('shows the three shortcut examples with no actionable buttons or More row item', () => {
  render(<FoodQuickActions preview selectedActions={['scan', 'search', 'myMeals']} />);

  expect(screen.getByText('food.actions.scanBarcode')).not.toBeNull();
  expect(screen.getByText('food.actions.searchFood')).not.toBeNull();
  expect(screen.getByText('food.actions.myMeals')).not.toBeNull();
  expect(screen.queryByText('food.actions.moreFoodOptions')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});

test('renders interactive configured buttons without a More option inside the full tracking sheet', () => {
  const scan = jest.fn();
  const search = jest.fn();
  const myMeals = jest.fn();
  render(
    <FoodQuickActions
      selectedActions={['scan', 'search', 'myMeals']}
      handlers={{ scan, search, myMeals }}
    />
  );
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'food.actions.scanBarcode',
    'food.actions.searchFood',
    'food.actions.myMeals',
  ]);
  screen.getAllByRole('button').forEach((button) => fireEvent.click(button));
  expect(scan).toHaveBeenCalledTimes(1);
  expect(search).toHaveBeenCalledTimes(1);
  expect(myMeals).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('food.actions.moreFoodOptions')).toBeNull();
});
