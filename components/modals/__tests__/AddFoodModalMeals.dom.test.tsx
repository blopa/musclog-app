import { fireEvent, render, screen } from '@testing-library/react';

import { AddFoodModal } from '@/components/modals/AddFoodModal';
import { FOOD_QUICK_ACTION_OPTIONS } from '@/components/nutrition/foodQuickActionOptions';
import { FOOD_QUICK_ACTIONS } from '@/constants/settings';

let mockFoodQuickActions = 'scan,search,myMeals';
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ foodQuickActions: mockFoodQuickActions }),
}));
beforeEach(() => {
  mockFoodQuickActions = 'scan,search,myMeals';
});

jest.mock('platework/src/components/ScrollableChipRow', () => ({
  ScrollableChipRow: ({
    tabs,
    activeTab,
    onTabChange,
  }: {
    tabs: { id: string; label: string }[];
    activeTab: string;
    onTabChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button
          type="button"
          key={tab.id}
          role="radio"
          aria-checked={activeTab === tab.id}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" data-testid="highlighted-food-method" onClick={onPress}>
      {label}
    </button>
  ),
}));

jest.mock('@/components/nutrition/FavoriteMealShortcuts', () => ({
  FavoriteMealShortcuts: () => null,
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));
jest.mock('@/hooks/useTheme', () => {
  const theme: unknown = new Proxy(function () {}, {
    get: (_target, property) => (property === Symbol.toPrimitive ? () => 0 : theme),
  });
  return { useTheme: () => theme };
});
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    children,
    title,
    subtitle,
  }: {
    visible: boolean;
    children: React.ReactNode;
    title: string;
    subtitle: string;
  }) =>
    visible ? (
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({ SectionLabel: () => null }));
jest.mock('@/components/TrackingMethodButton', () => ({
  TrackingMethodButton: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {title}
    </button>
  ),
}));

