import { normalizeExerciseText, stemToken } from '@/utils/exerciseSearch';

import type { CnfCatalogue, CnfFood, CnfLanguage, CnfSearchRow } from './cnfTypes';

const FIELD_WEIGHT = { primary: 1, otherPrimary: 0.9, alternate: 0.8, otherAlternate: 0.7 };
const WHOLE_WORD_SCORE = 3;
const WORD_PREFIX_SCORE = 2;
const INSIDE_WORD_SCORE = 1;
const MIN_INSIDE_WORD_LENGTH = 3;
const LEADING_WORD_BONUS = 1;
const SINGLE_FIELD_BONUS = 1;
const WORD_COUNT_PENALTY = 0.02;

export function normalizeCnfText(text: string): string {
  return normalizeExerciseText(text.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae'))
    .split(' ')
    .filter((word) => word.length > 0)
    .map(stemToken)
    .join(' ');
}

export function buildCnfSearchRows(foods: readonly CnfFood[]): CnfSearchRow[] {
  return foods.map((food) => ({
    en: normalizeCnfText(food.nameEn),
    fr: normalizeCnfText(food.nameFr),
    altEn: normalizeCnfText(food.altEn),
    altFr: normalizeCnfText(food.altFr),
  }));
}

function wordScore(haystack: string, token: string): number {
  if (haystack === '') {
    return 0;
  }

  let start = haystack.indexOf(token);
  if (start === -1) {
    return 0;
  }

  let best = token.length >= MIN_INSIDE_WORD_LENGTH ? INSIDE_WORD_SCORE : 0;

  while (start !== -1) {
    if (start === 0 || haystack.charCodeAt(start - 1) === 32) {
      const end = start + token.length;
      if (end === haystack.length || haystack.charCodeAt(end) === 32) {
        return WHOLE_WORD_SCORE;
      }

      best = WORD_PREFIX_SCORE;
    }

    start = start < haystack.length ? haystack.indexOf(token, start + 1) : -1;
  }

  return best;
}

function scoreRow(row: CnfSearchRow, tokens: readonly string[], language: CnfLanguage): number {
  const primary = language === 'fr' ? row.fr : row.en;
  const otherPrimary = language === 'fr' ? row.en : row.fr;
  const alternate = language === 'fr' ? row.altFr : row.altEn;
  const otherAlternate = language === 'fr' ? row.altEn : row.altFr;

  let total = 0;
  let everyTokenInPrimary = true;
  for (const token of tokens) {
    const inPrimary = wordScore(primary, token) * FIELD_WEIGHT.primary;
    const best = Math.max(
      inPrimary,
      wordScore(otherPrimary, token) * FIELD_WEIGHT.otherPrimary,
      wordScore(alternate, token) * FIELD_WEIGHT.alternate,
      wordScore(otherAlternate, token) * FIELD_WEIGHT.otherAlternate
    );
    if (best === 0) {
      return 0;
    }

    everyTokenInPrimary &&= inPrimary > 0;
    total += best;
  }

  if (primary.startsWith(tokens[0])) {
    total += LEADING_WORD_BONUS;
  }

  if (everyTokenInPrimary) {
    total += SINGLE_FIELD_BONUS;
  }

  return total - primary.split(' ').length * WORD_COUNT_PENALTY;
}

export function searchCnf(
  catalogue: CnfCatalogue,
  query: string,
  language: CnfLanguage
): CnfFood[] {
  const tokens = normalizeCnfText(query)
    .split(' ')
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return [];
  }

  const ranked: { food: CnfFood; score: number; length: number }[] = [];
  catalogue.search.forEach((row, index) => {
    const score = scoreRow(row, tokens, language);
    if (score > 0) {
      ranked.push({
        food: catalogue.foods[index],
        score,
        length: (language === 'fr' ? row.fr : row.en).length,
      });
    }
  });

  ranked.sort((a, b) => b.score - a.score || a.length - b.length || a.food.code - b.food.code);

  return ranked.map(({ food }) => food);
}
