import { Q } from '@nozbe/watermelondb';

import { getAllLocaleExerciseNamesBySlug } from '@/data/exerciseCatalogue';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type ExerciseAlias from '@/database/models/ExerciseAlias';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { exerciseVectors } from '@/services/coachContext/bundledData';
import { confidentNeighbour, nearestNeighbours } from '@/utils/coachContext/nearestVector';
import type { ExerciseMatch } from '@/utils/coachContext/types';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import { normalizeExerciseText, stemToken, tokenizeExerciseText } from '@/utils/exerciseSearch';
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

export type LoggedCandidate = LexicalCandidate & { lastLoggedAt: number };

function containsRun(haystack: readonly string[], needle: readonly string[]): boolean {
  for (let start = 0; start + needle.length <= haystack.length; start += 1) {
    if (needle.every((token, offset) => haystack[start + offset] === token)) {
      return true;
    }
  }

  return false;
}

export function loggedExerciseMatch(
  message: string,
  candidates: readonly LoggedCandidate[],
  singleWordMinChars: number = coachRules.retrieval.exerciseSingleWordMinChars
): string | null {
  const words = normalizeExerciseText(message).split(' ').filter(Boolean);
  const tokens = words.map(stemToken);
  const named = candidates.map((candidate) => ({
    candidate,
    names: candidate.names.map(tokenizeExerciseText).filter((name) => name.length > 0),
  }));

  for (let length = Math.min(MAX_NAME_TOKENS, tokens.length); length >= 1; length -= 1) {
    for (let start = 0; start + length <= tokens.length; start += 1) {
      const runWords = words.slice(start, start + length);
      if (!runWords.some((word) => word.length >= singleWordMinChars)) {
        continue;
      }

      const run = tokens.slice(start, start + length);
      const latest = named
        .filter(({ names }) => names.some((name) => containsRun(name, run)))
        .map(({ candidate }) => candidate)
        .sort((a, b) => b.lastLoggedAt - a.lastLoggedAt)[0];
      if (latest) {
        return latest.id;
      }
    }
  }

  return null;
}

type NamedCandidate = LexicalCandidate & { name: string };

async function loadLastLoggedAt(): Promise<Map<string, number>> {
  const logs = await database
    .get<WorkoutLog>('workout_logs')
    .query(Q.where('completed_at', Q.notEq(null)), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  const startedAt = new Map(logs.map((log) => [log.id, log.startedAt]));
  const rows = await fetchByIds<WorkoutLogExercise>(
    'workout_log_exercises',
    'workout_log_id',
    [...startedAt.keys()],
    Q.where('deleted_at', Q.eq(null))
  );

  const lastLoggedAt = new Map<string, number>();
  for (const row of rows) {
    const at = startedAt.get(row.workoutLogId) ?? 0;
    if (at > (lastLoggedAt.get(row.exerciseId) ?? -Infinity)) {
      lastLoggedAt.set(row.exerciseId, at);
    }
  }

  return lastLoggedAt;
}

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
  const index = exerciseVectors.get();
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

async function loggedMatch(
  message: string,
  candidates: readonly NamedCandidate[]
): Promise<string | null> {
  const lastLoggedAt = await loadLastLoggedAt();
  const logged = candidates.flatMap((candidate) => {
    const at = lastLoggedAt.get(candidate.id);

    return at === undefined ? [] : [{ ...candidate, lastLoggedAt: at }];
  });

  return loggedExerciseMatch(message, logged);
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
  const exact = lexicalExerciseMatch(request.message, candidates);
  const id = exact ?? (await loggedMatch(request.message, candidates));
  const row = candidates.find((candidate) => candidate.id === id);
  if (!row) {
    return null;
  }

  return { exerciseId: row.id, name: row.name, score: 1 };
}
