import { useCallback } from 'react';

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

function targetKey(target: AliasTarget): string {
  return target.mealId === undefined ? `food:${target.foodId}` : `meal:${target.mealId}`;
}

function targetFromKey(key: string): AliasTarget {
  const separator = key.indexOf(':');
  const id = key.slice(separator + 1);

  return key.startsWith('meal:') ? { mealId: id } : { foodId: id };
}

export function useFoodAliases(target: AliasTarget | null, enabled: boolean): FoodAliasesState {
  const key = target ? targetKey(target) : null;
  const input = enabled ? key : null;

  const load = useCallback((forKey: string) => FoodAliasService.listFor(targetFromKey(forKey)), []);

  const { value, failed, reload } = useKeyedAsync(input, load, null, { scope: SCOPE });

  const refresh = useCallback(() => {
    inBackground(reload(), SCOPE);
  }, [reload]);

  return { list: value, hasError: failed, refresh };
}
