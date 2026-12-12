// Hermes does not support Unicode property escapes.

import { MAX_REST_SECONDS, REST_SECONDS_STEP } from '@/constants/restTimer';
import { normalizeNote } from '@/utils/noteText';
import { clampRestSeconds } from '@/utils/restTimer';
import {
  DECIMAL_WORDS,
  foldSpoken,
  halfLengthAt,
  isArticle,
  isConnector,
  isHalf,
  isNumberWord,
  normalizeSpoken,
  readFigure,
  type SpokenLexeme,
  type SpokenRead,
  spokenWords,
  tokenizeSpoken,
} from '@/utils/voiceCommand/spokenNumbers';
import { weightUnitOfWord } from '@/utils/voiceCommand/spokenWeight';
import type { VoiceWeightUnit } from '@/utils/voiceCommand/types';
import type {
  ParsedLogSet,
  ParsedRestTimer,
  WorkoutVoiceCommandClass,
  WorkoutVoiceResolution,
} from '@/utils/workoutVoice/types';

const MAX_SET_REPS = 999;
const MAX_SET_WEIGHT = 2000;
const MIN_RIR = 0;
const MAX_RIR = 9;
const MIN_RPE = 1;
const MAX_RPE = 10;
const MAX_START_REST_SECONDS = 3600;

const ZERO_WORDS = spokenWords('zero null nul cero ноль нуль sıfır sifir');
const ONE_AND_HALF_WORDS = spokenWords('anderhalve');
const CENT_WORDS = spokenWords('cent cents');

const NEGATIVE_WORDS = spokenWords('minus negative');

const NOT_THIS_WORDS = spokenWords('not no nicht niet pas non nao não nie не');
const NOT_THIS_AFTER_WORDS = spokenWords('degil değil');

const SMALLEST_UNLABELLED_WEIGHT = 5;

const REPS_WORDS = spokenWords(
  'rep reps repetition repetitions wdh wiederholung wiederholungen repe repes repeticion repeticiones fois ripetizione ripetizioni volte volta herhaling herhalingen keer powt powtorzen powtorzenia powtorzenie razy raz repeticao repeticoes vezes vez повт повтор повторения повторений повтора повторение раз раза tekrar kez defa kere'
);

const WEIGHT_WORDS = spokenWords(
  'weight peso gewicht poids charge carico ciezar ciezaru waga wagi obciazenie carga вес весом веса agirlik ağırlık agirligi ağırlığı agirlikla ağırlıkla'
);

const RIR_WORDS = spokenWords('rir рир');
const RPE_WORDS = spokenWords('rpe рпе');

const RIR_SINGLE_AFTER_WORDS = spokenWords(
  'rir рир left spare ubrig übrig over zapasu запас резерв yedekte yedek kaldi kaldı'
);

const RIR_SINGLE_BEFORE_WORDS = spokenWords(
  'rir рир reserve reserva riserva marge zapas резерв запас yedekte yedek'
);

const RIR_PHRASES: readonly (readonly string[])[] = [
  ['reps', 'in', 'reserve'],
  ['in', 'reserve'],
  ['in', 'the', 'tank'],
  ['left', 'in', 'the', 'tank'],
  ['to', 'spare'],
  ['im', 'tank'],
  ['noch', 'drin'],
  ['en', 'reserva'],
  ['de', 'reserva'],
  ['en', 'el', 'tanque'],
  ['en', 'recamara'],
  ['de', 'marge'],
  ['en', 'marge'],
  ['in', 'riserva'],
  ['di', 'riserva'],
  ['di', 'margine'],
  ['in', 'margine'],
  ['in', 'de', 'tank'],
  ['w', 'zapasie'],
  ['w', 'rezerwie'],
  ['na', 'reserva'],
  ['em', 'reserva'],
  ['sobrando'],
  ['в', 'запасе'],
  ['в', 'резерве'],
];

const BODY_SIDE_WORDS = spokenWords('arm arms leg legs side hand hands');

const FAILURE_PHRASES: readonly (readonly string[])[] = [
  ['bis', 'zum', 'muskelversagen'],
  ['zum', 'muskelversagen'],
  ['bis', 'zum', 'versagen'],
  ['hasta', 'el', 'fallo'],
  ['al', 'fallo'],
  ['jusqu', 'a', 'l', 'echec'],
  ['a', 'l', 'echec'],
  ['fino', 'a', 'cedimento'],
  ['al', 'cedimento'],
  ['a', 'cedimento'],
  ['tot', 'spierfalen'],
  ['tot', 'falen'],
  ['do', 'zalamania'],
  ['do', 'załamania'],
  ['do', 'upadku'],
  ['ate', 'a', 'falha'],
  ['a', 'falha'],
  ['до', 'отказа'],
  ['в', 'отказ'],
  ['tukenise', 'kadar'],
  ['tükenişe', 'kadar'],
  ['tukenene', 'kadar'],
  ['tükenene', 'kadar'],
  ['to', 'failure'],
  ['till', 'failure'],
  ['until', 'failure'],
  ['at', 'failure'],
];

const FAILURE_SINGLE_WORDS = spokenWords(
  'failure muskelversagen echec cedimento zalamania załamania отказ отказа tukenise tükenişe'
);

const JOIN_PREP_WORDS = spokenWords('at of in to de von du di van z na на a');

const REPS_FIRST_JOINERS = spokenWords('at with con mit avec met z ze com с ile bei a');
const WEIGHT_FIRST_JOINERS = spokenWords(
  'for por per на x by fur für pour voor dla para mal times'
);

type Figure = {
  value: number;
  start: number;
  end: number;
  negative: boolean;
};

