import type { Units } from '@/constants/settings';
import { displayToCm } from '@/utils/unitConversion';
import {
  ARTICLE_WORDS,
  CONNECTOR_WORDS,
  foldSpoken,
  HALF_WORDS,
  numberWordValue,
  spokenWords,
  toAsciiDigits,
} from '@/utils/voiceCommand/spokenNumbers';
import type { VoiceMeasurementEntry, VoiceMeasurementPart } from '@/utils/voiceCommand/types';
import { parseImportNumber } from '@/utils/workoutImport/parseNumber';

type SpokenLengthUnit = 'cm' | 'in';

export type SpokenMeasurement = {
  type: VoiceMeasurementPart;
  value: number;
  unit: SpokenLengthUnit | null;
};

export const MEASUREMENT_RANGES_CM: Record<VoiceMeasurementPart, { min: number; max: number }> = {
  neck: { min: 25, max: 60 },
  chest: { min: 60, max: 160 },
  waist: { min: 45, max: 160 },
  hips: { min: 60, max: 170 },
  arms: { min: 15, max: 60 },
  thighs: { min: 30, max: 100 },
  calves: { min: 20, max: 60 },
  shoulders: { min: 80, max: 170 },
};

const PART_WORDS: Record<VoiceMeasurementPart, string> = {
  chest:
    'chest* pec pecs pectoral* bust* brust* poitrine* torse* pector* pecho* torax* petto torace borst* klatk* klatce piers* peito* peitoral* груд* gogus* göğüs*',
  waist:
    'waist* belly bellies stomach* tummy gut abdom* midsection taille* bauch* ventre ceintur* cintura* barriga* vientre panza abdomen abdome* vita pancia addome* girovita buik* middel talia* tali* talii brzuch* pas* талия тали* живот* пояс* bel beli belim belimi belin karin* karın* karn*',
  hips: 'hip hips butt butts buttocks booty glute* hufte* gesaß* gesas* hintern* hanche* fesse* fessier* bassin* cadera* gluteo* nalga* trasero* fianc* anca anche sedere* heup* heupen billen biodr* pośladk* quadril* quadri* bumbum nadega* bunda* таз* ягодиц* бедер kalça* kalca* popo',
  arms: 'arm arms bicep* tricep* biceps arme armen oberarm* bizeps* bizep* bras brazo* braccio braccia bicipit* bovenarm* ramie* ramion* braço* braco* бицепс* рук* biseps* pazu* kol kolum kolun kolu kollar kollarim',
  thighs:
    'thigh* leg legs quad* quads oberschenkel* schenkel* bein beine cuisse* jambe* muslo* pierna* coscia cosce gamba gambe dij* dijen bovenbeen* benen ud uda udo udzie udach noga nogi nodze nogę nogach coxa* perna* бедр* нога ноги ногу ноге ногах uyluk* bacak*',
  calves:
    'calf calve* calves wade* waden mollet* pantorrilla* gemelo* polpacc* kuit* kuiten łydk* panturrilh* икр* голен* baldır* baldir*',
  neck: 'neck* hals* cou nuque cuello* collo nek szyj* szyi szyje pescoço* pescoco* шея шеи шею шее шеей boyun*',
  shoulders: 'shoulder* schulter* epaule* hombro* spall* schouder* bark* barki ombro* плеч* omuz*',
};

const PART_EXACT = new Map<string, VoiceMeasurementPart>();
const PART_PREFIXES: [prefix: string, part: VoiceMeasurementPart][] = [];
for (const [part, list] of Object.entries(PART_WORDS) as [VoiceMeasurementPart, string][]) {
  for (const word of foldSpoken(list).split(/\s+/)) {
    if (word.endsWith('*')) {
      PART_PREFIXES.push([word.slice(0, -1), part]);
    } else if (word) {
      PART_EXACT.set(word, part);
    }
  }
}

PART_PREFIXES.sort((a, b) => b[0].length - a[0].length);

const CM_PREFIXES = [...spokenWords('cm centim centym zentim santim сантим см')];
const INCH_PREFIXES = [...spokenWords('inch pulgad polegad zoll pouce pollic duim дюйм')];
const INCH_WORDS = spokenWords('in inc inc cal cala cale cali calu calach calami');
const IN_WORD = 'in';

const HUNDRED_WORDS = spokenWords('hundred hundert honderd cien ciento cem cento cent sto сто yüz');
const TURKISH_ONES = spokenWords('bir iki üç dört beş altı yedi sekiz dokuz');

