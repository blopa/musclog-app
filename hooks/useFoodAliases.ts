import { useCallback, useMemo } from 'react';

import {
  type AliasList,
  type AliasTarget,
  FoodAliasService,
} from '@/database/services/FoodAliasService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { inBackground } from '@/utils/inBackground';

export type FoodAliasesState = {
  list: AliasList | null;
  hasError: boolean;
  refresh: () => void;
};

const SCOPE = 'useFoodAliases';

type LoadInput = { target: AliasTarget; key: string };

function targetKey(target: AliasTarget): string {
  return target.mealId === undefined ? `food:${target.foodId}` : `meal:${target.mealId}`;
}

export function useFoodAliases(target: AliasTarget | null, enabled: boolean): FoodAliasesState {
  const key = target ? targetKey(target) : null;
  const input = useMemo<LoadInput | null>(
    () => (enabled && target ? { target, key: targetKey(target) } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, key]
  );

  const load = useCallback((forInput: LoadInput) => FoodAliasService.listFor(forInput.target), []);

  const { value, failed, reload } = useKeyedAsync(input, load, null, { scope: SCOPE });

  const refresh = useCallback(() => {
    inBackground(reload(), SCOPE);
  }, [reload]);

  return { list: value, hasError: failed, refresh };
}
