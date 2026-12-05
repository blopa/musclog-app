import type { CoachContextSource } from '@/utils/coachContext/contextSources';
import type { ContextBlock } from '@/utils/coachContext/types';
import type { CoachDataLabel } from '@/utils/rules/coach';
import { coachRules } from '@/utils/rules/coach';

const SEPARATOR = '\n';

export type FittedContext = {
  text: string;
  sources: CoachContextSource[];
  shrunk: CoachDataLabel[];
  dropped: CoachDataLabel[];
};

export function dataBudgetChars({
  contextChars,
  systemPromptChars,
}: {
  contextChars: number;
  systemPromptChars: number;
}): number {
  const { historyShare, replyShare, minDataChars } = coachRules.budget;
  const room = contextChars * (1 - historyShare - replyShare) - systemPromptChars;

  return Math.max(minDataChars, Math.floor(room));
}

function rank(label: CoachDataLabel): number {
  return coachRules.priority.indexOf(label);
}

function textLength(parts: readonly string[]): number {
  return parts.reduce((sum, part) => sum + part.length, 0) + Math.max(0, parts.length - 1);
}

export function fitContextBlocks(
  blocks: readonly ContextBlock[],
  budgetChars: number
): FittedContext {
  const ordered = [...blocks].sort((a, b) => rank(a.label) - rank(b.label));
  const kept = ordered.map((block) => ({ block, form: 'long' as 'long' | 'short' }));
  const dropped: CoachDataLabel[] = [];
  const shrunk: CoachDataLabel[] = [];
  const total = () => textLength(kept.map(({ block, form }) => block[form]));

  while (total() > budgetChars) {
    const lowestLong = [...kept].reverse().find((entry) => entry.form === 'long');
    if (lowestLong) {
      lowestLong.form = 'short';
      if (lowestLong.block.short !== lowestLong.block.long) {
        shrunk.push(lowestLong.block.label);
      }

      continue;
    }

    const last = kept.pop();
    if (!last) {
      break;
    }

    dropped.push(last.block.label);
  }

  const survivors = new Set(kept.map(({ block }) => block.label));

  return {
    text: kept.map(({ block, form }) => block[form]).join(SEPARATOR),
    sources: kept.map(({ block, form }) => block.sources[form]),
    shrunk: shrunk.filter((label) => survivors.has(label)),
    dropped,
  };
}
