import { useMemo, useState } from 'react';

import { useStoredString, writeStorage } from '@/components/website/tools/useToolState';
import { useIsHydrated } from '@/hooks/useIsHydrated';
import {
  createWorkoutBuilderDraft,
  readWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

export const WORKOUT_BUILDER_STORAGE_KEY = 'musclog.workout-builder.v1';
const STORAGE_PROBE_KEY = 'musclog.workout-builder.probe';

function canUseLocalStorage(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }

  try {
    window.localStorage.setItem(STORAGE_PROBE_KEY, '1');
    window.localStorage.removeItem(STORAGE_PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

function parseStoredDraft(raw: string | null): WorkoutBuilderDraft | null {
  if (!raw) {
    return null;
  }

  try {
    return readWorkoutBuilderDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function useWorkoutBuilderDraft() {
  const stored = useStoredString(WORKOUT_BUILDER_STORAGE_KEY);
  const ready = useIsHydrated();
  const [writeFailed, setWriteFailed] = useState(false);
  const probedAvailability = useMemo(() => (ready ? canUseLocalStorage() : true), [ready]);
  const storageAvailable = probedAvailability && !writeFailed;
  const draft = useMemo(() => parseStoredDraft(stored) ?? createWorkoutBuilderDraft(), [stored]);
  const setDraft = (next: WorkoutBuilderDraft) =>
    setWriteFailed(!writeStorage(WORKOUT_BUILDER_STORAGE_KEY, JSON.stringify(next)));

  return { draft, ready, storageAvailable, setDraft };
}
