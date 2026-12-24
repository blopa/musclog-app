/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, screen } from '@testing-library/react';

import { RecentNutritionHistoryModal } from '@/components/modals/RecentNutritionHistoryModal';
import { NutritionService } from '@/database/services/NutritionService';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getRecentFoodsPage: jest.fn() },
}));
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

const getRecentFoodsPage = NutritionService.getRecentFoodsPage as jest.Mock;

function foodsNamed(count: number, first = 0) {
  return Array.from({ length: count }, (_, index) => ({
    lastGramWeight: 100,
    food: {
      id: `food-${first + index}`,
      name: `Food ${first + index}`,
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

function page(count: number, hasMore: boolean, first = 0) {
  return { items: foodsNamed(count, first), rowCount: count, hasMore };
}

const loadMoreButton = () => screen.queryByRole('button', { name: 'common.loadMore' });

async function openModal() {
  const element = (visible: boolean) => (
    <RecentNutritionHistoryModal visible={visible} onClose={jest.fn()} onFoodClick={jest.fn()} />
  );
  const view = render(element(true));
  await act(async () => undefined);

  return { setVisible: (visible: boolean) => view.rerender(element(visible)) };
}

describe('RecentNutritionHistoryModal load more', () => {
  beforeEach(() => {
    getRecentFoodsPage.mockReset();
  });

  it('shows Load more only when there are more foods', async () => {
    getRecentFoodsPage.mockResolvedValue(page(12, false));

    await openModal();

    expect(screen.getByText('Food 11')).toBeTruthy();
    expect(loadMoreButton()).toBeNull();
  });

  it('keeps the list on screen and fetches only the next page', async () => {
    let resolveNext: (value: ReturnType<typeof page>) => void = () => undefined;
    getRecentFoodsPage.mockResolvedValueOnce(page(50, true)).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNext = resolve;
      })
    );

    await openModal();
    const firstRow = screen.getByText('Food 0');
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });

    expect(screen.getByText('Food 0')).toBe(firstRow);
    expect(screen.getByRole('button', { name: 'common.loading' })).toHaveProperty('disabled', true);
    expect(getRecentFoodsPage).toHaveBeenLastCalledWith(50, 50, undefined, undefined);

    await act(async () => {
      resolveNext(page(20, false, 50));
    });

    expect(screen.getByText('Food 0')).toBe(firstRow);
    expect(screen.getByText('Food 69')).toBeTruthy();
    expect(getRecentFoodsPage).toHaveBeenCalledTimes(2);
    expect(loadMoreButton()).toBeNull();
  });

  it('asks for the rows after the ones already read when it loads a third page', async () => {
    getRecentFoodsPage
      .mockResolvedValueOnce(page(50, true))
      .mockResolvedValueOnce(page(50, true, 50))
      .mockResolvedValueOnce(page(10, false, 100));

    await openModal();
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });

    expect(getRecentFoodsPage.mock.calls[2]?.[0]).toBe(100);
    expect(screen.getByText('Food 109')).toBeTruthy();
  });

  it('shows a food once when a newer log moved it into the next page', async () => {
    getRecentFoodsPage
      .mockResolvedValueOnce(page(50, true))
      .mockResolvedValueOnce(page(20, false, 49));

    await openModal();
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });

    expect(screen.getAllByText('Food 49')).toHaveLength(1);
  });

  it('starts over from the first page when opened again', async () => {
    getRecentFoodsPage
      .mockResolvedValueOnce(page(50, true))
      .mockResolvedValueOnce(page(20, false, 50))
      .mockResolvedValueOnce(page(50, true));

    const { setVisible } = await openModal();
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });
    setVisible(false);
    setVisible(true);
    await act(async () => undefined);

    expect(screen.queryByText('Food 69')).toBeNull();
    expect(getRecentFoodsPage).toHaveBeenLastCalledWith(0, 50, undefined, undefined);
  });
});
