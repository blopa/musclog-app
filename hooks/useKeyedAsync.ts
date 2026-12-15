import { type RefObject, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import { useKeyedState } from '@/hooks/useKeyedState';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

type Settled<I, T> = { input: I; generation: number; value: T };

type KeyedAsyncOptions<I, T> = {
  scope: string;
  onError?: (error: unknown, input: I) => T;
};

type KeyedAsyncResult<T> = {
  value: T;
  previous: T;
  isLoading: boolean;
  reload: () => Promise<void>;
};

function releaseWaiters(waiters: RefObject<(() => void)[]>) {
  const pending = waiters.current;
  waiters.current = [];

  for (const release of pending) {
    release();
  }
}

export function useKeyedAsync<I, T>(
  input: I | null,
  load: (input: I) => Promise<T>,
  initial: T,
  { scope, onError }: KeyedAsyncOptions<I, T>
): KeyedAsyncResult<T> {
  const enabled = input !== null;
  const [generation, setGeneration] = useKeyedState<number>(
    (previous) => (previous?.value ?? 0) + 1,
    [enabled]
  );
  const [settled, setSettled] = useState<Settled<I, T> | null>(null);
  const waiters = useRef<(() => void)[]>([]);

  const read = useEffectEvent(async (forInput: I): Promise<T> => {
    try {
      return await load(forInput);
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });

      return onError ? onError(error, forInput) : initial;
    }
  });

  useEffect(() => {
    if (input === null) {
      releaseWaiters(waiters);

      return;
    }

    let cancelled = false;
    inBackground(
      read(input).then((value) => {
        if (cancelled) {
          return;
        }

        setSettled({ input, generation, value });
        releaseWaiters(waiters);
      }),
      scope
    );

    return () => {
      cancelled = true;
    };
  }, [input, generation, scope]);

  useEffect(() => () => releaseWaiters(waiters), []);

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        waiters.current.push(resolve);
        setGeneration((count) => count + 1);
      }),
    [setGeneration]
  );

  const current =
    enabled &&
    settled !== null &&
    Object.is(settled.input, input) &&
    settled.generation === generation
      ? settled
      : null;
  const latest = current ?? settled;

  return {
    value: current === null ? initial : current.value,
    previous: latest === null ? initial : latest.value,
    isLoading: enabled && current === null,
    reload,
  };
}
