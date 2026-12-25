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
  NutritionService: { getRecentFoodRefs: jest.fn(), getRecentFoodEntries: jest.fn() },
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

const getRecentFoodRefs = NutritionService.getRecentFoodRefs as jest.Mock;
const getRecentFoodEntries = NutritionService.getRecentFoodEntries as jest.Mock;

function refsFor(count: number, first = 0) {
  return Array.from({ length: count }, (_, index) => ({
    foodId: `food-${first + index}`,
    logId: `log-${first + index}`,
  }));
}

function hydrate(refs: { foodId: string }[]) {
  return refs.map(({ foodId }) => {
    const index = foodId.slice('food-'.length);

    return {
      lastGramWeight: 100,
      food: {
        id: foodId,
        name: `Food ${index}`,
        brand: null,
        calories: 100,
        protein: 10,
        carbs: 10,
        fat: 5,
        fiber: 1,
        imageUrl: null,
      },
    };
  });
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
    getRecentFoodRefs.mockReset();
    getRecentFoodEntries.mockReset();
    getRecentFoodEntries.mockImplementation(async (refs) => hydrate(refs));
  });

  it('shows Load more only when there are more foods', async () => {
    getRecentFoodRefs.mockResolvedValue(refsFor(12));

    await openModal();

    expect(screen.getByText('Food 11')).toBeTruthy();
    expect(loadMoreButton()).toBeNull();
  });

  it('keeps the list on screen and hydrates only the next slice of refs', async () => {
    const refs = refsFor(70);
    let resolveNext: (value: ReturnType<typeof hydrate>) => void = () => undefined;
    getRecentFoodRefs.mockResolvedValue(refs);
    getRecentFoodEntries
      .mockImplementationOnce(async (page) => hydrate(page))
      .mockReturnValueOnce(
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
    expect(getRecentFoodEntries).toHaveBeenLastCalledWith(refs.slice(50, 100));

    await act(async () => {
      resolveNext(hydrate(refs.slice(50)));
    });

    expect(screen.getByText('Food 0')).toBe(firstRow);
    expect(screen.getByText('Food 69')).toBeTruthy();
    expect(getRecentFoodEntries).toHaveBeenCalledTimes(2);
    expect(getRecentFoodRefs).toHaveBeenCalledTimes(1);
    expect(loadMoreButton()).toBeNull();
  });

  it('hydrates the refs after the ones already shown when it loads a third page', async () => {
    const refs = refsFor(120);
    getRecentFoodRefs.mockResolvedValue(refs);

    await openModal();
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });

    expect(getRecentFoodEntries.mock.calls[2]?.[0]).toEqual(refs.slice(100, 150));
    expect(getRecentFoodRefs).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Food 109')).toBeTruthy();
  });

  it('shows a food once when a newer log moved it into the next page', async () => {
    getRecentFoodRefs.mockResolvedValue([...refsFor(50), ...refsFor(20, 49)]);

    await openModal();
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });

    expect(screen.getAllByText('Food 49')).toHaveLength(1);
  });

  it('starts over from the first page when opened again', async () => {
    const refs = refsFor(70);
    getRecentFoodRefs.mockResolvedValue(refs);

    const { setVisible } = await openModal();
    await act(async () => {
      fireEvent.click(loadMoreButton()!);
    });
    setVisible(false);
    setVisible(true);
    await act(async () => undefined);

    expect(screen.queryByText('Food 69')).toBeNull();
    expect(getRecentFoodRefs).toHaveBeenCalledTimes(2);
    expect(getRecentFoodEntries).toHaveBeenLastCalledWith(refs.slice(0, 50));
  });
});
