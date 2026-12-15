/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { BehaviorSubject } from 'rxjs';

import { database } from '@/database';
import { NutritionService } from '@/database/services/NutritionService';
import { useNutritionLogs, type UseNutritionLogsParams } from '@/hooks/useNutritionLogs';
import { handleError } from '@/utils/handleError';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => value),
    gte: jest.fn((value: unknown) => ({ gte: value })),
    lt: jest.fn((value: unknown) => ({ lt: value })),
  },
}));

jest.mock('@/database', () => ({ database: { get: jest.fn() } }));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    getNutritionLogsForDate: jest.fn(),
    getDailyNutrients: jest.fn(),
    getNutritionLogsForDateRange: jest.fn(),
    getRangeNutrients: jest.fn(),
    getRecentFoods: jest.fn(),
    getRecentNutritionLogs: jest.fn(),
  },
}));

const service = NutritionService as unknown as Record<string, jest.Mock>;

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const DAY_A = new Date(2026, 11, 14);
const DAY_B = new Date(2026, 11, 15);

function makeLog(id: string, dayOffset = 0) {
  const date = new Date(2026, 11, 14 + dayOffset, 12).getTime();
  return { id, date, createdAt: date };
}

const LOGS_A = [makeLog('a1'), makeLog('a2')];
const LOGS_B = [makeLog('b1', 1)];

const NUTRIENTS = {
  calories: 100,
  protein: 1,
  carbs: 2,
  fat: 3,
  fiber: 0,
  alcohol: 0,
  byMealType: {},
};

function mockTable(liveLogCount = 7) {
  const changes = new BehaviorSubject<unknown[]>([]);
  const query = {
    extend: jest.fn(() => query),
    fetchCount: jest.fn(async () => liveLogCount),
    observe: jest.fn(() => ({ subscribe: (observer: any) => changes.subscribe(observer) })),
  };
  (database.get as jest.Mock).mockReturnValue({ query: jest.fn(() => query) });

  return { changes, query };
}

function logsForDay(date: Date) {
  return date.getTime() === DAY_A.getTime() ? LOGS_A : LOGS_B;
}

type DailyProps = UseNutritionLogsParams & { mode: 'daily'; date: Date };

type Render = { date?: Date; isLoading: boolean; logIds: string[] };

function setup(initialProps: UseNutritionLogsParams) {
  const renders: Render[] = [];
  const hook = renderHook(
    (props: UseNutritionLogsParams) => {
      const result = useNutritionLogs(props as DailyProps);
      renders.push({
        date: props.date,
        isLoading: result.isLoading,
        logIds: result.logs.map((log) => log.id),
      });
      return result;
    },
    { initialProps }
  );

  return { ...hook, renders };
}

async function refreshAndWait(result: { current: { refresh: () => Promise<void> } }) {
  let refreshing!: Promise<void>;
  act(() => {
    refreshing = result.current.refresh();
  });
  await act(async () => {
    await refreshing;
  });
}

