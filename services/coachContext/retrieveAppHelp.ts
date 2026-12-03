import { loadAppHelpCorpus } from '@/services/coachContext/appHelpCorpus';
import { formatAppHelp } from '@/utils/coachContext/formatAppHelp';
import { nearestNeighbours } from '@/utils/coachContext/nearestVector';
import type { ContextBlock, Retriever } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

export const retrieveAppHelp: Retriever = async (request): Promise<ContextBlock | null> => {
  if (!request.embedding) {
    return null;
  }

  try {
    const corpus = await loadAppHelpCorpus();
    if (!corpus) {
      return null;
    }

    const { appHelpMinScore, appHelpTopKLong, appHelpTopKShort } = coachRules.retrieval;
    const textById = new Map(corpus.snippets.map((snippet) => [snippet.id, snippet.text]));
    const hits = nearestNeighbours(request.embedding, corpus.index, appHelpTopKLong)
      .filter((neighbour) => neighbour.score >= appHelpMinScore && textById.has(neighbour.id))
      .map((neighbour) => ({ id: neighbour.id, text: textById.get(neighbour.id) ?? '' }));

    if (hits.length === 0) {
      return null;
    }

    const short = formatAppHelp(hits.slice(0, appHelpTopKShort));
    const long = formatAppHelp(hits);

    return { label: 'app_help', short: short.short, long: long.long };
  } catch (error) {
    console.warn('[coachContext] app_help retrieval failed:', error);
    return null;
  }
};
