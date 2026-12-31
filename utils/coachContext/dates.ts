import { localCalendarDayDate, localCalendarDayPlusDays } from '@/utils/calendarDate';
import {
  DATE_LEXICONS,
  type DateLexiconCode,
  type DateLexiconData,
} from '@/utils/coachContext/dateLexicon';
import type { DateReference } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

type Tokens = readonly string[];

type DaysAgoTemplate = { before: Tokens; after: Tokens };

type CompiledLexicon = {
  today: Tokens[];
  yesterday: Tokens[];
  dayBeforeYesterday: Tokens[];
  tomorrow: Tokens[];
  morning: Tokens[];
  daysAgo: DaysAgoTemplate[];
  weekdays: Tokens[][];
  last: Tokens[];
  thisWord: Tokens[];
  week: Tokens[];
};

const FALLBACK_CODE: DateLexiconCode = 'en-us';
const PRIMARY_LANGUAGE_CODES = new Map<string, DateLexiconCode>([
  ['en', 'en-us'],
  ['es', 'es-es'],
  ['nl', 'nl-nl'],
  ['pt', 'pt-br'],
  ['ru', 'ru-ru'],
  ['de', 'de-de'],
  ['fr', 'fr-fr'],
  ['it', 'it-it'],
  ['pl', 'pl-pl'],
  ['tr', 'tr-tr'],
  ['zh', 'zh-cn'],
]);
const LEXICON_CODES = Object.keys(DATE_LEXICONS) as DateLexiconCode[];
const DAYS_AGO_PLACEHOLDER = '{n}';
const DAYS_PER_WEEK = 7;
const COMBINING_MARKS_START = 0x0300;
const COMBINING_MARKS_END = 0x036f;
const DIGITS_ONLY = /^\d+$/;

const compiledLexicons = new Map<DateLexiconCode, CompiledLexicon>();

function isCombiningMark(char: string): boolean {
  const code = char.charCodeAt(0);
  return code >= COMBINING_MARKS_START && code <= COMBINING_MARKS_END;
}

function foldTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .split('')
    .filter((char) => !isCombiningMark(char))
    .join('')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/ı/g, 'i')
    .replace(/[\u3400-\u9fff]/g, ' $& ')
    .replace(/[^a-z0-9Ѐ-ӿ\u3400-\u9fff]+/g, ' ')
    .trim()
    .split(' ')
    .filter((token) => token.length > 0);
}

function phrasesOf(list: readonly string[]): Tokens[] {
  return list.map((text) => foldTokens(text)).filter((phrase) => phrase.length > 0);
}

function daysAgoTemplatesOf(list: readonly string[]): DaysAgoTemplate[] {
  return list.flatMap((template) => {
    const parts = template.split(DAYS_AGO_PLACEHOLDER);
    if (parts.length !== 2) {
      return [];
    }

    return [{ before: foldTokens(parts[0]), after: foldTokens(parts[1]) }];
  });
}

function compile(data: DateLexiconData): CompiledLexicon {
  return {
    today: phrasesOf(data.today),
    yesterday: phrasesOf(data.yesterday),
    dayBeforeYesterday: phrasesOf(data.dayBeforeYesterday),
    tomorrow: phrasesOf(data.tomorrow),
    morning: phrasesOf(data.morningPhrases ?? []),
    daysAgo: daysAgoTemplatesOf(data.daysAgo),
    weekdays: data.weekdays.map((forms) => phrasesOf(forms)),
    last: phrasesOf(data.last),
    thisWord: phrasesOf(data.thisWord),
    week: phrasesOf(data.week),
  };
}

function lexiconFor(code: DateLexiconCode): CompiledLexicon {
  const cached = compiledLexicons.get(code);
  if (cached) {
    return cached;
  }

  const compiled = compile(DATE_LEXICONS[code]);
  compiledLexicons.set(code, compiled);
  return compiled;
}

function lexiconCodeFor(language: string): DateLexiconCode {
  const normalized = language.trim().toLowerCase().replace('_', '-');
  const exact = LEXICON_CODES.find((code) => code === normalized);
  if (exact) {
    return exact;
  }

  const primary = normalized.split('-')[0];
  return PRIMARY_LANGUAGE_CODES.get(primary) ?? FALLBACK_CODE;
}

