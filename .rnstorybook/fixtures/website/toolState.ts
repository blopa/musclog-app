/** Isolated version of the website's per-visitor gym/units form store. Never touches localStorage. */
import { useCallback, useMemo, useSyncExternalStore } from 'react';

import {
  defaultGymForm,
  GYM_FORM_STORAGE_KEY_PREFIX,
  type GymFormState,
  gymFromForm,
  parseStoredGymForm,
  parseStoredUnits,
  plateKey,
  TOOL_UNITS_STORAGE_KEY,
} from '@/components/website/tools/gymForm';
import type { Units } from '@/constants/settings';
import { createListeners } from '@/utils/createListeners';

const memory = new Map<string, string>();
const { subscribe, notify } = createListeners();

export function writeStorage(key: string, value: string): boolean {
  memory.set(key, value);
  notify();
  return false;
}

export function useStoredString(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => memory.get(key) ?? null,
    () => null
  );
}

export function useToolUnits(): [Units, (units: Units) => void] {
  const stored = useStoredString(TOOL_UNITS_STORAGE_KEY);
  const setUnits = useCallback((next: Units) => writeStorage(TOOL_UNITS_STORAGE_KEY, next), []);
  return [parseStoredUnits(stored) ?? 'metric', setUnits];
}

export function useToolGym(units: Units) {
  const key = GYM_FORM_STORAGE_KEY_PREFIX + units;
  const stored = useStoredString(key);
  const form = useMemo<GymFormState>(
    () => parseStoredGymForm(stored, units) ?? defaultGymForm(units),
    [stored, units]
  );
  const gym = useMemo(() => gymFromForm(form, units), [form, units]);
  const update = (next: GymFormState) => writeStorage(key, JSON.stringify(next));
  return {
    form,
    gym,
    setBarWeight: (barWeight: string) => update({ ...form, barWeight }),
    setPairs: (plate: number, pairs: string) =>
      update({ ...form, pairs: { ...form.pairs, [plateKey(plate)]: pairs } }),
    reset: () => update(defaultGymForm(units)),
  };
}
