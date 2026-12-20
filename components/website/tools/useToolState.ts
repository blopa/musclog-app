import { useCallback, useMemo, useSyncExternalStore } from 'react';

import type { Units } from '@/constants/settings';

import {
  defaultGymForm,
  GYM_FORM_STORAGE_KEY_PREFIX,
  type GymFormState,
  gymFromForm,
  parseStoredGymForm,
  parseStoredUnits,
  plateKey,
  TOOL_UNITS_STORAGE_KEY,
} from './gymForm';

// localStorage is a per-visitor convenience: it can be missing, full or blocked (a private window),
// so every access is wrapped and the page works the same without it. A value that could not be
// written is kept in memory for the rest of the visit, so the form still behaves.
const memory = new Map<string, string>();
const listeners = new Set<() => void>();

function readStorage(key: string): string | null {
  if (memory.has(key)) {
    return memory.get(key) ?? null;
  }

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): boolean {
  let persisted = true;
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    persisted = false;
    memory.set(key, value);
  }

  listeners.forEach((listener) => listener());

  return persisted;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useStoredString(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readStorage(key),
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
