import { appHelpCorpus, appHelpTextInPromptLanguage } from '@/services/coachContext/bundledData';
import { formatAppHelp } from '@/utils/coachContext/formatAppHelp';
import { nearestNeighbours } from '@/utils/coachContext/nearestVector';
import type { Retriever } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

export const retrieveAppHelp: Retriever = async (request) => {
  if (!request.embedding) {
    return null;
  }

  const corpus = appHelpCorpus.get();
  if (!corpus) {
    return null;
  }

  const { appHelpMinScore, appHelpTopKLong, appHelpTopKShort } = coachRules.retrieval;
  const textById = new Map(corpus.snippets.map((snippet) => [snippet.id, snippet.text]));
  const hits = nearestNeighbours(request.embedding, corpus.index, appHelpTopKLong)
    .filter((neighbour) => neighbour.score >= appHelpMinScore && textById.has(neighbour.id))
    .map((neighbour) => ({
      id: neighbour.id,
      text: appHelpTextInPromptLanguage(neighbour.id, textById.get(neighbour.id) ?? ''),
    }));

  if (hits.length === 0) {
    return null;
  }

  return {
    ...formatAppHelp(hits, appHelpTopKShort),
    sources: {
      short: { kind: 'appHelp', count: Math.min(appHelpTopKShort, hits.length) },
      long: { kind: 'appHelp', count: hits.length },
    },
  };
};
