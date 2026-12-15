import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';

import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

type RequestKey<I> = { input: I | null; revision: number };

type Settled<I, T> = { request: RequestKey<I>; value: T; failed: boolean };

type KeyedAsyncOptions<I, T> = {
  scope: string;
  onError?: (error: unknown, input: I) => T;
};

type KeyedAsyncResult<T> = {
  value: T;
  previous: T;
  isLoading: boolean;
  failed: boolean;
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
  const [revision, setRevision] = useState(0);
  // A → B → A is a new request for A even if B never settled.
  const request = useMemo(() => ({ input, revision }), [input, revision]);
  const [settled, setSettled] = useState<Settled<I, T> | null>(null);
  const waiters = useRef<(() => void)[]>([]);

  const read = useEffectEvent(async (forInput: I): Promise<{ value: T; failed: boolean }> => {
    try {
      return { value: await load(forInput), failed: false };
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });

      return { value: onError ? onError(error, forInput) : initial, failed: true };
    }
  });

  useEffect(() => {
    if (request.input === null) {
      releaseWaiters(waiters);

      return;
    }

    let cancelled = false;
    inBackground(
      read(request.input).then(({ value, failed }) => {
        if (cancelled) {
          return;
        }

        setSettled({ request, value, failed });
        releaseWaiters(waiters);
      }),
      scope
    );

    return () => {
      cancelled = true;
    };
  }, [request, scope]);

  useEffect(() => () => releaseWaiters(waiters), []);

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        waiters.current.push(resolve);
        setRevision((count) => count + 1);
      }),
    []
  );

  const current = enabled && settled?.request === request ? settled : null;

  return {
    value: current === null ? initial : current.value,
    previous: settled === null ? initial : settled.value,
    isLoading: enabled && current === null,
    failed: current?.failed ?? false,
    reload,
  };
}