const CLOCK_TIME_PATTERN = /\d{1,2}:\d{2}/g;
const TOKEN_PATTERN = /(\d+(?:[.,]\d+)?)|([a-zß-ɏЀ-ӿ]+)|(["″”“]|'')/g;

const MAX_WORDS_BETWEEN = 4;

type Token = {
  kind: 'number' | 'word' | 'quote';
  word: string;
  value: number | null;
};

function partOf(word: string): VoiceMeasurementPart | null {
  const exact = PART_EXACT.get(word);
  if (exact) {
    return exact;
  }

  return PART_PREFIXES.find(([prefix]) => word.startsWith(prefix))?.[1] ?? null;
}

function unitOfWord(word: string): SpokenLengthUnit | null {
  if (CM_PREFIXES.some((prefix) => word.startsWith(prefix))) {
    return 'cm';
  }

  if (INCH_WORDS.has(word) || INCH_PREFIXES.some((prefix) => word.startsWith(prefix))) {
    return 'in';
  }

  return null;
}

function tokenize(transcript: string): Token[] {
  const text = toAsciiDigits(transcript).normalize('NFC').toLowerCase();
  const tokens: Token[] = [];
  for (const [raw, digits, word, quote] of text
    .replace(CLOCK_TIME_PATTERN, ' ')
    .matchAll(TOKEN_PATTERN)) {
    if (digits) {
      tokens.push({ kind: 'number', word: raw, value: parseImportNumber(raw) });
    } else if (word) {
      const folded = foldSpoken(raw);
      tokens.push({ kind: 'word', word: folded, value: numberWordValue(folded) });
    } else if (quote) {
      tokens.push({ kind: 'quote', word: raw, value: null });
    }
  }

  return tokens;
}

function isNumberWord(token: Token | undefined): token is Token & { value: number } {
  return token?.kind === 'word' && token.value !== null;
}

function isLoneNumberWord(token: Token | undefined, next: Token | undefined): boolean {
  if (!isNumberWord(token)) {
    return false;
  }

  return token.word !== 'on' || (next !== undefined && TURKISH_ONES.has(next.word));
}

function tensAndOnes(tokens: Token[], at: number): { value: number; length: number } | null {
  const tens = tokens[at];
  if (!isLoneNumberWord(tens, tokens[at + 1]) || !isNumberWord(tens)) {
    return null;
  }

  if (tens.value < 20 || tens.value % 10 !== 0) {
    return { value: tens.value, length: 1 };
  }

  const joined = tokens[at + 1] && CONNECTOR_WORDS.has(tokens[at + 1].word) ? 1 : 0;
  const ones = tokens[at + 1 + joined];
  if (isNumberWord(ones) && ones.value < 10 && Number.isInteger(ones.value)) {
    return { value: tens.value + ones.value, length: 2 + joined };
  }

  return { value: tens.value, length: 1 };
}

function spelledNumber(tokens: Token[], at: number): { value: number; length: number } | null {
  const first = tokens[at];
  const article = first && ARTICLE_WORDS.has(first.word);
  const lead = article ? at + 1 : at;
  const multiplier = tokens[lead];
  const hundredsAt = isNumberWord(multiplier) && HUNDRED_WORDS.has(tokens[lead + 1]?.word ?? '');
  if (hundredsAt && isNumberWord(multiplier)) {
    return withRest(tokens, lead + 2, multiplier.value * 100, lead + 2 - at);
  }

  if (multiplier && HUNDRED_WORDS.has(multiplier.word)) {
    return withRest(tokens, lead + 1, 100, lead + 1 - at);
  }

  return tensAndOnes(tokens, at);
}

function withRest(
  tokens: Token[],
  at: number,
  base: number,
  length: number
): { value: number; length: number } {
  const joined = tokens[at] && CONNECTOR_WORDS.has(tokens[at].word) ? 1 : 0;
  const rest = tensAndOnes(tokens, at + joined);
  if (rest && rest.value < 100) {
    return { value: base + rest.value, length: length + joined + rest.length };
  }

  return { value: base, length };
}

function withHalf(tokens: Token[], at: number, value: number): { value: number; length: number } {
  let cursor = at;
  if (tokens[cursor] && CONNECTOR_WORDS.has(tokens[cursor].word)) {
    cursor += 1;
  }

  if (tokens[cursor] && ARTICLE_WORDS.has(tokens[cursor].word)) {
    cursor += 1;
  }

  if (tokens[cursor] && HALF_WORDS.has(tokens[cursor].word)) {
    return { value: value + 0.5, length: cursor + 1 - at };
  }

  return { value, length: 0 };
}

type Element =
  | { kind: 'number'; at: number; value: number; unit: SpokenLengthUnit | null }
  | { kind: 'part'; at: number; part: VoiceMeasurementPart };

function unitAfter(tokens: Token[], at: number): { unit: SpokenLengthUnit; length: number } | null {
  const next = tokens[at];
  if (!next) {
    return null;
  }

  if (next.kind === 'quote') {
    return { unit: 'in', length: 1 };
  }

  if (next.kind !== 'word') {
    return null;
  }

  const unit = unitOfWord(next.word);
  if (unit === 'in' && next.word === IN_WORD) {
    const after = tokens[at + 1];
    const endsThere = after === undefined || partOf(after.word) !== null;

    return endsThere || CONNECTOR_WORDS.has(after.word) ? { unit, length: 1 } : null;
  }

  return unit ? { unit, length: 1 } : null;
}

function elementsOf(tokens: Token[]): Element[] {
  const elements: Element[] = [];
  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    let read: { value: number; length: number } | null = null;
    if (token.kind === 'number' && token.value !== null) {
      read = { value: token.value, length: 1 };
    } else if (token.kind === 'word') {
      read = spelledNumber(tokens, index);
    }

    const part = token.kind === 'word' ? partOf(token.word) : null;
    if (read && !part) {
      const half = withHalf(tokens, index + read.length, read.value);
      const end = index + read.length + half.length;
      const unit = unitAfter(tokens, end);
      elements.push({
        kind: 'number',
        at: index,
        value: half.value,
        unit: unit?.unit ?? null,
      });
      index = end + (unit?.length ?? 0);
      continue;
    }

    if (part) {
      elements.push({ kind: 'part', at: index, part });
    }

    index += 1;
  }

  return elements;
}

type Pairing = { number: number; part: number; gap: number; partFirst: boolean };

function pairings(elements: Element[]): Pairing[] {
  const found: Pairing[] = [];
  elements.forEach((element, numberIndex) => {
    if (element.kind !== 'number') {
      return;
    }

    for (const direction of [-1, 1]) {
      const partIndex = numberIndex + direction;
      const other = elements[partIndex];
      if (other?.kind !== 'part') {
        continue;
      }

      const gap = Math.abs(other.at - element.at) - 1;
      if (gap <= MAX_WORDS_BETWEEN) {
        found.push({ number: numberIndex, part: partIndex, gap, partFirst: direction === -1 });
      }
    }
  });

  return found.sort((a, b) => a.gap - b.gap || Number(b.partFirst) - Number(a.partFirst));
}

export function readSpokenMeasurements(transcript: string): SpokenMeasurement[] {
  const elements = elementsOf(tokenize(transcript));
  const usedNumbers = new Set<number>();
  const usedParts = new Set<number>();
  const picked: SpokenMeasurement[] = [];
  for (const { number, part, gap } of pairings(elements)) {
    const [figure, named] = [elements[number], elements[part]];
    if (
      figure.kind !== 'number' ||
      named.kind !== 'part' ||
      usedNumbers.has(number) ||
      usedParts.has(part) ||
      gap < 0
    ) {
      continue;
    }

    usedNumbers.add(number);
    usedParts.add(part);
    picked.push({ type: named.part, value: figure.value, unit: figure.unit });
  }

  const order = (type: VoiceMeasurementPart) =>
    elements.findIndex((element) => element.kind === 'part' && element.part === type);
  const conflicting = new Set(
    picked
      .filter((entry) =>
        picked.some(
          (other) =>
            other !== entry &&
            other.type === entry.type &&
            (other.value !== entry.value || other.unit !== entry.unit)
        )
      )
      .map((entry) => entry.type)
  );
  const seen = new Set<VoiceMeasurementPart>();

  return picked
    .filter((entry) => !conflicting.has(entry.type))
    .filter((entry) => !seen.has(entry.type) && seen.add(entry.type))
    .sort((a, b) => order(a.type) - order(b.type));
}

export function readSpokenMeasurementEntries(
  transcript: string,
  units: Units
): VoiceMeasurementEntry[] {
  const entries: VoiceMeasurementEntry[] = [];
  for (const { type, value, unit } of readSpokenMeasurements(transcript)) {
    const cm = unit === 'cm' ? value : displayToCm(value, unit === 'in' ? 'imperial' : units);
    const { min, max } = MEASUREMENT_RANGES_CM[type];
    if (cm >= min && cm <= max) {
      entries.push({ type, cm });
    }
  }

  return entries;
}
