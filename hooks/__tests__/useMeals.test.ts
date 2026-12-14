/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { MealService } from '@/database/services/MealService';
import { useMeals, type UseMealsParams, type UseMealsResultBasic } from '@/hooks/useMeals';

let mockMealsChanged: () => void = () => {};

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn(),
    eq: jest.fn(),
    or: jest.fn(),
    sortBy: jest.fn(),
    asc: 'asc',
    desc: 'desc',
  },
}));
jest.mock('@/database', () => ({
  database: {
    get: () => ({
      query: () => ({
        observeWithColumns: () => ({
          subscribe: ({ next }: { next: () => void }) => {
            mockMealsChanged = next;

            return { unsubscribe: jest.fn() };
          },
        }),
      }),
    }),
  },
}));
jest.mock('@/database/models/Meal', () => ({}));
jest.mock('@/database/models/MealFood', () => ({}));
jest.mock('@/database/services/mealResolution', () => ({ withMealTotals: jest.fn() }));
jest.mock('@/database/services/MealService', () => ({
  MealService: { getAllMeals: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getAllMeals = MealService.getAllMeals as jest.Mock;

function renderMeals(initialProps: UseMealsParams) {
  const loadingSeen: boolean[] = [];
  const hook = renderHook(
    (props: UseMealsParams) => {
      const value = useMeals(props) as UseMealsResultBasic;
      loadingSeen.push(value.isLoading);

      return value;
    },
    { initialProps }
  );

  return { ...hook, loadingSeen };
}

async function loadTwoPages(result: { current: UseMealsResultBasic }) {
  await waitFor(() => expect(result.current.meals).toHaveLength(10));
  await act(() => result.current.loadMore());
  await waitFor(() => expect(result.current.meals).toHaveLength(20));
}

beforeEach(() => {
  getAllMeals.mockImplementation(
    () =>
      new Promise((resolve) =>
        setTimeout(() => resolve(Array.from({ length: 25 }, (_, i) => ({ id: `m${i}` }))), 5)
      )
  );
});

it('keeps the loaded pages on screen while it re-reads a changed meal', async () => {
  const { result } = renderMeals({ initialLimit: 10, batchSize: 10 });
  await loadTwoPages(result);
  const calls = getAllMeals.mock.calls.length;

  act(() => mockMealsChanged());
  expect(result.current.isLoading).toBe(false);
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

  expect(getAllMeals.mock.calls.length).toBeGreaterThan(calls);
  expect(result.current.meals).toHaveLength(20);
  expect(result.current.hasMore).toBe(true);

  await act(() => result.current.loadMore());
  expect(result.current.meals).toHaveLength(25);
  expect(result.current.hasMore).toBe(false);
});

it.each([
  ['the list shows another scope', [{ scope: 'archived' as const }]],
  ['the list is closed and opened again', [{ visible: false }, { visible: true }]],
])('starts over from the first page when %s', async (_name, changes) => {
  const initial = { initialLimit: 10, batchSize: 10 };
  const { result, rerender, loadingSeen } = renderMeals(initial);
  await loadTwoPages(result);
  loadingSeen.length = 0;

  for (const change of changes) {
    rerender({ ...initial, ...change });
  }

  await waitFor(() => expect(result.current.meals).toHaveLength(10));
  expect(loadingSeen).toContain(true);
});
