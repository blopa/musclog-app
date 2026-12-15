import { useEffect, useEffectEvent } from 'react';

import { useKeyedState } from '@/hooks/useKeyedState';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

type Settled<I, T> = { input: I; value: T };

type KeyedAsyncOptions = { scope: string; enabled?: boolean; keepPrevious?: boolean };

export function useKeyedAsync<I, T>(
  input: I,
  load: (input: I) => Promise<T>,
  initial: T,
  { scope, enabled = true, keepPrevious = false }: KeyedAsyncOptions
): { value: T; isLoading: boolean } {
  const [settled, setSettled] = useKeyedState<Settled<I, T> | null>(() => null, [enabled]);

  const read = useEffectEvent(async (forInput: I): Promise<T> => {
    try {
      return await load(forInput);
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });
      return initial;
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;
    inBackground(
      read(input).then((value) => {
        if (!cancelled) {
          setSettled({ input, value });
        }
      }),
      scope
    );

    return () => {
      cancelled = true;
    };
  }, [enabled, input, scope, setSettled]);

  const current = settled !== null && Object.is(settled.input, input) ? settled : null;

  const shown = current ?? (keepPrevious ? settled : null);

  return {
    value: shown === null ? initial : shown.value,
    isLoading: enabled && current === null,
  };
}