type SlotKind = 'reps' | 'weight' | 'rir' | 'rpe';

type LabelledSlot = {
  kind: SlotKind;
  value: number;
  unit: VoiceWeightUnit | null;
};

function readFrenchUnderHundred(tokens: SpokenLexeme[], index: number): SpokenRead | null {
  const first = tokens[index];
  const second = tokens[index + 1];
  if (first?.word === 'quatre' && (second?.word === 'vingt' || second?.word === 'vingts')) {
    const next = index + 2;
    if (tokens[next]?.word === 'et' && tokens[next + 1]?.value === 1) {
      return { value: 81, length: 4 };
    }

    const tail = tokens[next];
    if (tail?.word === 'dix') {
      const ones = tokens[next + 1];
      if (isNumberWord(ones) && ones.value >= 7 && ones.value <= 9) {
        return { value: 90 + ones.value, length: 4 };
      }

      return { value: 90, length: 3 };
    }

    if (isNumberWord(tail) && Number.isInteger(tail.value) && tail.value >= 1 && tail.value <= 19) {
      return { value: 80 + tail.value, length: 3 };
    }

    return { value: 80, length: 2 };
  }

  if (first?.word === 'soixante') {
    const hasEt = second?.word === 'et';
    const at = index + (hasEt ? 2 : 1);
    const tail = tokens[at];
    if (tail?.word === 'dix') {
      const ones = tokens[at + 1];
      if (isNumberWord(ones) && ones.value >= 7 && ones.value <= 9) {
        return { value: 70 + ones.value, length: at - index + 2 };
      }

      return { value: 70, length: at - index + 1 };
    }

    if (
      isNumberWord(tail) &&
      Number.isInteger(tail.value) &&
      tail.value >= 11 &&
      tail.value <= 19
    ) {
      return { value: 60 + tail.value, length: at - index + 1 };
    }
  }

  return null;
}

function readFrenchCompound(tokens: SpokenLexeme[], index: number): SpokenRead | null {
  const direct = readFrenchUnderHundred(tokens, index);
  if (direct) {
    return direct;
  }

  const token = tokens[index];
  if (token && CENT_WORDS.has(token.word)) {
    const rest = readFrenchUnderHundred(tokens, index + 1);
    return rest ? { value: 100 + rest.value, length: 1 + rest.length } : { value: 100, length: 1 };
  }

  if (
    isNumberWord(token) &&
    Number.isInteger(token.value) &&
    token.value >= 1 &&
    token.value <= 9 &&
    CENT_WORDS.has(tokens[index + 1]?.word ?? '')
  ) {
    const base = token.value * 100;
    const rest = readFrenchUnderHundred(tokens, index + 2);
    if (rest) {
      return { value: base + rest.value, length: 2 + rest.length };
    }

    if (tokens[index + 1]?.word === 'cents') {
      return { value: base, length: 2 };
    }
  }

  return null;
}

function appendDecimalTail(tokens: SpokenLexeme[], whole: SpokenRead, index: number): SpokenRead {
  const next = index + whole.length;
  const half = halfLengthAt(tokens, next);
  if (half > 0) {
    return { value: whole.value + 0.5, length: whole.length + half };
  }

  if (!Number.isInteger(whole.value) || !DECIMAL_WORDS.has(tokens[next]?.word ?? '')) {
    return whole;
  }

  let text = '';
  let length = 0;
  for (const token of tokens.slice(next + 1)) {
    if (token.kind === 'digits' && /^\d+$/.test(token.raw)) {
      text += token.raw;
    } else if (isNumberWord(token) && Number.isInteger(token.value) && token.value < 10) {
      text += String(token.value);
    } else if (ZERO_WORDS.has(token.word)) {
      text += '0';
    } else {
      break;
    }

    length += 1;
  }

  return text === ''
    ? whole
    : { value: Number(`${whole.value}.${text}`), length: whole.length + 1 + length };
}

function readWorkoutFigure(tokens: SpokenLexeme[], index: number): SpokenRead | null {
  const french = readFrenchCompound(tokens, index);
  if (french) {
    return appendDecimalTail(tokens, french, index);
  }

  const token = tokens[index];
  if (token?.kind === 'word' && ZERO_WORDS.has(token.word)) {
    return appendDecimalTail(tokens, { value: 0, length: 1 }, index);
  }

  if (token?.kind === 'word' && ONE_AND_HALF_WORDS.has(token.word)) {
    return { value: 1.5, length: 1 };
  }

  return readFigure(tokens, index);
}

function hasAttachedMinus(norm: string, tokenStart: number): boolean {
  const pos = tokenStart - 1;
  if (pos < 0 || norm[pos] !== '-') {
    return false;
  }

  return pos === 0 || !/[a-z0-9ß-ɏЀ-ӿ]/.test(norm[pos - 1]);
}

function extractFigures(tokens: SpokenLexeme[], norm: string, checkNegWords: boolean): Figure[] {
  const figures: Figure[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.kind === 'clock' || token.kind === 'symbol' || token.kind === 'quote') {
      continue;
    }

    const read = readWorkoutFigure(tokens, index);
    if (!read) {
      continue;
    }

    const prevWord = index > 0 ? tokens[index - 1]?.word : undefined;
    const negWord = checkNegWords && prevWord !== undefined && NEGATIVE_WORDS.has(prevWord);
    const negative = hasAttachedMinus(norm, token.start) || negWord;
    const value = negative ? -read.value : read.value;
    figures.push({ value, start: index, end: index + read.length, negative });
    index += read.length - 1;
  }

  return figures;
}

