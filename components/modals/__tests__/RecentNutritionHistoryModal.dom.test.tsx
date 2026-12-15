/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import { RecentNutritionHistoryModal } from '@/components/modals/RecentNutritionHistoryModal';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useNutritionLogs', () => ({ useNutritionLogs: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/cards/FoodSearchItemCard', () => ({
  FoodSearchItemCard: ({ food }: { food: { id: string; name: string } }) => <p>{food.name}</p>,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US' },
  }),
}));

const mockUseNutritionLogs = useNutritionLogs as jest.Mock;

function foodsNamed(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    lastGramWeight: 100,
    food: {
      id: `food-${index}`,
      name: `Food ${index}`,
      brand: null,
      calories: 100,
      protein: 10,
      carbs: 10,
      fat: 5,
      fiber: 1,
      imageUrl: null,
    },
  }));
}

function mockRecent(recentFoods: ReturnType<typeof foodsNamed>, isLoading = false) {
  mockUseNutritionLogs.mockReturnValue({ recentFoods, isLoading, refresh: jest.fn() });
}

function lastInitialLimit(): number {
  const calls = mockUseNutritionLogs.mock.calls;

  return calls[calls.length - 1][0].initialLimit;
}

describe('RecentNutritionHistoryModal load more', () => {
  beforeEach(() => {
    mockUseNutritionLogs.mockReset();
  });

  it('starts with 50 foods and shows Load more when the list is full', () => {
    mockRecent(foodsNamed(50));

    render(<RecentNutritionHistoryModal visible onClose={jest.fn()} onFoodClick={jest.fn()} />);

    expect(lastInitialLimit()).toBe(50);
    expect(screen.getByRole('button', { name: 'common.loadMore' })).toBeTruthy();
  });

  it('hides Load more when fewer foods than the limit are loaded', () => {
    mockRecent(foodsNamed(12));

    render(<RecentNutritionHistoryModal visible onClose={jest.fn()} onFoodClick={jest.fn()} />);

    expect(screen.queryByRole('button', { name: 'common.loadMore' })).toBeNull();
  });

  it('asks the hook for 100 foods after Load more is pressed', () => {
    mockRecent(foodsNamed(50));

    render(<RecentNutritionHistoryModal visible onClose={jest.fn()} onFoodClick={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'common.loadMore' }));

    expect(lastInitialLimit()).toBe(100);
  });
});
