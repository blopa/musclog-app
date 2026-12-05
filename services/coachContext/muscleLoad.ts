import { MuscleLoadRepository } from '@/database/repositories/MuscleLoadRepository';
import { bothForms } from '@/utils/coachContext/contextSources';
import { formatMuscleLoad } from '@/utils/coachContext/formatMuscleLoad';
import type { Retriever } from '@/utils/coachContext/types';
import { computeMuscleLoad, MUSCLE_LOAD_WINDOW_DAYS } from '@/utils/muscleLoad';
import { coachRules } from '@/utils/rules/coach';

export const retrieveMuscleLoad: Retriever = async (request) => {
  const now = request.now.getTime();
  const sets = await MuscleLoadRepository.fetchRecentSets(now);

  const lines = [...computeMuscleLoad(sets, now).values()]
    .filter((entry) => entry.level > 0)
    .sort((a, b) => b.recentLoad - a.recentLoad)
    .slice(0, coachRules.retrieval.muscleLoadTopLong)
    .map((entry) => ({ slug: entry.slug, level: entry.level, weeklySets: entry.weeklySets }));

  const text = formatMuscleLoad({
    lines,
    shortCount: coachRules.retrieval.muscleLoadTopShort,
  });

  return text
    ? { ...text, sources: bothForms({ kind: 'muscleLoad', days: MUSCLE_LOAD_WINDOW_DAYS }) }
    : null;
};
