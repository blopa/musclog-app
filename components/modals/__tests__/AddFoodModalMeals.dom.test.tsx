import { fireEvent, render, screen } from '@testing-library/react';

import { AddFoodModal } from '@/components/modals/AddFoodModal';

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
    subtitle,
  }: {
    visible: boolean;
    children: React.ReactNode;
    subtitle: string;
  }) =>
    visible ? (
      <div>
        {subtitle}
        {children}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
  }) => (
    <button type="button" aria-checked={selected} role="radio" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/SectionLabel', () => ({ SectionLabel: () => null }));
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
    fireEvent.click(screen.getByText('food.addFoodModal.searchFood.title'));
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
    fireEvent.click(screen.getByText('food.addFoodModal.searchFood.title'));
    expect(search).toHaveBeenLastCalledWith('snack');
    fireEvent.click(screen.getByText('food.meals.lunch'));
    fireEvent.click(screen.getByText('food.addFoodModal.searchFood.title'));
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
    fireEvent.click(screen.getByText('food.addFoodModal.searchFood.title'));
    expect(search).toHaveBeenLastCalledWith('dinner');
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