function matchPhraseAt(
  tokens: SpokenLexeme[],
  start: number,
  phrases: readonly (readonly string[])[],
  used: ReadonlySet<number>
): number {
  for (const phrase of phrases) {
    if (start + phrase.length > tokens.length) {
      continue;
    }

    let ok = true;
    for (let offset = 0; offset < phrase.length; offset += 1) {
      const idx = start + offset;
      const tok = tokens[idx];
      if (used.has(idx) || tok?.kind !== 'word' || tok.word !== phrase[offset]) {
        ok = false;
        break;
      }
    }

    if (ok) {
      return phrase.length;
    }
  }

  return 0;
}

function matchPhraseEndingAt(
  tokens: SpokenLexeme[],
  endInclusive: number,
  phrases: readonly (readonly string[])[],
  used: ReadonlySet<number>
): number {
  for (const phrase of phrases) {
    const start = endInclusive - phrase.length + 1;
    if (start < 0) {
      continue;
    }

    let ok = true;
    for (let offset = 0; offset < phrase.length; offset += 1) {
      const idx = start + offset;
      const tok = tokens[idx];
      if (used.has(idx) || tok?.kind !== 'word' || tok.word !== phrase[offset]) {
        ok = false;
        break;
      }
    }

    if (ok) {
      return phrase.length;
    }
  }

  return 0;
}

function markUsed(used: Set<number>, from: number, count: number): void {
  for (let offset = 0; offset < count; offset += 1) {
    used.add(from + offset);
  }
}

function detectFailureCues(tokens: SpokenLexeme[], used: Set<number>): boolean {
  let found = false;
  for (let index = 0; index < tokens.length; index += 1) {
    if (used.has(index) || tokens[index].kind !== 'word') {
      continue;
    }

    const phraseLen = matchPhraseAt(tokens, index, FAILURE_PHRASES, used);
    if (phraseLen > 0) {
      markUsed(used, index, phraseLen);
      found = true;
      index += phraseLen - 1;
      continue;
    }

    if (FAILURE_SINGLE_WORDS.has(tokens[index].word)) {
      used.add(index);
      found = true;
    }
  }

  return found;
}

function effortWordClaimsNext(tokens: SpokenLexeme[], wordIndex: number): boolean {
  const word = tokens[wordIndex].word;
  if (!RIR_WORDS.has(word) && !RPE_WORDS.has(word)) {
    return false;
  }

  const read = readWorkoutFigure(tokens, wordIndex + 1);
  if (!read) {
    return false;
  }

  const tail = tokens[wordIndex + 1 + read.length]?.word ?? '';

  return !weightUnitOfWord(tail) && !WEIGHT_WORDS.has(tail) && !REPS_WORDS.has(tail);
}

function tryClassifyRirOrRpe(
  tokens: SpokenLexeme[],
  figure: Figure,
  used: Set<number>
): LabelledSlot | null {
  const after = figure.end;
  if (
    after < tokens.length &&
    !used.has(after) &&
    tokens[after].kind === 'word' &&
    !effortWordClaimsNext(tokens, after)
  ) {
    if (REPS_WORDS.has(tokens[after].word)) {
      const rirAfterReps = matchPhraseAt(tokens, after + 1, RIR_PHRASES, used);
      if (rirAfterReps > 0) {
        used.add(after);
        markUsed(used, after + 1, rirAfterReps);
        return { kind: 'rir', value: figure.value, unit: null };
      }

      const nextAfterReps = tokens[after + 1];
      if (
        nextAfterReps &&
        !used.has(after + 1) &&
        nextAfterReps.kind === 'word' &&
        RIR_SINGLE_AFTER_WORDS.has(nextAfterReps.word) &&
        !(nextAfterReps.word === 'left' && BODY_SIDE_WORDS.has(tokens[after + 2]?.word ?? ''))
      ) {
        used.add(after);
        used.add(after + 1);
        return { kind: 'rir', value: figure.value, unit: null };
      }
    }

    const rirPhraseLen = matchPhraseAt(tokens, after, RIR_PHRASES, used);
    if (rirPhraseLen > 0) {
      markUsed(used, after, rirPhraseLen);
      return { kind: 'rir', value: figure.value, unit: null };
    }

    const afterWord = tokens[after].word;
    if (RPE_WORDS.has(afterWord)) {
      used.add(after);
      return { kind: 'rpe', value: figure.value, unit: null };
    }

    if (
      RIR_SINGLE_AFTER_WORDS.has(afterWord) &&
      !(afterWord === 'left' && BODY_SIDE_WORDS.has(tokens[after + 1]?.word ?? ''))
    ) {
      used.add(after);
      return { kind: 'rir', value: figure.value, unit: null };
    }
  }

  const before = figure.start - 1;
  if (before >= 0 && !used.has(before) && tokens[before].kind === 'word') {
    const beforeWord = tokens[before].word;
    if (RIR_WORDS.has(beforeWord)) {
      used.add(before);
      return { kind: 'rir', value: figure.value, unit: null };
    }

    if (RPE_WORDS.has(beforeWord)) {
      used.add(before);
      return { kind: 'rpe', value: figure.value, unit: null };
    }

    const rirPhraseBefore = matchPhraseEndingAt(tokens, before, RIR_PHRASES, used);
    if (rirPhraseBefore > 0) {
      markUsed(used, before - rirPhraseBefore + 1, rirPhraseBefore);
      return { kind: 'rir', value: figure.value, unit: null };
    }

    if (RIR_SINGLE_BEFORE_WORDS.has(beforeWord)) {
      used.add(before);
      return { kind: 'rir', value: figure.value, unit: null };
    }
  }

  return null;
}

