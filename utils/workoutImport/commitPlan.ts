import type { EquipmentType, MechanicType, MuscleGroup } from '@/database/models/Exercise';
import { normalizeNote } from '@/utils/noteText';

import type { ImportedExerciseBlock, ImportedSession, ImportedSet } from './types';

export interface CustomExerciseSpec {
  name: string;
  muscleGroup: MuscleGroup;
  equipmentType: EquipmentType;
  mechanicType: MechanicType;
}

export type ExerciseResolution =
  | { kind: 'existing'; exerciseId: string; rememberAlias: boolean }
  | ({ kind: 'create' } & CustomExerciseSpec)
  | { kind: 'skip' };

export interface ResolvedExerciseNames {
  existing: Map<string, { exerciseId: string; rememberAlias: boolean }>;
  custom: Map<string, CustomExerciseSpec>;
  skipped: Set<string>;
}

export function partitionResolutions(
  names: readonly string[],
  resolutions: ReadonlyMap<string, ExerciseResolution>,
  liveExerciseIds: { has(id: string): boolean }
): ResolvedExerciseNames {
  const resolved: ResolvedExerciseNames = {
    existing: new Map(),
    custom: new Map(),
    skipped: new Set(),
  };

  for (const name of names) {
    const resolution = resolutions.get(name);
    if (resolution?.kind === 'existing' && liveExerciseIds.has(resolution.exerciseId)) {
      resolved.existing.set(name, {
        exerciseId: resolution.exerciseId,
        rememberAlias: resolution.rememberAlias,
      });
    } else if (resolution?.kind === 'create') {
      const { name: customName, muscleGroup, equipmentType, mechanicType } = resolution;
      resolved.custom.set(name, { name: customName, muscleGroup, equipmentType, mechanicType });
    } else {
      resolved.skipped.add(name);
    }
  }

  return resolved;
}

export function distinctBlockNames(sessions: readonly ImportedSession[]): string[] {
  return [...new Set(sessions.flatMap((session) => session.exercises.map((block) => block.name)))];
}

export function sessionStartedAt(day: string, startMinutes: number | null): number {
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  if (startMinutes === null) {
    return new Date(year, month - 1, dayOfMonth, 12, 0).getTime();
  }

  return new Date(year, month - 1, dayOfMonth, 0, startMinutes).getTime();
}

export function isTimedSet(set: ImportedSet): boolean {
  return set.reps === 0 && (set.durationSeconds ?? set.distanceM ?? 0) > 0;
}

function timedNoteLines(set: ImportedSet): string[] {
  if (set.reps > 0) {
    return [];
  }

  const lines: string[] = [];
  if (set.durationSeconds !== null && set.durationSeconds > 0) {
    lines.push(`${Math.round(set.durationSeconds)} s`);
  }

  if (set.distanceM !== null && set.distanceM > 0) {
    lines.push(`${Math.round(set.distanceM / 10) / 100} km`);
  }

  return lines;
}

export function blockNotes(block: ImportedExerciseBlock): string | undefined {
  const lines = new Set<string>();
  for (const line of (block.notes ?? '').split('\n')) {
    if (line.trim()) {
      lines.add(line.trim());
    }
  }

  for (const set of block.sets) {
    for (const line of timedNoteLines(set)) {
      lines.add(line);
    }
  }

  return normalizeNote([...lines].join('\n'));
}

export interface PlannedBlock {
  block: ImportedExerciseBlock;
  exerciseId: string;
  sets: ImportedSet[];
}

export function plannedBlocks(
  session: ImportedSession,
  exerciseIdByName: ReadonlyMap<string, string>
): PlannedBlock[] {
  return session.exercises.flatMap((block) => {
    const exerciseId = exerciseIdByName.get(block.name);
    if (!exerciseId || block.sets.length === 0) {
      return [];
    }

    return [{ block, exerciseId, sets: block.sets }];
  });
}
