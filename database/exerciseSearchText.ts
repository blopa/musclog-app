import { Q } from '@nozbe/watermelondb';

import { getAllLocaleExerciseNamesBySlug } from '@/data/exerciseCatalogue';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import { buildExerciseSearchText } from '@/utils/exerciseSearch';

export function computeExerciseSearchText(
  exercise: { id: string; name: string },
  aliases: readonly string[]
): string {
  const slug = exerciseSlugFromId(exercise.id);
  const catalogueNames = slug ? getAllLocaleExerciseNamesBySlug().get(slug) : undefined;

  return buildExerciseSearchText({
    names: [exercise.name, ...(catalogueNames ?? [])],
    aliases,
  });
}

/**
 * Selects the exercises the boot backfill still has to fill. It must match a row the v27 migration
 * left empty on BOTH adapters: SQLite adds the column as NULL, and LokiJS (web) rewrites every
 * existing record with the column set to `null` — pinned by `exerciseSearchTextWebMigration.test.ts`.
 */
export const missingSearchTextClause = () => Q.where('search_text', Q.eq(null));