function tryClassifyWeight(
  tokens: SpokenLexeme[],
  figure: Figure,
  used: Set<number>
): LabelledSlot | null {
  const after = figure.end;
  if (after < tokens.length && !used.has(after) && tokens[after].kind === 'word') {
    const unit = weightUnitOfWord(tokens[after].word);
    if (unit) {
      used.add(after);
      return { kind: 'weight', value: figure.value, unit };
    }

    if (WEIGHT_WORDS.has(tokens[after].word)) {
      used.add(after);
      return { kind: 'weight', value: figure.value, unit: null };
    }
  }

  const before = figure.start - 1;
  if (before >= 0 && !used.has(before) && tokens[before].kind === 'word') {
    const beforeWord = tokens[before].word;
    const unit = weightUnitOfWord(beforeWord);
    if (unit) {
      used.add(before);
      return { kind: 'weight', value: figure.value, unit };
    }

    if (WEIGHT_WORDS.has(beforeWord)) {
      used.add(before);
      return { kind: 'weight', value: figure.value, unit: null };
    }

    if (
      before >= 1 &&
      !used.has(before - 1) &&
      JOIN_PREP_WORDS.has(beforeWord) &&
      WEIGHT_WORDS.has(tokens[before - 1].word)
    ) {
      used.add(before - 1);
      used.add(before);
      return { kind: 'weight', value: figure.value, unit: null };
    }
  }

  return null;
}

function tryClassifyReps(
  tokens: SpokenLexeme[],
  figure: Figure,
  used: Set<number>
): LabelledSlot | null {
  const after = figure.end;
  if (
    after < tokens.length &&
    !used.has(after) &&
    tokens[after].kind === 'word' &&
    REPS_WORDS.has(tokens[after].word)
  ) {
    used.add(after);
    return { kind: 'reps', value: figure.value, unit: null };
  }

  const before = figure.start - 1;
  if (before >= 0 && !used.has(before) && tokens[before].kind === 'word') {
    if (REPS_WORDS.has(tokens[before].word)) {
      used.add(before);
      return { kind: 'reps', value: figure.value, unit: null };
    }

    if (
      before >= 1 &&
      !used.has(before - 1) &&
      JOIN_PREP_WORDS.has(tokens[before].word) &&
      REPS_WORDS.has(tokens[before - 1].word)
    ) {
      used.add(before - 1);
      used.add(before);
      return { kind: 'reps', value: figure.value, unit: null };
    }
  }

  return null;
}

function isValidReps(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_SET_REPS;
}

function isValidWeight(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_SET_WEIGHT;
}

function isValidRir(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_RIR && value <= MAX_RIR;
}

function isValidRpe(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_RPE && value <= MAX_RPE;
}

function resolvePairOrder(
  tokens: SpokenLexeme[],
  norm: string,
  first: Figure,
  second: Figure
): 'repsFirst' | 'weightFirst' | null {
  const betweenTokens = tokens.slice(first.end, second.start);
  for (const tok of betweenTokens) {
    if (tok.kind === 'word') {
      if (REPS_FIRST_JOINERS.has(tok.word)) {
        return 'repsFirst';
      }

      if (WEIGHT_FIRST_JOINERS.has(tok.word)) {
        return 'weightFirst';
      }
    }
  }

  const startOffset = tokens[first.end - 1]?.end ?? 0;
  const endOffset = tokens[second.start]?.start ?? startOffset;
  const rawBetween = norm.slice(startOffset, endOffset);
  if (rawBetween.includes('*') || rawBetween.includes('×')) {
    return 'weightFirst';
  }

  return null;
}

export function parseLogSet(transcript: string): ParsedLogSet | null {
  const norm = normalizeSpoken(transcript);
  const tokens = tokenizeSpoken(transcript).filter(
    (token) => token.kind !== 'clock' && token.kind !== 'quote'
  );
  if (tokens.length === 0) {
    return null;
  }

  const used = new Set<number>();
  const hasFailure = detectFailureCues(tokens, used);
  const figures = extractFigures(tokens, norm, true);

  let reps: number | null = null;
  let weight: { value: number; unit: VoiceWeightUnit | null } | null = null;
  let rir: number | null = hasFailure ? 0 : null;
  const unlabelled: Figure[] = [];

  for (const figure of figures) {
    const slot =
      tryClassifyRirOrRpe(tokens, figure, used) ??
      tryClassifyWeight(tokens, figure, used) ??
      tryClassifyReps(tokens, figure, used);

    if (!slot) {
      unlabelled.push(figure);
      continue;
    }

    if (slot.kind === 'reps') {
      if (!isValidReps(slot.value)) {
        return null;
      }

      if (reps !== null && reps !== slot.value) {
        return null;
      }

      reps = slot.value;
      continue;
    }

    if (slot.kind === 'weight') {
      if (!isValidWeight(slot.value)) {
        return null;
      }

      if (
        weight !== null &&
        (weight.value !== slot.value || (weight.unit && slot.unit && weight.unit !== slot.unit))
      ) {
        return null;
      }

      const existingUnit: VoiceWeightUnit | null = weight ? weight.unit : null;
      weight = { value: slot.value, unit: slot.unit ?? existingUnit };
      continue;
    }

    if (slot.kind === 'rpe') {
      if (!isValidRpe(slot.value)) {
        return null;
      }

      const convertedRir = Math.round((MAX_RPE - slot.value) * 10) / 10;
      if (rir !== null && rir !== convertedRir) {
        return null;
      }

      rir = convertedRir;
      continue;
    }

    if (!isValidRir(slot.value)) {
      return null;
    }

    if (rir !== null && rir !== slot.value) {
      return null;
    }

    rir = slot.value;
  }

  const spoken = unlabelled.filter(
    (figure) =>
      !NOT_THIS_WORDS.has(tokens[figure.start - 1]?.word ?? '') &&
      !NOT_THIS_AFTER_WORDS.has(tokens[figure.end]?.word ?? '')
  );
  const rewrites = spoken.some(
    (figure) =>
      tokens[figure.start - 1]?.word === 'to' &&
      REPS_WORDS.has(tokens[figure.start - 2]?.word ?? '')
  );
  if (rewrites) {
    return null;
  }

  if (spoken.length === 1) {
    const sole = spoken[0];
    if (weight !== null && reps === null) {
      if (!isValidReps(sole.value)) {
        return null;
      }

      reps = sole.value;
    } else if (reps !== null && weight === null) {
      if (!isValidWeight(sole.value)) {
        return null;
      }

      if (sole.value >= SMALLEST_UNLABELLED_WEIGHT) {
        weight = { value: sole.value, unit: null };
      }
    } else {
      return null;
    }
  } else if (spoken.length === 2) {
    if (reps !== null || weight !== null) {
      return null;
    }

    const [first, second] = spoken;
    const order = resolvePairOrder(tokens, norm, first, second);
    if (!order) {
      return null;
    }

    const repsVal = order === 'repsFirst' ? first.value : second.value;
    const weightVal = order === 'repsFirst' ? second.value : first.value;
    if (!isValidReps(repsVal) || !isValidWeight(weightVal)) {
      return null;
    }

    reps = repsVal;
    weight = { value: weightVal, unit: null };
  } else if (spoken.length > 2) {
    return null;
  }

  if (reps === null && weight === null && rir === null) {
    return null;
  }

  return { reps, weight, rir };
}

