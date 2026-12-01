// Hermes does not support Unicode property escapes.

import { foldSpoken, spokenWords } from '@/utils/textTokens';
import { parseImportNumber, parseImportSeconds } from '@/utils/workoutImport/parseNumber';

export { foldSpoken, spokenWords };

const DIGIT_BASES = [0x0660, 0x06f0, 0x0966, 0xff10];

function toAsciiChar(ch: string): string {
  const code = ch.charCodeAt(0);
  for (const base of DIGIT_BASES) {
    if (code >= base && code <= base + 9) {
      return String.fromCharCode(0x30 + code - base);
    }
  }

  if (code === 0x066b || code === 0xff0e) {
    return '.';
  }

  if (code === 0xff0c) {
    return ',';
  }

  return ch;
}

export function toAsciiDigits(text: string): string {
  return text.split('').map(toAsciiChar).join('');
}

const NUMBER_WORDS: Record<number, string> = {
  1: 'one eins jeden jedna jedno jedną jednej один одна одно одну bir',
  1.5: 'anderthalb eineinhalb anderhalf półtora półtorej полтора полторы',
  2: 'two zwei zwo twee dos dois duas deux due dwa dwie dwóch два две iki',
  3: 'three drei drie tres três trois tre trzy trzech три üç',
  4: 'four vier cuatro quatro quatre quattro cztery czterech четыре dört',
  5: 'five fünf vijf cinco cinq cinque pięć пять beş',
  6: 'six sechs zes seis sei sześć шесть altı',
  7: 'seven sieben zeven siete sete sept sette siedem семь yedi',
  8: 'eight acht ocho oito huit otto osiem восемь sekiz',
  9: 'nine neun negen nueve nove neuf dziewięć девять dokuz',
  10: 'ten zehn tien diez dez dix dieci dziesięć десять on',
  11: 'eleven elf once onze undici jedenaście одиннадцать',
  12: 'twelve zwölf twaalf doce doze douze dodici dwanaście двенадцать',
  13: 'thirteen dreizehn dertien trece treze treize tredici trzynaście тринадцать',
  14: 'fourteen vierzehn veertien catorce catorze quatorze quattordici czternaście четырнадцать',
  15: 'fifteen fünfzehn vijftien quince quinze quindici piętnaście пятнадцать',
  16: 'sixteen sechzehn zestien dieciséis dezesseis dezasseis seize sedici szesnaście шестнадцать',
  17: 'seventeen siebzehn zeventien diecisiete dezessete dezassete diciassette siedemnaście семнадцать',
  18: 'eighteen achtzehn achttien dieciocho dezoito diciotto osiemnaście восемнадцать',
  19: 'nineteen neunzehn negentien diecinueve dezenove dezanove diciannove dziewiętnaście девятнадцать',
  20: 'twenty zwanzig twintig veinte vinte vingt venti dwadzieścia двадцать yirmi',
  30: 'thirty dreißig dreissig dertig treinta trinta trente trenta trzydzieści тридцать otuz',
  40: 'forty vierzig veertig cuarenta quarenta quarante quaranta czterdzieści сорок kırk',
  50: 'fifty fünfzig vijftig cincuenta cinquenta cinquante cinquanta pięćdziesiąt пятьдесят elli',
  60: 'sixty sechzig zestig sesenta sessenta soixante sessanta sześćdziesiąt шестьдесят altmış',
  70: 'seventy siebzig zeventig setenta settanta siedemdziesiąt семьдесят yetmiş',
  80: 'eighty achtzig tachtig ochenta oitenta ottanta osiemdziesiąt восемьдесят seksen',
  90: 'ninety neunzig negentig noventa novanta dziewięćdziesiąt девяносто doksan',
};

const NUMBER_BY_WORD = new Map<string, number>(
  Object.entries(NUMBER_WORDS).flatMap(([value, words]) =>
    [...spokenWords(words)].map((word) => [word, Number(value)] as const)
  )
);

export function numberWordValue(word: string): number | null {
  return NUMBER_BY_WORD.get(word) ?? null;
}

export const ARTICLE_WORDS = spokenWords(
  'a an ein eine einen einem einer een un une uno una um uma'
);

export const HALF_WORDS = spokenWords(
  'half halb halbe halben halbes halve medio media meio meia demi demie mezzo mezza mezz pół половина половиной пол yarım buçuk'
);

export const CONNECTOR_WORDS = spokenWords('and und en y e et i и с ve plus');

export const DECIMAL_WORDS = spokenWords(
  'point dot comma virgula coma virgule komma przecinek virgola virgul запятая точка'
);

export const TURKISH_ONES = spokenWords('bir iki üç dört beş altı yedi sekiz dokuz');

export const HUNDRED_WORDS = spokenWords(
  'hundred hundert honderd cien ciento cem cento cent sto сто yüz'
);

export type SpokenToken = { kind: string; word: string; value: number | null };

export type SpokenLexeme = SpokenToken & {
  raw: string;
  start: number;
  end: number;
  kind: 'digits' | 'clock' | 'word' | 'symbol' | 'quote';
};

