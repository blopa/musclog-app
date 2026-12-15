/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type NutritionLog from '@/database/models/NutritionLog';
import { useResolvedDiaryLogs } from '@/hooks/useResolvedDiaryLogs';

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const NUTRIENTS = { calories: 100, protein: 1, carbs: 2, fat: 3, fiber: 0, alcohol: 0 };

function makeLog(
  id: string,
  getNutrients: () => Promise<typeof NUTRIENTS> = async () => NUTRIENTS
): NutritionLog {
  return {
    id,
    food: Promise.resolve({ id: `food-${id}`, name: `Food ${id}` }),
    getNutrients: jest.fn(getNutrients),
    getGramWeight: jest.fn(async () => 50),
    getDisplayName: jest.fn(async () => `Name ${id}`),
  } as unknown as NutritionLog;
}

describe('useResolvedDiaryLogs', () => {
  it('starts resolving and then returns one resolved entry per log', async () => {
    const log = makeLog('a');
    const { result } = renderHook(({ logs }) => useResolvedDiaryLogs(logs), {
      initialProps: { logs: [log] },
    });

    expect(result.current).toEqual({ resolvedLogs: [], isResolving: true });

    await waitFor(() => expect(result.current.isResolving).toBe(false));

    expect(result.current.resolvedLogs).toHaveLength(1);
    const [entry] = result.current.resolvedLogs;
    expect(entry.log).toBe(log);
    expect(entry.food).toEqual({ id: 'food-a', name: 'Food a' });
    expect(entry.nutrients).toEqual(NUTRIENTS);
    expect(entry.gramWeight).toBe(50);
    expect(entry.displayName).toBe('Name a');
  });

  it('never exposes stale entries or a settled flag for a new logs array', async () => {
    const logsA = [makeLog('a')];
    const logsB = [makeLog('b')];
    const renders: { logs: NutritionLog[]; isResolving: boolean; resolvedLogs: unknown[] }[] = [];

    const { result, rerender } = renderHook(
      ({ logs }) => {
        const resolved = useResolvedDiaryLogs(logs);
        renders.push({ logs, ...resolved });
        return resolved;
      },
      { initialProps: { logs: logsA } }
    );

    await waitFor(() => expect(result.current.isResolving).toBe(false));
    const countBeforeRerender = renders.length;

    rerender({ logs: logsB });

    const firstRenderForB = renders
      .slice(countBeforeRerender)
      .find((render) => render.logs === logsB);
    expect(firstRenderForB).toBeDefined();
    expect(firstRenderForB?.isResolving).toBe(true);
    expect(firstRenderForB?.resolvedLogs).toEqual([]);

    await waitFor(() => expect(result.current.isResolving).toBe(false));

    for (const logs of [logsA, logsB]) {
      const sequence = renders
        .filter((render) => render.logs === logs)
        .map((render) => render.isResolving);
      const firstSettled = sequence.indexOf(false);
      if (firstSettled >= 0) {
        expect(sequence.slice(firstSettled).every((value) => value === false)).toBe(true);
      }
    }
    expect(result.current.resolvedLogs.map((entry) => entry.log)).toEqual(logsB);
  });

  it('drops a superseded resolution that finishes after newer logs arrived', async () => {
    const pendingA = deferred<typeof NUTRIENTS>();
    const pendingB = deferred<typeof NUTRIENTS>();
    const logsA = [makeLog('a', () => pendingA.promise)];
    const logsB = [makeLog('b', () => pendingB.promise)];

    const { result, rerender } = renderHook(({ logs }) => useResolvedDiaryLogs(logs), {
      initialProps: { logs: logsA },
    });

    rerender({ logs: logsB });

    await act(async () => {
      pendingA.resolve({ ...NUTRIENTS, calories: 999 });
      await pendingA.promise;
    });

    expect(result.current.isResolving).toBe(true);
    expect(result.current.resolvedLogs).toEqual([]);

    await act(async () => {
      pendingB.resolve({ ...NUTRIENTS, calories: 200 });
    });

    await waitFor(() => expect(result.current.isResolving).toBe(false));
    expect(result.current.resolvedLogs).toHaveLength(1);
    expect(result.current.resolvedLogs[0].log).toBe(logsB[0]);
    expect(result.current.resolvedLogs[0].nutrients.calories).toBe(200);
  });

  it('settles with no entries when a log fails to resolve', async () => {
    const failing = [makeLog('a', async () => Promise.reject(new Error('db down')))];

    const { result } = renderHook(({ logs }) => useResolvedDiaryLogs(logs), {
      initialProps: { logs: failing },
    });

    await waitFor(() => expect(result.current.isResolving).toBe(false));
    expect(result.current.resolvedLogs).toEqual([]);
  });

  it('does not resolve again when rerendered with the same logs array', async () => {
    const log = makeLog('a');
    const logs = [log];

    const { result, rerender } = renderHook(({ logs }) => useResolvedDiaryLogs(logs), {
      initialProps: { logs },
    });

    await waitFor(() => expect(result.current.isResolving).toBe(false));

    rerender({ logs });
    rerender({ logs });

    expect(result.current.isResolving).toBe(false);
    expect(log.getNutrients).toHaveBeenCalledTimes(1);
  });

  it('settles to an empty result for an empty logs array', async () => {
    const { result } = renderHook(({ logs }) => useResolvedDiaryLogs(logs), {
      initialProps: { logs: [] as NutritionLog[] },
    });

    await waitFor(() => expect(result.current.isResolving).toBe(false));
    expect(result.current.resolvedLogs).toEqual([]);
  });
});
