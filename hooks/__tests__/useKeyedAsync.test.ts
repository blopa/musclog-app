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

type Props = { input: string | null };

type Render = { input: string | null; value: string; isLoading: boolean };

function setup(
  load: (input: string) => Promise<string>,
  initialProps: Props,
  onError?: (error: unknown, input: string) => string
) {
  const renders: Render[] = [];
  const hook = renderHook(
    ({ input }: Props) => {
      const result = useKeyedAsync(input, load, INITIAL, { scope: 'test.scope', onError });
      renders.push({ input, value: result.value, isLoading: result.isLoading });
      return result;
    },
    { initialProps }
  );
  return { ...hook, renders };
}

function shown(result: { current: { value: string; isLoading: boolean } }) {
  return { value: result.current.value, isLoading: result.current.isLoading };
}

function shownPrevious(result: { current: { previous: string; isLoading: boolean } }) {
  return { previous: result.current.previous, isLoading: result.current.isLoading };
}

async function reloadAndWait(result: { current: { reload: () => Promise<void> } }) {
  let reloading!: Promise<void>;
  act(() => {
    reloading = result.current.reload();
  });
  await act(async () => {
    await reloading;
  });
}

describe('useKeyedAsync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('starts loading with the initial value and then settles', async () => {
    const { result } = setup(async (input) => `loaded ${input}`, { input: 'a' });

    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });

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
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });

    await act(async () => {
      pending.b.resolve('b');
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('b');
  });

  it('treats a return to the same input as a new load generation', async () => {
    const secondA = deferred<string>();
    const pendingB = deferred<string>();
    let aCalls = 0;
    const { result, rerender } = setup(
      (input) => {
        if (input === 'b') {
          return pendingB.promise;
        }

        return aCalls++ === 0 ? Promise.resolve('first a') : secondA.promise;
      },
      { input: 'a' }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    rerender({ input: 'b' });
    rerender({ input: 'a' });

    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
    expect(shownPrevious(result)).toEqual({ previous: 'first a', isLoading: true });

    await act(async () => {
      pendingB.resolve('superseded b');
      await pendingB.promise;
    });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
    expect(shownPrevious(result)).toEqual({ previous: 'first a', isLoading: true });

    await act(async () => {
      secondA.resolve('second a');
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('second a');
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
    expect(result.current.failed).toBe(true);
    expect(handleError).toHaveBeenCalledWith(error, 'test.scope', { showSnackbar: false });
  });

  it('is not failed while loading, after a success, or once a retry succeeds', async () => {
    const load = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValue('loaded');
    const { result } = setup(load, { input: 'a' });
    expect(result.current.failed).toBe(false);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.failed).toBe(true);

    await reloadAndWait(result);

    expect(result.current.value).toBe('loaded');
    expect(result.current.failed).toBe(false);
  });

  it('settles a failure with what onError makes of it for that input', async () => {
    const error = new Error('db down');
    const onError = jest.fn((failure: unknown, input: string) => `failed ${input}`);
    const { result } = setup(() => Promise.reject(error), { input: 'a' }, onError);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.value).toBe('failed a');
    expect(onError).toHaveBeenCalledWith(error, 'a');
    expect(handleError).toHaveBeenCalledWith(error, 'test.scope', { showSnackbar: false });
  });

  it('loads nothing while the input is null and treats a re-enable as unsettled', async () => {
    const load = jest.fn(async (input: string) => `loaded ${input}`);
    const { result, rerender } = setup(load, { input: null });

    expect(shown(result)).toEqual({ value: INITIAL, isLoading: false });
    expect(load).not.toHaveBeenCalled();

    rerender({ input: 'a' });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('loaded a');

    rerender({ input: null });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: false });

    rerender({ input: 'a' });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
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

  it('offers the previous result while a new input loads and never mistakes it for the value', async () => {
    const pending = deferred<string>();
    const { result, rerender } = setup(
      (input) => (input === 'a' ? Promise.resolve('loaded a') : pending.promise),
      { input: 'a' }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.previous).toBe('loaded a');

    rerender({ input: 'b' });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
    expect(shownPrevious(result)).toEqual({ previous: 'loaded a', isLoading: true });

    await act(async () => {
      pending.resolve('loaded b');
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('loaded b');
    expect(result.current.previous).toBe('loaded b');
  });

  it('starts with the initial value as its previous one', () => {
    const { result } = setup(() => new Promise<string>(() => undefined), { input: 'a' });

    expect(shownPrevious(result)).toEqual({ previous: INITIAL, isLoading: true });
  });

  it('keeps the previous value while disabled and loads again, unsettled, when enabled', async () => {
    const pending = deferred<string>();
    let calls = 0;
    const { result, rerender } = setup(
      async (input) => {
        calls += 1;
        return calls === 1 ? `loaded ${input}` : pending.promise;
      },
      { input: 'a' }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ input: null });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: false });
    expect(shownPrevious(result)).toEqual({ previous: 'loaded a', isLoading: false });

    rerender({ input: 'a' });
    expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
    expect(shownPrevious(result)).toEqual({ previous: 'loaded a', isLoading: true });

    await act(async () => {
      pending.resolve('again a');
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.value).toBe('again a');
  });

  describe('reload', () => {
    it('loads the same input again, reports loading and resolves once it has landed', async () => {
      let version = 1;
      const pending = deferred<string>();
      const { result } = setup(
        (input) => (version === 1 ? Promise.resolve(`v1 ${input}`) : pending.promise),
        { input: 'a' }
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      version = 2;
      let landed = false;
      let reloading!: Promise<void>;
      act(() => {
        reloading = result.current.reload().then(() => {
          landed = true;
        });
      });

      expect(shown(result)).toEqual({ value: INITIAL, isLoading: true });
      expect(shownPrevious(result)).toEqual({ previous: 'v1 a', isLoading: true });
      expect(landed).toBe(false);

      await act(async () => {
        pending.resolve('v2 a');
        await reloading;
      });

      expect(landed).toBe(true);
      expect(shown(result)).toEqual({ value: 'v2 a', isLoading: false });
    });

    it('lets a reload supersede a load that is still running', async () => {
      const first = deferred<string>();
      const load = jest
        .fn<Promise<string>, [string]>()
        .mockImplementationOnce(() => first.promise)
        .mockResolvedValue('second');
      const { result } = setup(load, { input: 'a' });

      await reloadAndWait(result);
      expect(load).toHaveBeenCalledTimes(2);
      expect(shown(result)).toEqual({ value: 'second', isLoading: false });

      await act(async () => {
        first.resolve('late first');
        await first.promise;
      });
      expect(shown(result)).toEqual({ value: 'second', isLoading: false });
    });

    it('resolves at once while the input is null, without loading', async () => {
      const load = jest.fn(async (input: string) => `loaded ${input}`);
      const { result } = setup(load, { input: null });

      await reloadAndWait(result);

      expect(load).not.toHaveBeenCalled();
      expect(shown(result)).toEqual({ value: INITIAL, isLoading: false });
    });

    it('keeps the same function between renders', async () => {
      const { result, rerender } = setup(async (input) => `loaded ${input}`, { input: 'a' });
      const first = result.current.reload;

      rerender({ input: 'b' });

      expect(result.current.reload).toBe(first);
    });
  });
});