describe('useNutritionLogs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    service.getNutritionLogsForDate.mockImplementation(async (date: Date) => logsForDay(date));
    service.getDailyNutrients.mockResolvedValue(NUTRIENTS);
    mockTable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('starts loading and then settles the day with its nutrients and total count', async () => {
    const { result } = setup({ mode: 'daily', date: DAY_A });

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.logs.map((log) => log.id).sort()).toEqual(['a1', 'a2']);
    expect(result.current.totalCount).toBe(7);
  });

  it('never reports a loaded state for a date whose logs it has not read', async () => {
    const { result, rerender, renders } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const before = renders.length;

    rerender({ mode: 'daily', date: DAY_B });

    const firstForB = renders.slice(before).find((render) => render.date === DAY_B);
    expect(firstForB?.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);

    for (const render of renders) {
      if (render.date === DAY_B && !render.isLoading) {
        expect(render.logIds).toEqual(['b1']);
      }
    }
  });

  it('drops a superseded load that finishes after a newer one and does not stay loading', async () => {
    const pendingA = deferred<typeof LOGS_A>();
    service.getNutritionLogsForDate.mockImplementation((date: Date) =>
      date.getTime() === DAY_A.getTime() ? pendingA.promise : Promise.resolve(LOGS_B)
    );

    const { result, rerender } = setup({ mode: 'daily', date: DAY_A });
    rerender({ mode: 'daily', date: DAY_B });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      pendingA.resolve(LOGS_A);
      await pendingA.promise;
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);
  });

  it('keeps reporting loading while a refresh reloads the same day', async () => {
    const { result } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const reload = deferred<typeof LOGS_B>();
    service.getNutritionLogsForDate.mockImplementation(() => reload.promise);

    let refreshing!: Promise<void>;
    act(() => {
      refreshing = result.current.refresh();
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.logs.map((log) => log.id).sort()).toEqual(['a1', 'a2']);

    await act(async () => {
      reload.resolve(LOGS_B);
      await refreshing;
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);
  });

  it('resolves refresh only after the reload has landed', async () => {
    const { result } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    service.getNutritionLogsForDate.mockResolvedValue(LOGS_B);

    await refreshAndWait(result);

    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);
  });

  it('lets a refresh requested during the first load supersede it', async () => {
    const first = deferred<typeof LOGS_A>();
    service.getNutritionLogsForDate.mockImplementationOnce(() => first.promise);
    service.getNutritionLogsForDate.mockResolvedValue(LOGS_B);
    const { result } = setup({ mode: 'daily', date: DAY_A });

    await refreshAndWait(result);
    expect(service.getNutritionLogsForDate).toHaveBeenCalledTimes(2);
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);

    await act(async () => {
      first.resolve(LOGS_A);
      await first.promise;
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);
  });

  it('reads the day once: the observer announcing the current rows is not a change', async () => {
    const { result } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(service.getNutritionLogsForDate).toHaveBeenCalledTimes(1);
  });

  it('reloads and reports loading when the observed table changes', async () => {
    const { changes } = mockTable();
    const { result } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const reload = deferred<typeof LOGS_B>();
    service.getNutritionLogsForDate.mockImplementation(() => reload.promise);

    act(() => {
      changes.next([]);
    });
    await waitFor(() => expect(result.current.isLoading).toBe(true));

    await act(async () => {
      reload.resolve(LOGS_B);
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);
  });

  it('keeps its data and stays quiet when hidden, and reports loading the moment it is shown again', async () => {
    const { result, rerender, renders } = setup({ mode: 'daily', date: DAY_A, visible: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ mode: 'daily', date: DAY_A, visible: false });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.logs).toHaveLength(2);

    const before = renders.length;
    rerender({ mode: 'daily', date: DAY_A, visible: true });
    expect(renders[before].isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('reads nothing and reports nothing while hidden from the start', () => {
    const { result } = setup({ mode: 'daily', date: DAY_A, visible: false });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.logs).toEqual([]);
    expect(service.getNutritionLogsForDate).not.toHaveBeenCalled();
  });

  it('settles with no logs and reports the failure when the read fails', async () => {
    const error = new Error('db down');
    service.getNutritionLogsForDate.mockRejectedValue(error);

    const { result } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.logs).toEqual([]);
    expect(handleError).toHaveBeenCalledWith(error, 'useNutritionLogs.loadLogs', {
      showSnackbar: false,
    });
  });

  it('settles a failed read with an empty day, nutrients and count included', async () => {
    const { result, rerender } = setup({ mode: 'daily', date: DAY_A });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.dailyNutrients.calories).toBe(100);

    service.getNutritionLogsForDate.mockRejectedValue(new Error('db down'));
    rerender({ mode: 'daily', date: DAY_B });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.logs).toEqual([]);
    expect(result.current.dailyNutrients.calories).toBe(0);
    expect(result.current.totalCount).toBe(0);
  });

  it('reads a range with its nutrients', async () => {
    service.getNutritionLogsForDateRange.mockResolvedValue(LOGS_B);
    service.getRangeNutrients.mockResolvedValue({ calories: 5 });

    const { result } = renderHook(() =>
      useNutritionLogs({ mode: 'range', startDate: DAY_A, endDate: DAY_B })
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(service.getNutritionLogsForDateRange).toHaveBeenCalledWith(DAY_A, DAY_B);
    expect(result.current.logs.map((log) => log.id)).toEqual(['b1']);
    expect(result.current.rangeNutrients).toEqual({ calories: 5 });
  });

  it('reads recent foods up to the limit for a meal type', async () => {
    service.getRecentFoods.mockResolvedValue([{ food: { id: 'f1' }, lastGramWeight: 10 }]);

    const { result } = renderHook(() =>
      useNutritionLogs({ mode: 'recent', mealType: 'lunch', initialLimit: 5 })
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(service.getRecentFoods).toHaveBeenCalledWith(5, undefined, 'lunch');
    expect(result.current.recentFoods).toHaveLength(1);
  });
});
