export const FALLBACK_EXERCISE_IMAGE = require('../assets/exercise-fallback.webp');

/**
 * Prefix for the primary key of every catalogue ("app") exercise. The rest of the id is
 * the exercise's free-exercise-db slug, which is also its image directory — so an id
 * derives its own image URL and nothing has to keep a numeric index in lockstep.
 *
 * The prefix also keeps the catalogue in a namespace disjoint from the pre-2.12 catalogue,
 * whose rows used `String(exerciseIndex)` ("1".."256"). Database exports carry those ids
 * verbatim, so restoring an old backup must not be able to collide with a catalogue row.
 */
export const APP_EXERCISE_ID_PREFIX = 'fx-';

export function appExerciseId(freeExerciseDbId: string): string {
  return `${APP_EXERCISE_ID_PREFIX}${freeExerciseDbId}`;
}

export function exerciseSlugFromId(id: string): null | string {
  return id.startsWith(APP_EXERCISE_ID_PREFIX)
    ? id.slice(APP_EXERCISE_ID_PREFIX.length) || null
    : null;
}

export function buildExerciseImagePath(freeExerciseDbId: string, frame: 0 | 1 = 0): string {
  return `/images/exercises/${freeExerciseDbId}/${frame}.webp`;
}

export function buildExerciseCloudUrl(freeExerciseDbId: string, frame: 0 | 1 = 0): string {
  return `https://musclog.app${buildExerciseImagePath(freeExerciseDbId, frame)}`;
}

export function buildLegacyExerciseImagePath(exerciseNumber: number): string {
  return `/images/exercises/legacy/exercise${exerciseNumber}.webp`;
}

export function buildLegacyExerciseCloudUrl(exerciseNumber: number): string {
  return `https://musclog.app${buildLegacyExerciseImagePath(exerciseNumber)}`;
}

export function exerciseImageCacheKey(cloudUrl: string): null | string {
  const withoutQuery = cloudUrl.split(/[?#]/)[0];
  const segments = withoutQuery.split('/').filter(Boolean);
  const relevant = segments.slice(-2);

  if (relevant.length === 0 || !relevant[relevant.length - 1]) {
    return null;
  }

  return relevant.join('__').replace(/[^A-Za-z0-9._-]/g, '_');
}
