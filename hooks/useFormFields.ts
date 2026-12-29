import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { type SetStateAction, useCallback } from 'react';

export function useFormFields<T extends object>(seed: () => T, keys: readonly unknown[] = []) {
  const [fields, setFields] = useKeyedState<T>(seed, keys);
  const setField = useCallback(
    <K extends keyof T>(key: K, value: SetStateAction<T[K]>) => {
      setFields((current) => {
        const next =
          typeof value === 'function' ? (value as (previous: T[K]) => T[K])(current[key]) : value;

        return Object.is(next, current[key]) ? current : { ...current, [key]: next };
      });
    },
    [setFields]
  );

  return [fields, setField, setFields] as const;
}
