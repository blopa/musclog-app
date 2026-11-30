/**
 * Whether what a model put in a free slot was actually said. A small model fills slots from its
 * examples, so a food that appears nowhere in the transcript is not a request, and note words that
 * were never spoken are not the person's note. Pure; no Unicode property escapes (Hermes), so
 * accents are folded through NFD and the combining-mark range.
 */

import { foldSpoken } from '@/utils/textTokens';

const SEPARATORS = /[\s.,;:!?¡¿'"“”‘’()[\]{}/\\\-–—+&*]+/;
const MIN_MATCH_CHARS = 3;
const MIN_LENGTH_SHARE = 2 / 3;
const MIN_SAID_SHARE = 0.8;

function wordsOf(text: string): string[] {
  return foldSpoken(text)
    .split(SEPARATORS)
    .filter((word) => word.length > 0);
}

function wordsMatch(a: string, b: string): boolean {
  if (a === b) {
    return true;
  }

  const [short, long] = a.length <= b.length ? [a, b] : [b, a];

  return (
    short.length >= MIN_MATCH_CHARS &&
    short.length >= long.length * MIN_LENGTH_SHARE &&
    long.includes(short)
  );
}

export function isFoodSaid(food: string, transcript: string): boolean {
  const foodWords = wordsOf(food);
  if (foodWords.length === 0) {
    return false;
  }

  const spokenWords = wordsOf(transcript);
  if (foodWords.length > 1 && spokenWords.join('').includes(foodWords.join(''))) {
    return true;
  }

  const longWords = foodWords.filter((word) => word.length >= MIN_MATCH_CHARS);
  if (longWords.length === 0) {
    return foodWords.some((word) => spokenWords.includes(word));
  }

  return longWords.some((word) => spokenWords.some((spoken) => wordsMatch(word, spoken)));
}

export function isMostlySaid(text: string, transcript: string): boolean {
  const words = wordsOf(text);
  if (words.length === 0) {
    return false;
  }

  const spokenWords = wordsOf(transcript);
  const said = words.filter((word) => spokenWords.some((spoken) => wordsMatch(word, spoken)));

  return said.length >= words.length * MIN_SAID_SHARE;
}
