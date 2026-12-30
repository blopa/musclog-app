/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type Meal from '@/database/models/Meal';
import { withMealTotals } from '@/database/services/mealResolution';
import { useMealCards } from '@/hooks/useMealCards';

const mockUseTranslation = jest.fn();

jest.mock('react-i18next', () => ({ useTranslation: () => mockUseTranslation() }));

jest.mock('@/hooks/useFormatAppNumber', () => {
  const formatter = { formatRoundedDecimal: (value: number) => String(value) };
  return { useFormatAppNumber: () => formatter };
});

jest.mock('@/database/services/mealResolution', () => ({
  withMealTotals: jest.fn(),
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockWithMealTotals = withMealTotals as jest.MockedFunction<typeof withMealTotals>;

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function fakeMeal(id: string, name: string): Meal {
  return {
    id,
    name,
    description: undefined,
    isFavorite: false,
    imageUrl: undefined,
  } as unknown as Meal;
}

const TOTALS = { calories: 100, protein: 10, carbs: 5, fat: 2 };

function totalsFor(meals: Meal[]) {
  return meals.map((meal) => ({ meal, totals: TOTALS }));
}

describe('useMealCards', () => {
  const translation = { t: (key: string) => key };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseTranslation.mockReturnValue(translation);
    mockWithMealTotals.mockImplementation(async (meals: Meal[]) => totalsFor(meals) as never);
  });

  it('keeps the previous cards on screen but reports transforming while new meals arrive', async () => {
    const first = deferred<ReturnType<typeof totalsFor>>();
    mockWithMealTotals.mockImplementationOnce(async () => first.promise as never);
    const oldMeals = [fakeMeal('old', 'Old meal')];
    const newMeals = [fakeMeal('new', 'New meal')];

    const { result, rerender } = renderHook(
      ({ meals }: { meals: Meal[] }) => useMealCards(meals, false),
      { initialProps: { meals: oldMeals } }
    );
    await act(async () => {
      first.resolve(totalsFor(oldMeals));
    });
    await waitFor(() => expect(result.current.isTransforming).toBe(false));
    expect(result.current.mealCardsData.map((card) => card.id)).toEqual(['old']);

    rerender({ meals: newMeals });

    expect(result.current.isTransforming).toBe(true);
    expect(result.current.mealCardsData.map((card) => card.id)).toEqual(['old']);

    await waitFor(() => expect(result.current.isTransforming).toBe(false));
    expect(result.current.mealCardsData.map((card) => card.id)).toEqual(['new']);
  });

  it('keeps a newer transform when a slow earlier one finishes last', async () => {
    const slow = deferred<ReturnType<typeof totalsFor>>();
    const fast = deferred<ReturnType<typeof totalsFor>>();
    const oldMeals = [fakeMeal('old', 'Old meal')];
    const newMeals = [fakeMeal('new', 'New meal')];
    mockWithMealTotals.mockImplementation(
      async (meals: Meal[]) => (meals[0].id === 'old' ? slow.promise : fast.promise) as never
    );

    const { result, rerender } = renderHook(
      ({ meals }: { meals: Meal[] }) => useMealCards(meals, false),
      { initialProps: { meals: oldMeals } }
    );
    rerender({ meals: newMeals });

    await act(async () => {
      fast.resolve(totalsFor(newMeals));
    });
    await waitFor(() => expect(result.current.isTransforming).toBe(false));
    expect(result.current.mealCardsData.map((card) => card.id)).toEqual(['new']);

    await act(async () => {
      slow.resolve(totalsFor(oldMeals));
    });
    expect(result.current.mealCardsData.map((card) => card.id)).toEqual(['new']);
    expect(result.current.isTransforming).toBe(false);
  });

  it('relabels the cards for a language change without reading the meals again', async () => {
    const meals = [fakeMeal('a', 'Breakfast bowl')];
    const { result, rerender } = renderHook(
      ({ language }: { language: string }) => {
        mockUseTranslation.mockReturnValue({ t: (key: string) => `${language}:${key}` });

        return useMealCards(meals, false);
      },
      { initialProps: { language: 'en' } }
    );
    await waitFor(() => expect(result.current.isTransforming).toBe(false));
    mockWithMealTotals.mockClear();

    rerender({ language: 'de' });

    expect(result.current.isTransforming).toBe(false);
    expect(result.current.mealCardsData[0].tags).toContainEqual({
      id: 'breakfast',
      label: 'de:meals.tags.breakfast',
    });
    expect(mockWithMealTotals).not.toHaveBeenCalled();
  });

  it('reports not transforming once the cards for the current meals have settled', async () => {
    const meals = [fakeMeal('a', 'Breakfast bowl')];

    const { result } = renderHook(() => useMealCards(meals, false));

    expect(result.current.isTransforming).toBe(true);
    await waitFor(() => expect(result.current.isTransforming).toBe(false));
    expect(result.current.mealCardsData).toHaveLength(1);
    expect(result.current.mealCardsData[0]).toMatchObject({
      id: 'a',
      title: 'Breakfast bowl',
      calories: 100,
      tags: expect.arrayContaining([{ id: 'breakfast', label: 'meals.tags.breakfast' }]),
    });
  });

  it.each([
    ['Haferbrei mit Beeren', 'breakfast'],
    ['Petit-déjeuner salé', 'breakfast'],
    ['Café da manhã', 'breakfast'],
    ['Обед в офисе', 'lunch'],
    ['Insalata di riso', 'dinner'],
    ['Huevos revueltos', 'vegetarian'],
  ])('tags %s', async (name, tag) => {
    const meals = [fakeMeal('1', name)];
    const { result } = renderHook(() => useMealCards(meals, false));

    await waitFor(() => expect(result.current.mealCardsData).toHaveLength(1));
    expect(result.current.mealCardsData[0].tags.map(({ id }) => id)).toContain(tag);
  });

  it.each([
    'Egg and beef bowl',
    'Ham and eggs',
    'Huevos con chorizo',
    'Rührei mit Kochschinken',
    'Яичница с беконом',
    'Eggplant lasagna',
  ])('does not tag %s as vegetarian', async (name) => {
    const meals = [fakeMeal('1', name)];
    const { result } = renderHook(() => useMealCards(meals, false));

    await waitFor(() => expect(result.current.mealCardsData).toHaveLength(1));
    expect(result.current.mealCardsData[0].tags.map(({ id }) => id)).not.toContain('vegetarian');
  });
});