// --- Rest timer parser ---

const DURATION_UNITS = new Map<string, number>([
  ...[
    ...spokenWords(
      'h hr hrs hour hours stunde stunden std uur uren uurtje hora horas heure heures ora ore godzina godziny godzine godzin godz час часа часов часу ч saat saatlik saatte'
    ),
  ].map((w) => [w, 3600] as const),
  ...[
    ...spokenWords(
      'min mins minute minutes minuten minuut minuutje minuutjes minuto minutos minuti minuta minuty minute minut мин минута минуты минуту минут dakika dakikalik dakikalık dakikada dk'
    ),
  ].map((w) => [w, 60] as const),
  ...[
    ...spokenWords(
      's sec secs second seconds sekunde sekunden sek seconde secondes seconden segundo segundos seg secondo secondi sekunda sekundy sekunde sekund сек секунда секунды секунду секунд saniye sn'
    ),
  ].map((w) => [w, 1] as const),
]);

const WHOLE_DURATION_WORDS = new Map<string, number>([
  ['полминуты', 30],
  ['полчаса', 1800],
  ['halfuur', 1800],
]);

const ADD_WORDS = spokenWords(
  'add plus more extra extend dazu mehr mas encore piu erbij meer wiecej mais еще ещё плюс daha'
);
const ADD_PREFIXES = [
  'fuge',
  'füge',
  'anad',
  'agreg',
  'suma',
  'ajout',
  'rajout',
  'aggiung',
  'voeg',
  'dodaj',
  'adicion',
  'добав',
  'ekle',
  'artir',
  'artır',
];

const SUB_WORDS = spokenWords(
  'subtract minus remove less cut shorten weniger resta menos moins meno minder eraf mniej минус меньше eksi'
);
const SUB_PREFIXES = [
  'abzieh',
  'quita',
  'enlev',
  'retir',
  'togl',
  'odejm',
  'tira',
  'subtra',
  'убер',
  'уменьш',
  'cikar',
  'cıkar',
  'çıkar',
  'azalt',
];

const SKIP_WORDS = spokenWords(
  'skip end clear done finish fertig omitir omite para parar deten passe passer saute sauter basta sla overslaan klaar pomin przerwij zatrzymaj anuluj koniec pula pular стоп хватит atla gec geç durdur bitir iptal'
);
const SKIP_PREFIXES = [
  'cancel',
  'uberspring',
  'überspring',
  'stop',
  'abbrech',
  'beend',
  'saltar',
  'salta',
  'termina',
  'termine',
  'acaba',
  'arret',
  'annul',
  'fini',
  'ferma',
  'пропуст',
  'останов',
  'отмен',
  'законч',
];

const REST_CUE_WORDS = spokenWords(
  'rest break pause timer countdown recovery erholung descanso pausa temporizador reloj cronometro repos minuteur chrono recuperation riposo recupero rust pauze przerwa przerwe przerwy odpoczynek stoper minutnik отдых пауза паузу таймер перерыв dinlenme dinlenmeyi mola sayac sayaç zamanlayici zamanlayıcı start begin go run starte starten beginne inicia iniciar empieza comienza lance lancer demarre demarrer avvia inizia beginnen uruchom zacznij comeca comecar начни начать запусти запустить старт baslat başlat basla başla'
);

function matchesCue(
  word: string,
  exactWords: ReadonlySet<string>,
  prefixes: readonly string[]
): boolean {
  return exactWords.has(word) || prefixes.some((prefix) => word.startsWith(prefix));
}

function durationUnitOf(word: string): number | null {
  return DURATION_UNITS.get(word) ?? null;
}

