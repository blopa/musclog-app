import gameBoyOpticalProtocol from '@/data/gameBoyOpticalProtocol.json';
import { appExerciseId } from '@/utils/exerciseImage';

/**
 * Frozen cartridge exercise table order, shared with `gameboy/tools/gen-exercises.mjs`.
 *
 * A cartridge stores a logged set's exercise as the 0-based index into this list, and the
 * optical export sends that same index. It is deliberately NOT the catalogue's
 * `exerciseIndex`, which is alphabetical display order over all 873 entries and shifts
 * whenever free-exercise-db gains a row. Append only; reordering silently re-points every
 * `.sav` file and every past export at a different movement.
 */
export const GAME_BOY_EXERCISE_SLUGS: readonly string[] = gameBoyOpticalProtocol.exerciseSlugs;

export function unmappedGameBoyExerciseId(cartridgeIndex: number): string {
  return `gb-e-${cartridgeIndex}`;
}

export function catalogueExerciseIdForCartridgeIndex(cartridgeIndex: number): null | string {
  const slug = GAME_BOY_EXERCISE_SLUGS[cartridgeIndex];
  return slug ? appExerciseId(slug) : null;
}
