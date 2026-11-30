import { isPlannedWorkoutSet, type WorkoutSetCompletionState } from './workoutSetCompletion';

export interface SetLike extends WorkoutSetCompletionState {
  setOrder: number;
  groupId?: string | null;
  exerciseId?: string | null;
  logExerciseId?: string;
  supersetSlotId?: string;
  id?: string;
}

function exerciseSlotId(set: SetLike): string {
  return set.supersetSlotId ?? set.logExerciseId ?? set.exerciseId ?? '';
}

function isUnlogged(set: SetLike): boolean {
  return isPlannedWorkoutSet(set);
}

export function getEffectiveOrder<T extends SetLike>(sets: T[]): T[] {
  if (sets.length === 0) {
    return [];
  }

  const ungrouped = sets.filter((s) => s.groupId == null || s.groupId === '');
  const grouped = sets.filter((s) => s.groupId != null && s.groupId !== '');

  const result: T[] = [];

  const ungroupedSorted = [...ungrouped].sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));

  const groupIds = [...new Set(grouped.map((s) => s.groupId).filter(Boolean))] as string[];
  const groupMinOrder = new Map<string, number>();
  groupIds.forEach((gid) => {
    const groupSets = grouped.filter((s) => s.groupId === gid);
    const minOrder = Math.min(...groupSets.map((s) => s.setOrder ?? 0));
    groupMinOrder.set(gid, minOrder);
  });
  const sortedGroupIds = [...groupIds].sort(
    (a, b) => (groupMinOrder.get(a) ?? 0) - (groupMinOrder.get(b) ?? 0)
  );

  const blocks: { minOrder: number; sets: T[] }[] = [];

  ungroupedSorted.forEach((s) => {
    blocks.push({ minOrder: s.setOrder ?? 0, sets: [s] });
  });

  sortedGroupIds.forEach((gid) => {
    const groupSets = grouped.filter((s) => s.groupId === gid);
    const minOrder = Math.min(...groupSets.map((s) => s.setOrder ?? 0));
    blocks.push({ minOrder, sets: groupSets });
  });

  blocks.sort((a, b) => a.minOrder - b.minOrder);

  for (const block of blocks) {
    if (
      block.sets.length === 1 &&
      (block.sets[0].groupId == null || block.sets[0].groupId === '')
    ) {
      result.push(block.sets[0]);
      continue;
    }

    if (block.sets.length === 1) {
      result.push(block.sets[0]);
      continue;
    }

    const byExercise = new Map<string, T[]>();
    block.sets.forEach((s) => {
      const eid = exerciseSlotId(s);
      if (!byExercise.has(eid)) {
        byExercise.set(eid, []);
      }

      byExercise.get(eid)!.push(s);
    });
    byExercise.forEach((exerciseSets) => {
      exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
    });
    const exerciseOrder = [...byExercise.keys()].sort(
      (a, b) =>
        Math.min(...(byExercise.get(a) ?? []).map((s) => s.setOrder ?? 0)) -
        Math.min(...(byExercise.get(b) ?? []).map((s) => s.setOrder ?? 0))
    );
    const maxRound =
      Math.max(...exerciseOrder.map((eid) => (byExercise.get(eid) ?? []).length)) - 1;
    for (let r = 0; r <= maxRound; r++) {
      for (const eid of exerciseOrder) {
        const exerciseSets = byExercise.get(eid) ?? [];
        if (r < exerciseSets.length) {
          result.push(exerciseSets[r]);
        }
      }
    }
  }

  return result;
}

export function getFirstUnloggedInEffectiveOrder<T extends SetLike>(sets: T[]): T | null {
  const ordered = getEffectiveOrder(sets);
  return ordered.find(isUnlogged) ?? null;
}

export function getNextSetInEffectiveOrder<T extends SetLike>(
  sets: T[],
  completedSetOrder: number
): T | null {
  const ordered = getEffectiveOrder(sets);
  const idx = ordered.findIndex((s) => (s.setOrder ?? 0) === completedSetOrder);
  if (idx < 0) {
    return null;
  }

  for (let i = idx + 1; i < ordered.length; i++) {
    if (isUnlogged(ordered[i])) {
      return ordered[i];
    }
  }

  return null;
}

export function getRoundIndexWithinGroup<T extends SetLike>(set: T, sets: T[]): number {
  const gid = set.groupId;
  if (gid == null || gid === '') {
    return 0;
  }

  const groupSets = sets.filter((s) => s.groupId === gid);
  const byExercise = new Map<string, T[]>();
  groupSets.forEach((s) => {
    const eid = exerciseSlotId(s);
    if (!byExercise.has(eid)) {
      byExercise.set(eid, []);
    }

    byExercise.get(eid)!.push(s);
  });
  byExercise.forEach((exerciseSets) => {
    exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
  });
  const exerciseSets = byExercise.get(exerciseSlotId(set)) ?? [];
  const pos = exerciseSets.findIndex((s) => (s.setOrder ?? 0) === (set.setOrder ?? 0));
  return pos >= 0 ? pos : 0;
}

export function isNextInSameSupersetRound<T extends SetLike>(
  completedSet: T,
  nextSet: T | null,
  sets: T[]
): boolean {
  if (nextSet == null) {
    return false;
  }

  const gid = completedSet.groupId;
  if (gid == null || gid === '' || nextSet.groupId !== gid) {
    return false;
  }

  const roundCompleted = getRoundIndexWithinGroup(completedSet, sets);
  const roundNext = getRoundIndexWithinGroup(nextSet, sets);
  return roundCompleted === roundNext;
}