function halfAfterUnit(tokens: SpokenLexeme[], unitIndex: number): number | null {
  if (!isConnector(tokens[unitIndex + 1])) {
    return null;
  }

  let at = unitIndex + 2;
  if (isArticle(tokens[at])) {
    at += 1;
  }

  if (!isHalf(tokens[at])) {
    return null;
  }

  const next = at + (isArticle(tokens[at + 1]) ? 2 : 1);
  return next < tokens.length && durationUnitOf(tokens[next].word) !== null ? null : at;
}

type DurationQuantity = {
  factor: number;
  amount: number;
  from: number;
  to: number;
};

type DurationParseResult =
  | { kind: 'explicit'; seconds: number }
  | { kind: 'bare'; value: number }
  | { kind: 'none' }
  | { kind: 'invalid' };

function parseDurationFromTokens(tokens: SpokenLexeme[], norm: string): DurationParseResult {
  const used = new Set<number>();
  const quantities: DurationQuantity[] = [];

  const mark = (from: number, to: number) => {
    for (let idx = from; idx <= to; idx += 1) {
      used.add(idx);
    }
  };

  for (let index = 0; index < tokens.length; index += 1) {
    if (used.has(index)) {
      continue;
    }

    const token = tokens[index];
    if (token.kind === 'clock') {
      mark(index, index);
      if (token.value === null || token.value <= 0) {
        return { kind: 'invalid' };
      }

      quantities.push({ factor: 1, amount: token.value, from: index, to: index });
      if (tokens[index + 1]?.kind === 'word' && durationUnitOf(tokens[index + 1].word) !== null) {
        mark(index + 1, index + 1);
      }

      continue;
    }

    const wholeSeconds = WHOLE_DURATION_WORDS.get(token.word);
    if (wholeSeconds !== undefined) {
      mark(index, index);
      quantities.push({ factor: 1, amount: wholeSeconds, from: index, to: index });
      continue;
    }

    if (token.kind !== 'word') {
      continue;
    }

    const factor = durationUnitOf(token.word);
    if (factor === null) {
      continue;
    }

    // Look backward for a figure, half, or article
    let amount: number | null = null;
    let from = index;

    if (index > 0) {
      // Try finding the longest figure ending right at `index - 1`
      for (let start = 0; start < index; start += 1) {
        if (used.has(start)) {
          continue;
        }

        const read = readWorkoutFigure(tokens, start);
        if (read && start + read.length === index) {
          amount = hasAttachedMinus(norm, tokens[start].start) ? -read.value : read.value;
          from = start;
          break;
        }
      }

      if (amount === null && isHalf(tokens[index - 1]) && !used.has(index - 1)) {
        let at = index - 2;
        if (at >= 0 && isArticle(tokens[at])) {
          at -= 1;
        }

        if (at >= 0 && isConnector(tokens[at])) {
          at -= 1;
        }

        let wholeVal: number | null = null;
        if (at >= 0 && !used.has(at)) {
          for (let start = 0; start <= at; start += 1) {
            if (used.has(start)) {
              continue;
            }

            const read = readWorkoutFigure(tokens, start);
            if (read && start + read.length - 1 === at) {
              wholeVal = read.value;
              from = start;
              break;
            }
          }
        }

        if (wholeVal !== null) {
          amount = wholeVal + 0.5;
        } else {
          amount = 0.5;
          from = index - 1;
          if (from > 0 && isArticle(tokens[from - 1]) && !used.has(from - 1)) {
            from -= 1;
          }
        }
      } else if (amount === null && isArticle(tokens[index - 1]) && !used.has(index - 1)) {
        if (index >= 2 && isHalf(tokens[index - 2]) && !used.has(index - 2)) {
          amount = 0.5;
          from = index - 2;
        } else {
          amount = 1;
          from = index - 1;
        }
      }
    }

    const halfIdx = halfAfterUnit(tokens, index);
    if (amount === null && halfIdx !== null) {
      amount = 1;
    }

    if (amount === null) {
      continue;
    }

    const to = halfIdx ?? index;
    const totalAmount = amount + (halfIdx !== null ? 0.5 : 0);
    mark(from, to);
    quantities.push({ factor, amount: totalAmount, from, to });
  }

  if (quantities.length > 0) {
    // Handle trailing bare seconds after minutes (e.g. "2 minutes 30") or minutes after hours
    for (const q of quantities) {
      if (q.factor !== 60 && q.factor !== 3600) {
        continue;
      }

      const nextIdx = q.to + (isConnector(tokens[q.to + 1]) ? 2 : 1);
      if (nextIdx < tokens.length && !used.has(nextIdx)) {
        const read = readWorkoutFigure(tokens, nextIdx);
        if (read && Number.isInteger(read.value) && read.value > 0 && read.value < 60) {
          const nextAfter = nextIdx + read.length;
          const nextIsUnit =
            nextAfter < tokens.length && durationUnitOf(tokens[nextAfter].word) !== null;
          if (!nextIsUnit) {
            mark(nextIdx, nextIdx + read.length - 1);
            quantities.push({
              factor: q.factor / 60,
              amount: read.value,
              from: nextIdx,
              to: nextIdx + read.length - 1,
            });
          }
        }
      }
    }

    let totalSeconds = 0;
    for (const q of quantities) {
      if (q.amount <= 0) {
        return { kind: 'invalid' };
      }

      totalSeconds += q.amount * q.factor;
    }

    return { kind: 'explicit', seconds: Math.round(totalSeconds) };
  }

  // No explicit units or clock found: look for bare figures
  const bareFigures: Figure[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    if (used.has(index) || tokens[index].kind === 'clock' || tokens[index].kind === 'symbol') {
      continue;
    }

    const read = readWorkoutFigure(tokens, index);
    if (read) {
      bareFigures.push({
        value: read.value,
        start: index,
        end: index + read.length,
        negative: hasAttachedMinus(norm, tokens[index].start),
      });
      index += read.length - 1;
    }
  }

  if (bareFigures.length === 0) {
    return { kind: 'none' };
  }

  if (bareFigures.length > 1) {
    return { kind: 'invalid' };
  }

  return { kind: 'bare', value: bareFigures[0].value };
}

