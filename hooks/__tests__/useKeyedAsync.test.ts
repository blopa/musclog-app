/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { handleError } from '@/utils/handleError';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const INITIAL = 'initial';

type Render = { input: string; value: string; isLoading: boolean };

function setup(load: (input: string) => Promise<string>, initialProps: Props) {
  const renders: Render[] = [];
  const hook = renderHook(
    ({ input, enabled, keepPrevious }: Props) => {
      const result = useKeyedAsync(input, load, INITIAL, {
        scope: 'test.scope',
        enabled,
        keepPrevious,
      });
      renders.push({ input, ...result });
      return result;
    },
    { initialProps }
  );
  return { ...hook, renders };
}

type Props = { input: string; enabled?: boolean; keepPrevious?: boolean };

describe('useKeyedAsync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('starts loading with the initial value and then settles', async () => {
    const { result } = setup(async (input) => `loaded ${input}`, { input: 'a' });

    expect(result.current).toEqual({ value: INITIAL, isLoading: true });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('loaded a');
  });

  it('never reports a settled flag or a value for an input it did not load', async () => {
    const { result, rerender, renders } = setup(async (input) => `loaded ${input}`, {
      input: 'a',
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const before = renders.length;

    rerender({ input: 'b' });

    const firstForB = renders.slice(before).find((render) => render.input === 'b');
    expect(firstForB).toEqual({ input: 'b', value: INITIAL, isLoading: true });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('loaded b');

    for (const render of renders) {
      if (!render.isLoading) {
        expect(render.value).toBe(`loaded ${render.input}`);
      }
    }
  });

  it('drops a superseded load that finishes after a newer input arrived', async () => {
    const pending = { a: deferred<string>(), b: deferred<string>() };
    const { result, rerender } = setup((input) => pending[input as 'a' | 'b'].promise, {
      input: 'a',
    });

    rerender({ input: 'b' });

    await act(async () => {
      pending.a.resolve('late a');
      await pending.a.promise;
    });
    expect(result.current).toEqual({ value: INITIAL, isLoading: true });

    await act(async () => {
      pending.b.resolve('b');
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('b');
  });

  it('does not load again for the same input', async () => {
    const load = jest.fn(async (input: string) => `loaded ${input}`);
    const { result, rerender } = setup(load, { input: 'a' });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ input: 'a' });
    rerender({ input: 'a' });

    expect(load).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading).toBe(false);
  });

  it('settles with the initial value and reports the failure under its scope', async () => {
    const error = new Error('db down');
    const { result } = setup(() => Promise.reject(error), { input: 'a' });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.value).toBe(INITIAL);
    expect(handleError).toHaveBeenCalledWith(error, 'test.scope', { showSnackbar: false });
  });

  it('loads nothing while disabled and treats a re-enable as unsettled', async () => {
    const load = jest.fn(async (input: string) => `loaded ${input}`);
    const { result, rerender } = setup(load, { input: 'a', enabled: false });

    expect(result.current).toEqual({ value: INITIAL, isLoading: false });
    expect(load).not.toHaveBeenCalled();

    rerender({ input: 'a', enabled: true });
    expect(result.current).toEqual({ value: INITIAL, isLoading: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('loaded a');

    rerender({ input: 'a', enabled: false });
    expect(result.current.isLoading).toBe(false);

    rerender({ input: 'a', enabled: true });
    expect(result.current).toEqual({ value: INITIAL, isLoading: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('uses the latest load function without reloading', async () => {
    let suffix = 'one';
    const { result, rerender } = setup(async (input) => `${input} ${suffix}`, { input: 'a' });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    suffix = 'two';
    rerender({ input: 'a' });
    expect(result.current.value).toBe('a one');

    rerender({ input: 'b' });
    await waitFor(() => expect(result.current.value).toBe('b two'));
  });

  it('keeps showing the previous value while a new input loads when asked to', async () => {
    const pending = deferred<string>();
    const { result, rerender } = setup(
      (input) => (input === 'a' ? Promise.resolve('loaded a') : pending.promise),
      { input: 'a', keepPrevious: true }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ input: 'b', keepPrevious: true });
    expect(result.current).toEqual({ value: 'loaded a', isLoading: true });

    await act(async () => {
      pending.resolve('loaded b');
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('loaded b');
  });

  it('drops the kept value when it is disabled and enabled again', async () => {
    const { result, rerender } = setup(async (input) => `loaded ${input}`, {
      input: 'a',
      keepPrevious: true,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ input: 'a', enabled: false, keepPrevious: true });
    expect(result.current).toEqual({ value: INITIAL, isLoading: false });
  });
});