function matchesAt(tokens: Tokens, index: number, phrase: Tokens): boolean {
  if (index < 0 || index + phrase.length > tokens.length) {
    return false;
  }

  return phrase.every((part, offset) => tokens[index + offset] === part);
}

function containsPhrase(tokens: Tokens, phrase: Tokens): boolean {
  return tokens.some((_, index) => matchesAt(tokens, index, phrase));
}

function containsAny(tokens: Tokens, phrases: Tokens[]): boolean {
  return phrases.some((phrase) => containsPhrase(tokens, phrase));
}

function withoutPhrases(tokens: Tokens, phrases: Tokens[]): Tokens {
  return tokens.filter(
    (_, index) =>
      !phrases.some((phrase) =>
        phrase.some((__, offset) => matchesAt(tokens, index - offset, phrase))
      )
  );
}

function daysAgoValues(tokens: Tokens, templates: DaysAgoTemplate[]): number[] {
  const values: number[] = [];
  tokens.forEach((token, index) => {
    if (!DIGITS_ONLY.test(token)) {
      return;
    }

    const days = Number(token);
    if (days < 1 || days > coachRules.retrieval.dateMaxDaysAgo || String(days) !== token) {
      return;
    }

    const fits = templates.some(
      (template) =>
        matchesAt(tokens, index - template.before.length, template.before) &&
        matchesAt(tokens, index + 1, template.after)
    );
    if (fits && !values.includes(days)) {
      values.push(days);
    }
  });
  return values;
}

function weekdayIndexes(tokens: Tokens, weekdays: Tokens[][]): number[] {
  const found: number[] = [];
  weekdays.forEach((forms, index) => {
    if (containsAny(tokens, forms)) {
      found.push(index);
    }
  });
  return found;
}

function mondayFirstOffset(day: Date): number {
  return (day.getDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
}

function dayReference(today: Date, deltaDays: number): DateReference {
  return { kind: 'day', day: localCalendarDayPlusDays(today, deltaDays) };
}

function lastWeekday(today: Date, weekday: number, strictlyBefore: boolean): DateReference {
  let back = (mondayFirstOffset(today) - weekday + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  if (strictlyBefore && back === 0) {
    back = DAYS_PER_WEEK;
  }

  return dayReference(today, -back);
}

function resolveWith(tokens: Tokens, lexicon: CompiledLexicon, now: Date): DateReference | null {
  const today = localCalendarDayDate(now);

  const daysAgo = daysAgoValues(tokens, lexicon.daysAgo);
  if (daysAgo.length === 1) {
    return dayReference(today, -daysAgo[0]);
  }

  if (daysAgo.length > 1) {
    return null;
  }

  if (containsAny(tokens, lexicon.dayBeforeYesterday)) {
    return dayReference(today, -2);
  }

  if (containsAny(tokens, lexicon.yesterday)) {
    return dayReference(today, -1);
  }

  if (containsAny(tokens, lexicon.tomorrow) && !containsAny(tokens, lexicon.morning)) {
    return dayReference(today, 1);
  }

  if (containsAny(tokens, lexicon.today)) {
    return dayReference(today, 0);
  }

  const hasLast = containsAny(tokens, lexicon.last);
  const hasWeek = containsAny(withoutPhrases(tokens, lexicon.weekdays.flat()), lexicon.week);
  const monday = localCalendarDayPlusDays(today, -mondayFirstOffset(today));
  if (hasWeek && hasLast) {
    return {
      kind: 'range',
      from: localCalendarDayPlusDays(monday, -DAYS_PER_WEEK),
      to: localCalendarDayPlusDays(monday, -1),
    };
  }

  if (hasWeek && containsAny(tokens, lexicon.thisWord)) {
    return { kind: 'range', from: monday, to: today };
  }

  const weekdays = weekdayIndexes(tokens, lexicon.weekdays);
  if (weekdays.length !== 1) {
    return null;
  }

  return lastWeekday(today, weekdays[0], hasLast);
}

export function parseDateReference(
  message: string,
  language: string,
  now: Date
): DateReference | null {
  const tokens = foldTokens(message);
  if (tokens.length === 0) {
    return null;
  }

  const code = lexiconCodeFor(language);
  const reference = resolveWith(tokens, lexiconFor(code), now);
  if (reference || code === FALLBACK_CODE) {
    return reference;
  }

  return resolveWith(tokens, lexiconFor(FALLBACK_CODE), now);
}
