import { useMemo } from 'react';

import {
  MuscleLoadRepository,
  type MuscleLoadSetDetail,
} from '@/database/repositories/MuscleLoadRepository';
import { useTableQuery } from '@/hooks/useTableQuery';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import { computeMuscleLoad, type MuscleLoadEntry } from '@/utils/muscleLoad';

const RELOAD_DEBOUNCE_MS = 300;

interface MuscleLoadSnapshot {
  sets: MuscleLoadSetDetail[];
  now: number;
}

export interface UseMuscleLoadResult {
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>;
  sets: MuscleLoadSetDetail[];
  isLoading: boolean;
}

const EMPTY_SNAPSHOT: MuscleLoadSnapshot = { sets: [], now: 0 };

async function readSnapshot(): Promise<MuscleLoadSnapshot> {
  const now = Date.now();

  return { sets: await MuscleLoadRepository.fetchRecentSets(now), now };
}

export function useMuscleLoad(): UseMuscleLoadResult {
  const { data: snapshot, isLoading } = useTableQuery({
    tables: ['workout_logs', 'workout_log_sets'],
    load: readSnapshot,
    empty: EMPTY_SNAPSHOT,
    scope: 'useMuscleLoad',
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
  const load = useMemo(() => computeMuscleLoad(snapshot.sets, snapshot.now), [snapshot]);

  return { load, sets: snapshot.sets, isLoading };
}
