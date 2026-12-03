import { type Dispatch, type SetStateAction, useCallback, useState } from 'react';

export type KeyedStatePrevious<T> = { value: T; deps: readonly unknown[] };

function sameDeps(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}

export function useKeyedState<T = never>(
  seed: (previous: KeyedStatePrevious<T> | undefined) => T,
  deps: readonly unknown[]
): [T, Dispatch<SetStateAction<T>>] {
  const [slot, setSlot] = useState<KeyedStatePrevious<T>>(() => ({ deps, value: seed(undefined) }));
  let current = slot;

  if (!sameDeps(slot.deps, deps)) {
    current = { deps, value: seed(slot) };
    // eslint-disable-next-line local/no-render-phase-set-state -- the one place state follows its key: the key and the value change in one update, so React keeps or drops them together (docs/RESEARCH.md → Effects and refs)
    setSlot(current);
  }

  const setValue = useCallback((action: SetStateAction<T>) => {
    setSlot((previous) => {
      const value =
        typeof action === 'function' ? (action as (previousValue: T) => T)(previous.value) : action;
      return Object.is(value, previous.value) ? previous : { deps: previous.deps, value };
    });
  }, []);

  return [current.value, setValue];
}