describe('AddFoodModal meal destination', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 11, 8));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses the clock and sends the selected chip to the handler', () => {
    const search = jest.fn();
    render(<AddFoodModal visible onClose={jest.fn()} onSearchFoodPress={search} />);
    expect(
      screen.getByRole('radio', { name: 'food.meals.breakfast' }).getAttribute('aria-checked')
    ).toBe('true');
    fireEvent.click(screen.getByText('food.meals.lunch'));
    fireEvent.click(screen.getByText('food.actions.searchFood'));
    expect(search).toHaveBeenCalledWith('lunch');
  });

  it('reseeds on reopening from the clock, not the last choice', () => {
    const { rerender } = render(<AddFoodModal visible onClose={jest.fn()} />);
    fireEvent.click(screen.getByText('food.meals.lunch'));
    rerender(<AddFoodModal visible={false} onClose={jest.fn()} />);
    jest.setSystemTime(new Date(2026, 11, 11, 18));
    rerender(<AddFoodModal visible onClose={jest.fn()} />);
    expect(
      screen.getByRole('radio', { name: 'food.meals.dinner' }).getAttribute('aria-checked')
    ).toBe('true');
  });

  it('preselects the meal the person started from, lets them change it, and reseeds on reopening', () => {
    const search = jest.fn();
    const { rerender } = render(
      <AddFoodModal
        visible
        onClose={jest.fn()}
        preselectedMealType="snack"
        onSearchFoodPress={search}
      />
    );
    expect(
      screen.getByRole('radio', { name: 'food.meals.snacks' }).getAttribute('aria-checked')
    ).toBe('true');
    fireEvent.click(screen.getByText('food.actions.searchFood'));
    expect(search).toHaveBeenLastCalledWith('snack');
    fireEvent.click(screen.getByText('food.meals.lunch'));
    fireEvent.click(screen.getByText('food.actions.searchFood'));
    expect(search).toHaveBeenLastCalledWith('lunch');
    rerender(
      <AddFoodModal
        visible={false}
        onClose={jest.fn()}
        preselectedMealType="dinner"
        onSearchFoodPress={search}
      />
    );
    rerender(
      <AddFoodModal
        visible
        onClose={jest.fn()}
        preselectedMealType="dinner"
        onSearchFoodPress={search}
      />
    );
    fireEvent.click(screen.getByText('food.actions.searchFood'));
    expect(search).toHaveBeenLastCalledWith('dinner');
  });

  it.each(['breakfast', 'lunch', 'dinner', 'snack'] as const)(
    'names the %s in the title and drops the chips when the meal is locked',
    (meal) => {
      const search = jest.fn();
      render(
        <AddFoodModal
          visible
          onClose={jest.fn()}
          preselectedMealType={meal}
          lockMealType
          onSearchFoodPress={search}
        />
      );
      expect(screen.queryByRole('radio')).toBeNull();
      expect(screen.getByRole('heading').textContent).toBe(
        `food.addFoodModal.titleForMeal.${meal}`
      );
      expect(screen.getByText('food.addFoodModal.subtitle')).toBeTruthy();
      fireEvent.click(screen.getByText('food.actions.searchFood'));
      expect(search).toHaveBeenCalledWith(meal);
    }
  );

  it('keeps the plain title for other and names the meal in the subtitle', () => {
    const search = jest.fn();
    render(
      <AddFoodModal
        visible
        onClose={jest.fn()}
        preselectedMealType="other"
        lockMealType
        onSearchFoodPress={search}
      />
    );
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('heading').textContent).toBe('food.addFoodModal.title');
    expect(screen.getByText('food.meals.addFoodTo')).toBeTruthy();
    fireEvent.click(screen.getByText('food.actions.searchFood'));
    expect(search).toHaveBeenCalledWith('other');
  });

  it('seeds the chip from a preselected meal without locking the chips', () => {
    const search = jest.fn();
    render(
      <AddFoodModal
        visible
        onClose={jest.fn()}
        preselectedMealType="dinner"
        onSearchFoodPress={search}
      />
    );
    expect(
      screen.getByRole('radio', { name: 'food.meals.dinner' }).getAttribute('aria-checked')
    ).toBe('true');
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByText('food.meals.lunch')).toBeTruthy();
    expect(screen.getByText('food.addFoodModal.subtitle')).toBeTruthy();
    fireEvent.click(screen.getByText('food.actions.searchFood'));
    expect(search).toHaveBeenCalledWith('dinner');
  });

  it('keeps the chips and the plain title when nothing preselected the meal, even if the lock is asked for', () => {
    render(<AddFoodModal visible onClose={jest.fn()} lockMealType />);
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('heading').textContent).toBe('food.addFoodModal.title');
    expect(screen.getByText('food.addFoodModal.subtitle')).toBeTruthy();
  });

  it('hides every method without its handler, including search and saved', () => {
    render(<AddFoodModal visible onClose={jest.fn()} hasSavedMeals />);
    for (const key of [
      'searchFood.title',
      'scanBarcode.title',
      'aiCamera.title',
      'externalLog.title',
      'createCustomFood',
      'trackCustomMeal',
      'quickTrackMeal',
      'trackFromSaved',
    ]) {
      expect(screen.queryByText(`food.addFoodModal.${key}`)).toBeNull();
    }
  });
});

it('only offers batches when the Food screen supplies an active batch handler', () => {
  const close = jest.fn();
  const open = jest.fn();
  const { rerender } = render(<AddFoodModal visible onClose={close} preselectedMealType="lunch" />);
  expect(screen.queryByText('meals.prep.logFromBatch')).toBeNull();
  rerender(
    <AddFoodModal visible onClose={close} preselectedMealType="lunch" onTrackFromPrepPress={open} />
  );
  fireEvent.click(screen.getByText('meals.prep.logFromBatch'));
  expect(open).toHaveBeenCalledWith('lunch');
  expect(close).toHaveBeenCalledTimes(1);
});

