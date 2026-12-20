import { useMemo, useState } from 'react';

import { useStoredString, writeStorage } from '@/components/website/tools/useToolState';
import { useIsHydrated } from '@/hooks/useIsHydrated';
import {
  createWorkoutBuilderDraft,
  readWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

export const WORKOUT_BUILDER_STORAGE_KEY = 'musclog.workout-builder.v1';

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
  const [storageAvailable, setStorageAvailable] = useState(true);
  const draft = useMemo(() => parseStoredDraft(stored) ?? createWorkoutBuilderDraft(), [stored]);
  const setDraft = (next: WorkoutBuilderDraft) =>
    setStorageAvailable(writeStorage(WORKOUT_BUILDER_STORAGE_KEY, JSON.stringify(next)));

  return { draft, ready, storageAvailable, setDraft };
}
