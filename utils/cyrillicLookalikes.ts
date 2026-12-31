import terms from '@/data/nutritionLabelTerms.json';
import type { OcrResult } from '@/services/OcrService';
import { nutritionRules } from '@/utils/rules/nutrition';

const LOOKALIKES = terms.cyrillicLookalikes.map(({ seen, printed, isProof }) => ({
  pattern: new RegExp(`(?<![a-z])(?:${seen})(?![a-z])`, 'gi'),
  printed,
  isProof,
}));

const isGarbledCyrillic = (text: string) =>
  LOOKALIKES.filter(({ isProof, pattern }) => isProof && text.search(pattern) >= 0).length >=
  nutritionRules.cyrillicLookalikes.minProofWords;

const restored = (text: string) =>
  LOOKALIKES.reduce((current, { pattern, printed }) => current.replace(pattern, printed), text);

export const restoreCyrillic = (text: string): string =>
  isGarbledCyrillic(text) ? restored(text) : text;

const restoredItem = <T extends { text: string }>(item: T): T => ({
  ...item,
  text: restored(item.text),
});

export function restoreCyrillicOcr(result: OcrResult): OcrResult {
  if (!isGarbledCyrillic(result.text)) {
    return result;
  }

  return {
    ...restoredItem(result),
    blocks: result.blocks?.map((block) => ({
      ...restoredItem(block),
      ...(block.lines && { lines: block.lines.map(restoredItem) }),
    })),
  };
}