it('offers My meals when its shortcut is displaced and keeps the selected meal', () => {
  const close = jest.fn();
  const open = jest.fn();
  const { rerender } = render(<AddFoodModal visible onClose={close} preselectedMealType="lunch" />);
  expect(screen.queryByText('food.actions.myMeals')).toBeNull();
  rerender(
    <AddFoodModal visible onClose={close} preselectedMealType="lunch" onMyMealsPress={open} />
  );
  fireEvent.click(screen.getByText('food.actions.myMeals'));
  expect(open).toHaveBeenCalledWith('lunch');
  expect(close).toHaveBeenCalledTimes(1);
});

it('filters only visible shortcut methods from More options, not similar but distinct methods', () => {
  const close = jest.fn();
  const trackMeal = jest.fn();
  const props = {
    visible: true,
    onClose: close,
    onSearchFoodPress: jest.fn(),
    onScanBarcodePress: jest.fn(),
    onAiCameraPress: jest.fn(),
    onTrackCustomMealPress: trackMeal,
    onMyMealsPress: jest.fn(),
    onQuickTrackMealPress: jest.fn(),
    onOpenPlannerPress: jest.fn(),
    onTrackFromPrepPress: jest.fn(),
    onTrackFromSavedPress: jest.fn(),
    hasSavedMeals: true,
    onCreateCustomFoodPress: jest.fn(),
    onTrackWithExternalAiPress: jest.fn(),
  };
  const { rerender } = render(
    <AddFoodModal {...props} view={{ kind: 'more', shown: ['scan', 'search', 'myMeals'] }} />
  );
  expect(screen.getByRole('heading').textContent).toBe('food.addFoodModal.moreTrackingMethods');
  expect(screen.queryAllByTestId('highlighted-food-method')).toHaveLength(0);
  for (const key of [
    'food.actions.myMeals',
    'food.addFoodModal.scanBarcode.title',
    'food.addFoodModal.searchFood.title',
  ]) {
    expect(screen.queryByText(key)).toBeNull();
  }
  fireEvent.click(screen.getByText('food.meals.lunch'));
  fireEvent.click(screen.getByText('food.addFoodModal.trackCustomMeal'));
  expect(trackMeal).toHaveBeenCalledWith('lunch');
  expect(close).toHaveBeenCalledTimes(1);
  rerender(
    <AddFoodModal {...props} view={{ kind: 'more', shown: ['quick', 'planner', 'external'] }} />
  );
  for (const key of [
    'food.addFoodModal.quickTrackMeal',
    'meals.prep.planningTitle',
    'food.addFoodModal.externalLog.title',
  ]) {
    expect(screen.queryByText(key)).toBeNull();
  }
  expect(screen.getByText('food.addFoodModal.searchFood.title')).toBeTruthy();
  expect(screen.getByText('food.actions.myMeals')).toBeTruthy();
  // Every configurable ID maps to exactly one menu row, regardless of slot order.
  for (const excluded of FOOD_QUICK_ACTIONS) {
    rerender(<AddFoodModal {...props} view={{ kind: 'more', shown: [excluded] }} />);
    for (const method of FOOD_QUICK_ACTIONS) {
      const row = screen.queryByText(FOOD_QUICK_ACTION_OPTIONS[method].titleKey);
      if (method === excluded) {
        expect(row).toBeNull();
      } else {
        expect(row).toBeTruthy();
      }
    }
  }
  rerender(<AddFoodModal {...props} preselectedMealType="dinner" lockMealType />);
  expect(screen.getByRole('heading').textContent).toBe('food.addFoodModal.titleForMeal.dinner');
  expect(
    screen.getAllByTestId('highlighted-food-method').map((button) => button.textContent)
  ).toEqual(['food.actions.scanBarcode', 'food.actions.searchFood', 'food.actions.myMeals']);
  for (const key of [
    'food.actions.myMeals',
    'food.actions.scanBarcode',
    'food.actions.searchFood',
    'food.addFoodModal.quickTrackMeal',
    'meals.prep.planningTitle',
    'food.addFoodModal.externalLog.title',
  ]) {
    expect(screen.getByText(key)).toBeTruthy();
  }
  // Every configurable method can also be promoted, with no copy left in the list.
  for (let index = 0; index < FOOD_QUICK_ACTIONS.length; index += 1) {
    const chosen = [0, 1, 2].map(
      (offset) => FOOD_QUICK_ACTIONS[(index + offset) % FOOD_QUICK_ACTIONS.length]
    );
    mockFoodQuickActions = chosen.join(',');
    rerender(<AddFoodModal {...props} preselectedMealType="dinner" lockMealType />);
    expect(
      screen.getAllByTestId('highlighted-food-method').map((button) => button.textContent)
    ).toEqual(
      chosen.map(
        (method) =>
          FOOD_QUICK_ACTION_OPTIONS[method].buttonLabelKey ??
          FOOD_QUICK_ACTION_OPTIONS[method].titleKey
      )
    );
    for (const method of FOOD_QUICK_ACTIONS) {
      const option = FOOD_QUICK_ACTION_OPTIONS[method];
      const label = chosen.includes(method)
        ? (option.buttonLabelKey ?? option.titleKey)
        : option.titleKey;
      expect(screen.getAllByText(label)).toHaveLength(1);
      if (
        chosen.includes(method) &&
        option.buttonLabelKey &&
        option.buttonLabelKey !== option.titleKey
      ) {
        expect(screen.queryByText(option.titleKey)).toBeNull();
      }
    }
  }
});

