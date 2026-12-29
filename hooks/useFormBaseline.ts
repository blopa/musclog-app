import { useKeyedState } from 'platework/src/hooks/useKeyedState';

import { isFormDirty } from '@/utils/formDirty';

export function useFormBaseline<T>(
  snapshot: T,
  { ready = true, resetKeys }: { ready?: boolean; resetKeys: readonly unknown[] }
): boolean {
  const [baseline] = useKeyedState<T | null>(
    () => (ready ? snapshot : null),
    [ready, ...resetKeys]
  );

  return baseline !== null && isFormDirty(snapshot, baseline);
}
