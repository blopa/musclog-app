import { MuscleLoadRepository } from '@/database/repositories/MuscleLoadRepository';
import { attempt } from '@/services/coachSnapshot';
import { formatMuscleLoad } from '@/utils/coachContext/formatMuscleLoad';
import type { ContextBlock, Retriever } from '@/utils/coachContext/types';
import { computeMuscleLoad } from '@/utils/muscleLoad';
import { coachRules } from '@/utils/rules/coach';

export const retrieveMuscleLoad: Retriever = async (request): Promise<ContextBlock | null> => {
  const now = request.now.getTime();
  const sets = await attempt(
    'muscleLoad.sets',
    () => MuscleLoadRepository.fetchRecentSets(now),
    null
  );
  if (!sets) {
    return null;
  }

  const lines = [...computeMuscleLoad(sets, now).values()]
    .filter((entry) => entry.level > 0)
    .sort((a, b) => b.recentLoad - a.recentLoad)
    .slice(0, coachRules.retrieval.muscleLoadTopLong)
    .map((entry) => ({ slug: entry.slug, level: entry.level, weeklySets: entry.weeklySets }));

  const block = formatMuscleLoad({
    lines,
    shortCount: coachRules.retrieval.muscleLoadTopShort,
  });

  return block ? { label: 'muscle_load', ...block } : null;
};