it('keeps feature and hardware gating in More options even when no shortcuts were shown', () => {
  render(
    <AddFoodModal
      visible
      onClose={jest.fn()}
      view={{ kind: 'more', shown: [] }}
      isAiEnabled={false}
      onAiCameraPress={jest.fn()}
      onSearchFoodPress={jest.fn()}
      onTrackFromSavedPress={jest.fn()}
    />
  );
  expect(screen.getByRole('heading').textContent).toBe('food.addFoodModal.moreTrackingMethods');
  expect(screen.getByText('food.addFoodModal.searchFood.title')).toBeTruthy();
  expect(screen.queryByText('food.addFoodModal.aiCamera.title')).toBeNull();
  expect(screen.queryByText('food.addFoodModal.scanBarcode.title')).toBeNull();
  expect(screen.queryByText('food.addFoodModal.trackFromSaved')).toBeNull();
});

it('highlights configured available methods in order, sends the chosen meal, and does not duplicate rows', () => {
  mockFoodQuickActions = 'quick,scan,custom';
  const close = jest.fn();
  const quick = jest.fn();
  const custom = jest.fn();
  const search = jest.fn();
  const props = {
    visible: true,
    onClose: close,
    onQuickTrackMealPress: quick,
    onCreateCustomFoodPress: custom,
    onSearchFoodPress: search,
  };
  const { rerender } = render(<AddFoodModal {...props} />);
  expect(
    screen.getAllByTestId('highlighted-food-method').map((button) => button.textContent)
  ).toEqual(['food.addFoodModal.quickTrackMeal', 'food.addFoodModal.createCustomFood']);
  expect(screen.getAllByText('food.addFoodModal.quickTrackMeal')).toHaveLength(1);
  expect(screen.getAllByText('food.addFoodModal.createCustomFood')).toHaveLength(1);
  expect(screen.queryByText('food.actions.scanBarcode')).toBeNull();
  expect(screen.queryByText('food.addFoodModal.scanBarcode.title')).toBeNull();
  expect(screen.getByText('food.addFoodModal.searchFood.title')).toBeTruthy();
  fireEvent.click(screen.getByText('food.meals.lunch'));
  fireEvent.click(screen.getByText('food.addFoodModal.quickTrackMeal'));
  expect(quick).toHaveBeenCalledWith('lunch');
  expect(close).toHaveBeenCalledTimes(1);
  rerender(<AddFoodModal {...props} view={{ kind: 'more', shown: ['quick', 'custom'] }} />);
  expect(screen.queryAllByTestId('highlighted-food-method')).toHaveLength(0);
  expect(screen.queryByText('food.addFoodModal.quickTrackMeal')).toBeNull();
  expect(screen.queryByText('food.addFoodModal.createCustomFood')).toBeNull();
  expect(screen.getByText('food.addFoodModal.searchFood.title')).toBeTruthy();
});