export function tokenizeSpoken(transcript: string): SpokenLexeme[] {
  const text = normalizeSpoken(transcript);
  const pattern = /(\d{1,3}(?::\d{2}){1,2})|(\d+(?:[.,]\d+)?)|([a-zß-ɏЀ-ӿ]+)|([/%])|(["″”“]|'')/g;
  return [...text.matchAll(pattern)].map((match) => {
    const [raw, clock, digits, word, symbol] = match;
    const folded = foldSpoken(raw);
    let kind: SpokenLexeme['kind'] = 'quote';
    let value: number | null = null;
    if (clock) {
      kind = 'clock';
      value = parseImportSeconds(raw);
    } else if (digits) {
      kind = 'digits';
      value = parseImportNumber(raw);
    } else if (word) {
      kind = 'word';
      value = numberWordValue(folded);
    } else if (symbol) {
      kind = 'symbol';
    }

    return { raw, word: folded, start: match.index, end: match.index + raw.length, kind, value };
  });
}

export function unitTable<T>(entries: [T, readonly string[]][]): (word: string) => T | null {
  return (word) =>
    entries.find(([, prefixes]) => prefixes.some((prefix) => word.startsWith(prefix)))?.[0] ?? null;
}

export type SpokenRead = { value: number; length: number };

export function normalizeSpoken(text: string): string {
  return toAsciiDigits(text)
    .normalize('NFC')
    .toLowerCase()
    .replace(/\b([ap])\.\s?m\b\.?/g, '$1m');
}

export function isNumberWord(
  token: SpokenToken | undefined
): token is SpokenToken & { value: number } {
  return token?.kind === 'word' && token.value !== null;
}

export function isConnector(token: SpokenToken | undefined): boolean {
  return token !== undefined && CONNECTOR_WORDS.has(token.word);
}

export function isArticle(token: SpokenToken | undefined): boolean {
  return token !== undefined && ARTICLE_WORDS.has(token.word);
}

export function isHalf(token: SpokenToken | undefined): boolean {
  return token !== undefined && HALF_WORDS.has(token.word);
}

export function readTensAndOnes(tokens: SpokenToken[], index: number): SpokenRead | null {
  const tens = tokens[index];
  if (!isNumberWord(tens) || tens.value < 10 || tens.value % 10 !== 0) {
    return null;
  }

  const joined = isConnector(tokens[index + 1]);
  const at = index + (joined ? 2 : 1);
  const ones = tokens[at];
  const article = joined && isArticle(ones) && !isHalf(tokens[at + 1]);
  let value = article ? 1 : null;
  if (!article && isNumberWord(ones) && ones.value < 10 && Number.isInteger(ones.value)) {
    value = ones.value;
  }

  if (value === null || (tens.word === 'on' && !TURKISH_ONES.has(ones.word))) {
    return null;
  }

  return { value: tens.value + value, length: at - index + 1 };
}

function readUnderHundred(tokens: SpokenToken[], index: number): SpokenRead | null {
  const joined = readTensAndOnes(tokens, index);
  if (joined) {
    return joined;
  }

  const token = tokens[index];
  const isLone =
    isNumberWord(token) &&
    (token.word !== 'on' ||
      (tokens[index + 1] !== undefined && TURKISH_ONES.has(tokens[index + 1].word)));

  return isLone && isNumberWord(token) ? { value: token.value, length: 1 } : null;
}

function readHundredsRest(
  tokens: SpokenToken[],
  at: number,
  base: number,
  length: number
): SpokenRead {
  const joined = isConnector(tokens[at]) ? 1 : 0;
  const rest = readUnderHundred(tokens, at + joined);
  if (rest && rest.value < 100) {
    return { value: base + rest.value, length: length + joined + rest.length };
  }

  return { value: base, length };
}

export function readSpelledNumber(tokens: SpokenToken[], index: number): SpokenRead | null {
  const lead = isArticle(tokens[index]) ? index + 1 : index;
  const multiplier = tokens[lead];
  if (isNumberWord(multiplier) && HUNDRED_WORDS.has(tokens[lead + 1]?.word ?? '')) {
    return readHundredsRest(tokens, lead + 2, multiplier.value * 100, lead + 2 - index);
  }

  if (multiplier && HUNDRED_WORDS.has(multiplier.word)) {
    return readHundredsRest(tokens, lead + 1, 100, lead + 1 - index);
  }

  return readUnderHundred(tokens, index);
}

export function halfLengthAt(tokens: SpokenToken[], index: number): number {
  let cursor = index;
  if (isConnector(tokens[cursor])) {
    cursor += 1;
  }

  if (isArticle(tokens[cursor])) {
    cursor += 1;
  }

  return isHalf(tokens[cursor]) ? cursor + 1 - index : 0;
}

function readWholeFigure(tokens: SpokenLexeme[], index: number): SpokenRead | null {
  const token = tokens[index];
  if (token?.kind === 'digits') {
    return token.value === null ? null : { value: token.value, length: 1 };
  }

  return token?.kind === 'word' ? readSpelledNumber(tokens, index) : null;
}

function readDecimalDigits(
  tokens: SpokenLexeme[],
  start: number
): { text: string; length: number } {
  let text = '';
  let length = 0;
  for (const token of tokens.slice(start)) {
    if (token.kind === 'digits' && /^\d+$/.test(token.raw)) {
      text += token.raw;
    } else if (isNumberWord(token) && Number.isInteger(token.value) && token.value < 10) {
      text += String(token.value);
    } else {
      break;
    }

    length += 1;
  }

  return { text, length };
}

export function readFigure(tokens: SpokenLexeme[], index: number): SpokenRead | null {
  const whole = readWholeFigure(tokens, index);
  if (!whole) {
    return null;
  }

  const next = index + whole.length;
  const half = halfLengthAt(tokens, next);
  if (half > 0) {
    return { value: whole.value + 0.5, length: whole.length + half };
  }

  if (!Number.isInteger(whole.value) || !DECIMAL_WORDS.has(tokens[next]?.word ?? '')) {
    return whole;
  }

  const decimals = readDecimalDigits(tokens, next + 1);

  return decimals.text === ''
    ? whole
    : {
        value: Number(`${whole.value}.${decimals.text}`),
        length: whole.length + 1 + decimals.length,
      };
}
