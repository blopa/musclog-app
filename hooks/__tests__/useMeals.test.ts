/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { MealService } from '@/database/services/MealService';
import { useMeals, type UseMealsParams, type UseMealsResultBasic } from '@/hooks/useMeals';
import { handleError } from '@/utils/handleError';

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
  MealService: { getAllMeals: jest.fn(), searchMeals: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getAllMeals = MealService.getAllMeals as jest.Mock;
const searchMeals = MealService.searchMeals as jest.Mock;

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
  const { result, loadingSeen } = renderMeals({ initialLimit: 10, batchSize: 10 });
  await loadTwoPages(result);
  const calls = getAllMeals.mock.calls.length;

  const loadingBefore = loadingSeen.length;
  act(() => mockMealsChanged());
  expect(result.current.isLoading).toBe(false);
  await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

  expect(getAllMeals.mock.calls.length).toBeGreaterThan(calls);
  expect(loadingSeen.slice(loadingBefore)).not.toContain(true);
  expect(result.current.meals).toHaveLength(20);
  expect(result.current.hasMore).toBe(true);

  await act(() => result.current.loadMore());
  expect(result.current.meals).toHaveLength(25);
  expect(result.current.hasMore).toBe(false);
});

it('ends loading with an empty list when the load fails', async () => {
  getAllMeals.mockRejectedValueOnce(new Error('database closed'));
  const { result } = renderMeals({ initialLimit: 10, batchSize: 10 });

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.meals).toHaveLength(0);
  expect(result.current.hasMore).toBe(false);
  expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'useMeals.loadMeals');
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

it('pages through the loaded list without fetching it again', async () => {
  const { result } = renderMeals({ initialLimit: 10, batchSize: 10 });
  await loadTwoPages(result);
  const calls = getAllMeals.mock.calls.length;

  await act(() => result.current.loadMore());

  expect(result.current.meals).toHaveLength(25);
  expect(getAllMeals.mock.calls.length).toBe(calls);
});

it('hands back the same array until the list changes', async () => {
  const { result, rerender } = renderMeals({ initialLimit: 10 });
  await waitFor(() => expect(result.current.meals).toHaveLength(10));
  const meals = result.current.meals;

  rerender({ initialLimit: 10 });

  expect(result.current.meals).toBe(meals);
});

it('ignores an older search that answers after a newer one', async () => {
  const answers: ((meals: { id: string }[]) => void)[] = [];
  searchMeals.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  const { result, rerender } = renderMeals({ mode: 'search', searchTerm: 'o' });
  rerender({ mode: 'search', searchTerm: 'oat' });

  await act(async () => answers[answers.length - 1]([{ id: 'oats' }]));
  await act(async () => answers[0]([{ id: 'old' }]));

  expect(result.current.meals).toEqual([{ id: 'oats' }]);
  expect(result.current.isLoading).toBe(false);
});

it('advances only one page when loadMore is called twice synchronously in the same frame', async () => {
  const { result } = renderMeals({ initialLimit: 5, batchSize: 5 });
  await waitFor(() => expect(result.current.meals).toHaveLength(5));

  await act(async () => {
    await Promise.all([result.current.loadMore(), result.current.loadMore()]);
  });

  expect(result.current.meals).toHaveLength(10);
  expect(result.current.hasMore).toBe(true);
});

it('ignores loadMore while a filter change is still loading', async () => {
  const archivedLoad: ((meals: { id: string }[]) => void)[] = [];
  const { result, rerender } = renderMeals({ initialLimit: 5, batchSize: 5, scope: 'active' });
  await waitFor(() => expect(result.current.meals).toHaveLength(5));

  getAllMeals.mockImplementationOnce(() => new Promise((resolve) => archivedLoad.push(resolve)));
  rerender({ initialLimit: 5, batchSize: 5, scope: 'archived' });
  expect(result.current.isLoading).toBe(true);

  await act(async () => {
    await result.current.loadMore();
  });

  await act(async () => {
    archivedLoad[0](Array.from({ length: 12 }, (_, i) => ({ id: `arch-${i}` })));
  });

  expect(result.current.meals.map((m) => m.id)).toEqual([
    'arch-0',
    'arch-1',
    'arch-2',
    'arch-3',
    'arch-4',
  ]);
});
