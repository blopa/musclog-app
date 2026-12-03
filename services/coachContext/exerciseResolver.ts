import { Q } from '@nozbe/watermelondb';

import { getAllLocaleExerciseNamesBySlug } from '@/data/exerciseCatalogue';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type ExerciseAlias from '@/database/models/ExerciseAlias';
import { fetchMapByIds } from '@/database/queryByIds';
import { loadExerciseVectors } from '@/services/coachContext/exerciseVectors';
import { confidentNeighbour, nearestNeighbours } from '@/utils/coachContext/nearestVector';
import type { ExerciseMatch } from '@/utils/coachContext/types';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import { tokenizeExerciseText } from '@/utils/exerciseSearch';
import { coachRules } from '@/utils/rules/coach';

const MAX_NAME_TOKENS = 5;

export type ExerciseResolveRequest = {
  message: string;
  language: string;
  embedding: readonly number[] | null;
};

export type LexicalCandidate = { id: string; names: readonly string[] };

export function lexicalExerciseMatch(
  message: string,
  candidates: readonly LexicalCandidate[]
): string | null {
  const tokens = tokenizeExerciseText(message);
  const idsByName = new Map<string, Set<string>>();
  for (const candidate of candidates) {
    for (const name of candidate.names) {
      const key = tokenizeExerciseText(name).join(' ');
      if (!key) {
        continue;
      }

      const ids = idsByName.get(key) ?? new Set<string>();
      ids.add(candidate.id);
      idsByName.set(key, ids);
    }
  }

  for (let length = Math.min(MAX_NAME_TOKENS, tokens.length); length >= 1; length -= 1) {
    for (let start = 0; start + length <= tokens.length; start += 1) {
      const ids = idsByName.get(tokens.slice(start, start + length).join(' '));
      if (ids && ids.size === 1) {
        return [...ids][0];
      }

      if (ids && ids.size > 1) {
        return null;
      }
    }
  }

  return null;
}

type NamedCandidate = LexicalCandidate & { name: string };

async function loadLiveCandidates(): Promise<NamedCandidate[]> {
  const exercises = (
    await database
      .get<Exercise>('exercises')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch()
  ).filter((exercise) => !exercise.deletedAt);
  const aliases = (
    await database
      .get<ExerciseAlias>('exercise_aliases')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch()
  ).filter((alias) => !alias.deletedAt);

  const aliasesByExercise = new Map<string, string[]>();
  for (const alias of aliases) {
    aliasesByExercise.set(alias.exerciseId, [
      ...(aliasesByExercise.get(alias.exerciseId) ?? []),
      alias.alias,
    ]);
  }

  const catalogueNames = getAllLocaleExerciseNamesBySlug();

  return exercises.map((exercise) => {
    const slug = exerciseSlugFromId(exercise.id);
    const bundled = slug ? (catalogueNames.get(slug) ?? []) : [];

    return {
      id: exercise.id,
      name: exercise.name,
      names: [exercise.name, ...bundled, ...(aliasesByExercise.get(exercise.id) ?? [])],
    };
  });
}

async function resolveByVector(embedding: readonly number[]): Promise<ExerciseMatch | null> {
  const index = await loadExerciseVectors();
  if (!index) {
    return null;
  }

  const winner = confidentNeighbour(nearestNeighbours(embedding, index, 2), {
    minScore: coachRules.retrieval.exerciseMinScore,
    minMargin: coachRules.retrieval.exerciseMinMargin,
  });
  if (!winner) {
    return null;
  }

  const rows = await fetchMapByIds<Exercise>(
    'exercises',
    'id',
    [winner.id],
    Q.where('deleted_at', Q.eq(null))
  );
  const row = rows.get(winner.id);
  if (!row || row.deletedAt) {
    return null;
  }

  return { exerciseId: row.id, name: row.name, score: winner.score };
}

export async function resolveExercise(
  request: ExerciseResolveRequest
): Promise<ExerciseMatch | null> {
  if (request.embedding) {
    const byVector = await resolveByVector(request.embedding);
    if (byVector) {
      return byVector;
    }
  }

  const candidates = await loadLiveCandidates();
  const id = lexicalExerciseMatch(request.message, candidates);
  const row = candidates.find((candidate) => candidate.id === id);
  if (!row) {
    return null;
  }

  return { exerciseId: row.id, name: row.name, score: 1 };
}