export function parseRestTimer(transcript: string): ParsedRestTimer | null {
  const norm = normalizeSpoken(transcript);
  const tokens = tokenizeSpoken(transcript).filter((token) => token.kind !== 'quote');
  if (tokens.length === 0) {
    return null;
  }

  const hasPlusSign = /(?:^|[\s,(])\+\s*(?:\d|$)/.test(norm) || /(?:^|\s)\+(?:\s|$)/.test(norm);
  const hasMinusSign = /(?:^|[\s,(])-\s*\d/.test(norm);

  let hasAddWord = false;
  let hasSubWord = false;
  let hasSkipWord = false;
  let hasRestCue = false;

  for (const token of tokens) {
    if (token.kind !== 'word') {
      continue;
    }

    if (matchesCue(token.word, ADD_WORDS, ADD_PREFIXES)) {
      hasAddWord = true;
    }

    if (matchesCue(token.word, SUB_WORDS, SUB_PREFIXES)) {
      hasSubWord = true;
    }

    if (matchesCue(token.word, SKIP_WORDS, SKIP_PREFIXES)) {
      hasSkipWord = true;
    }

    if (REST_CUE_WORDS.has(token.word)) {
      hasRestCue = true;
    }
  }

  const isAdd = hasPlusSign || hasAddWord;
  const isSub = hasMinusSign || hasSubWord;

  if (isAdd && isSub) {
    return null;
  }

  const duration = parseDurationFromTokens(tokens, norm);
  if (duration.kind === 'invalid') {
    return null;
  }

  if (isAdd || isSub) {
    const sign = isAdd ? 1 : -1;
    let seconds: number;
    if (duration.kind === 'none') {
      seconds = REST_SECONDS_STEP;
    } else if (duration.kind === 'explicit') {
      seconds = duration.seconds;
    } else {
      const bare = duration.value;
      if (bare >= 10) {
        seconds = Math.round(bare);
      } else if (Number.isInteger(bare) && bare >= 1 && bare <= 5) {
        seconds = bare * 60;
      } else {
        return null;
      }
    }

    if (seconds <= 0 || seconds > MAX_REST_SECONDS) {
      return null;
    }

    return { action: 'adjust', deltaSeconds: sign * seconds };
  }

  if (hasSkipWord) {
    return { action: 'skip' };
  }

  if (duration.kind === 'explicit') {
    if (duration.seconds <= 0 || duration.seconds > MAX_START_REST_SECONDS) {
      return null;
    }

    return { action: 'start', seconds: clampRestSeconds(duration.seconds) };
  }

  if (duration.kind === 'bare') {
    if (!hasRestCue) {
      return null;
    }

    const bare = duration.value;
    let seconds: number;
    if (Number.isInteger(bare) && bare >= 1 && bare <= 10) {
      seconds = bare * 60;
    } else if (bare >= 15 && bare <= MAX_REST_SECONDS) {
      seconds = Math.round(bare);
    } else {
      return null;
    }

    return { action: 'start', seconds: clampRestSeconds(seconds) };
  }

  if (hasRestCue) {
    return { action: 'start', seconds: null };
  }

  return null;
}

// --- Session note parser ---

const NOTE_VERBS = spokenWords(
  'add take make write leave save log record put set create remember mach mache schreib schreibe fuge hinzufügen hinzufugen speicher speichere hinterlass hinterlasse notier notiere merk merke anade anadir agrega agregar escribe escribir pon poner deja dejar guarda guardar toma tomar anota anotar apunta apuntar recuerda ajoute ajouter ecris ecrire prends prendre laisse laisser note noter enregistre enregistrer mets mettre garde garder aggiungi aggiungere scrivi scrivere prendi prendere lascia lasciare salva salvare metti mettere segna segnare ricorda annota voeg toevoegen maak maken schrijf schrijven plaats zet bewaar noteer noteren opslaan onthoud dodaj zapisz napisz zrob zostaw zanotuj notuj pamietaj adiciona adicionar adicione escreva escrever tira faz fazer deixa deixar salva salvar guarda guardar anota anotar aponta apontar lembra добавь добавить запиши записать напиши написать оставь оставить сделай сохрани запомни пометь ekle yaz al birak bırak kaydet tut unutma'
);

const NOTE_ARTICLES = spokenWords(
  'a an the my this ein eine einen einem mein meine un una el la mi este esta une le mon ma il lo mia questa een de het mijn deze um uma o meu minha bir bu'
);

const NOTE_NOUNS = spokenWords(
  'note notes memo comment reminder notiz notizen kommentar anmerkung bemerkung hinweis nota notas comentario recordatorio apunte remarque commentaire appunto appunti promemoria commento notitie notities opmerking aantekening notatka notatke notatki uwaga uwage komentarz przypomnienie anotacao anotacoes observacao lembrete заметка заметку заметки запись комментарий примечание notu notum aciklama acıklama açıklama yorum hatirlatma hatırlatma'
);

const UNAMBIGUOUS_NOTE_NOUNS = spokenWords(
  'memo notiz notizen kommentar anmerkung bemerkung hinweis comentario recordatorio apunte remarque commentaire appunto appunti promemoria commento notitie notities opmerking aantekening notatka notatke notatki uwaga uwage komentarz przypomnienie anotacao anotacoes observacao lembrete заметка заметку заметки запись комментарий примечание notu notum aciklama acıklama açıklama yorum hatirlatma hatırlatma'
);

const STANDALONE_NOTE_VERBS = spokenWords(
  'notiere notier noter anota anotar apunta apuntar annota annoteer noteer zanotuj запиши запомни пометь'
);

const NOTE_THAT_WORDS = spokenWords('that dass que che dat ze что ki');

const LEADING_TRIM_RE = /^[\s:,\-–—.]+/;
const WORD_SPAN_RE = /[a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF]+/g;

type TextWord = {
  folded: string;
  start: number;
  end: number;
};

function scanWords(text: string): TextWord[] {
  const words: TextWord[] = [];
  for (const match of text.matchAll(WORD_SPAN_RE)) {
    words.push({
      folded: foldSpoken(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return words;
}

function isColonOrDashAfter(text: string, endIndex: number): boolean {
  const after = text.slice(endIndex).match(/^\s*([:,\-–—])/);
  return after !== null;
}

function computeNotePrefixEnd(text: string): number {
  const words = scanWords(text);
  if (words.length === 0) {
    return 0;
  }

  // Only match a command prefix right at the start of the string (ignoring leading punctuation/space)
  if (/[^\s:,\-–—]/.test(text.slice(0, words[0].start))) {
    return 0;
  }

  let cursor = 0;

  // Pattern 1: [leading verb] [optional article/possessive] <note noun> [optional trailing verb]
  if (NOTE_VERBS.has(words[cursor].folded)) {
    let idx = cursor + 1;
    if (idx < words.length && NOTE_ARTICLES.has(words[idx].folded)) {
      idx += 1;
    }

    if (idx < words.length && NOTE_NOUNS.has(words[idx].folded)) {
      cursor = idx + 1;
      if (cursor < words.length && NOTE_VERBS.has(words[cursor].folded)) {
        cursor += 1;
      }

      if (cursor < words.length && NOTE_THAT_WORDS.has(words[cursor].folded)) {
        cursor += 1;
      }

      return words[cursor - 1].end;
    }
  }

  // Pattern 2: [optional article] <note noun> [trailing verb]
  let artOffset = 0;
  if (NOTE_ARTICLES.has(words[0].folded)) {
    artOffset = 1;
  }

  if (artOffset < words.length && NOTE_NOUNS.has(words[artOffset].folded)) {
    const nounWord = words[artOffset];
    const next = words[artOffset + 1];
    if (next && NOTE_VERBS.has(next.folded)) {
      let endIdx = artOffset + 2;
      if (endIdx < words.length && NOTE_THAT_WORDS.has(words[endIdx].folded)) {
        endIdx += 1;
      }

      return words[endIdx - 1].end;
    }

    // Bare note noun at start (e.g. "Note: ...", "Notiz ...", "Note that ...", or just "Note")
    if (
      next === undefined ||
      isColonOrDashAfter(text, nounWord.end) ||
      NOTE_THAT_WORDS.has(next.folded) ||
      UNAMBIGUOUS_NOTE_NOUNS.has(nounWord.folded)
    ) {
      const endIdx = next && NOTE_THAT_WORDS.has(next.folded) ? artOffset + 2 : artOffset + 1;
      return words[endIdx - 1].end;
    }
  }

  // Pattern 3: Turkish "not" (only when followed by colon, trailing verb, or alone, or preceded by "bir"/"bu")
  if (words[0].folded === 'not') {
    const next = words[1];
    if (next && NOTE_VERBS.has(next.folded)) {
      return next.end;
    }

    if (next === undefined || isColonOrDashAfter(text, words[0].end)) {
      return words[0].end;
    }
  }

  if ((words[0].folded === 'bir' || words[0].folded === 'bu') && words[1]?.folded === 'not') {
    const next = words[2];
    if (next && NOTE_VERBS.has(next.folded)) {
      return next.end;
    }

    return words[1].end;
  }

  // Pattern 4: Standalone unambiguous note-taking verb (e.g. "notiere: ...", "anota que ...", "запиши ...")
  if (STANDALONE_NOTE_VERBS.has(words[0].folded)) {
    let endIdx = 1;
    if (words[1] && NOTE_THAT_WORDS.has(words[1].folded)) {
      endIdx = 2;
    }

    return words[endIdx - 1].end;
  }

  return 0;
}

export function parseSessionNote(transcript: string): string | null {
  const cut = computeNotePrefixEnd(transcript);
  const body = transcript.slice(cut).replace(LEADING_TRIM_RE, '');
  return normalizeNote(body) ?? null;
}

export function resolveWorkoutVoiceCommand(
  label: WorkoutVoiceCommandClass,
  transcript: string
): WorkoutVoiceResolution {
  switch (label) {
    case 'log_set': {
      const slots = parseLogSet(transcript);
      return slots ? { ok: true, action: { kind: 'logSet', slots } } : { ok: false, label };
    }

    case 'rest_timer': {
      const command = parseRestTimer(transcript);
      return command ? { ok: true, action: { kind: 'restTimer', command } } : { ok: false, label };
    }

    case 'session_note': {
      const text = parseSessionNote(transcript);
      return text ? { ok: true, action: { kind: 'sessionNote', text } } : { ok: false, label };
    }

    case 'skip_set':
      return { ok: true, action: { kind: 'skipSet' } };

    case 'next_exercise':
      return { ok: true, action: { kind: 'nextExercise' } };
  }
}
