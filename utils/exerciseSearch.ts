import { stripDiacritics } from '@/utils/textTokens';

/**
 * Anything that separates words: whitespace, ASCII punctuation (which includes `%` and `_`, the
 * two LIKE wildcards), Latin-1 punctuation and symbols, and the General Punctuation block.
 * Everything else — a letter in ANY script — is kept. This deliberately avoids `\p{L}`: it is
 * not used anywhere else in the app and Hermes support is not worth betting search on.
 */
const WORD_SEPARATORS = /[\s!-/:-@[-`{-~ -¿×÷ -⁯]+/g;

export function normalizeExerciseText(text: string): string {
  return stripDiacritics(text.toLowerCase()).replace(WORD_SEPARATORS, ' ').trim();
}

export function stemToken(token: string): string {
  if (token.length <= 3) {
    return token;
  }

  if (token.endsWith('ies') && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }

  if (/[^aeiou]yes$/.test(token)) {
    return `${token.slice(0, -3)}y`;
  }

  if (/(ss|sh|ch|x|z)es$/.test(token)) {
    return token.slice(0, -2);
  }

  if (token.endsWith('ss') || token.endsWith('us') || token.endsWith('is')) {
    return token;
  }

  if (token.endsWith('s')) {
    return token.slice(0, -1);
  }

  return token;
}

export function tokenizeExerciseText(text: string): string[] {
  return normalizeExerciseText(text)
    .split(' ')
    .filter((word) => word.length > 0)
    .map(stemToken);
}

export const EXERCISE_ABBREVIATIONS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  db: [['dumbbell']],
  dbs: [['dumbbell']],
  bb: [['barbell']],
  kb: [['kettlebell']],
  kbs: [['kettlebell']],
  bw: [['bodyweight'], ['body', 'weight']],
  dl: [['deadlift']],
  rdl: [['romanian', 'deadlift']],
  rdls: [['romanian', 'deadlift']],
  sldl: [['stiff', 'leg', 'deadlift']],
  ohp: [
    ['overhead', 'press'],
    ['military', 'press'],
    ['shoulder', 'press'],
  ],
  ghr: [['glute', 'ham', 'raise']],
};

export type ExerciseSearchTerm = string[][];

export function exerciseSearchTerms(query: string): ExerciseSearchTerm[] {
  return normalizeExerciseText(query)
    .split(' ')
    .filter((word) => word.length > 0)
    .map((word) => {
      const expansions = EXERCISE_ABBREVIATIONS[word];
      if (!expansions) {
        return [[stemToken(word)]];
      }

      const alternatives: ExerciseSearchTerm = [[` ${stemToken(word)} `]];
      for (const expansion of expansions) {
        alternatives.push(expansion.map(stemToken));
      }

      return alternatives;
    });
}

interface SearchTextSource {
  names: readonly string[];
  aliases?: readonly string[];
}

export function buildExerciseSearchText({ names, aliases = [] }: SearchTextSource): string {
  const words = new Set<string>();
  for (const text of [...names, ...aliases]) {
    const tokens = tokenizeExerciseText(text);
    for (const token of tokens) {
      words.add(token);
    }

    if (tokens.length > 1) {
      words.add(tokens.join(''));
    }
  }

  return words.size === 0 ? '' : ` ${[...words].join(' ')} `;
}

export function matchesExerciseSearch(
  searchText: string,
  terms: readonly ExerciseSearchTerm[]
): boolean {
  return terms.every((term) =>
    term.some((alternative) => alternative.every((word) => searchText.includes(word)))
  );
}

interface NamedExercise {
  name: string;
  searchText?: string | null;
}

export function findExerciseByName<T extends NamedExercise>(
  candidates: readonly T[],
  query: string
): T | undefined {
  const key = tokenizeExerciseText(query).join(' ');
  if (!key) {
    return undefined;
  }

  const exact = candidates.find(
    (candidate) => tokenizeExerciseText(candidate.name).join(' ') === key
  );
  if (exact) {
    return exact;
  }

  const terms = exerciseSearchTerms(query);
  const matches = candidates.filter((candidate) =>
    matchesExerciseSearch(
      candidate.searchText || buildExerciseSearchText({ names: [candidate.name] }),
      terms
    )
  );
  return matches.length === 1 ? matches[0] : undefined;
}
