import { foldSpoken } from '@/utils/textTokens';
import { toAsciiDigits } from '@/utils/voiceCommand/spokenNumbers';
import type { VoiceWeightUnit } from '@/utils/voiceCommand/types';
import { parseImportNumber } from '@/utils/workoutImport/parseNumber';

export type SpokenWeight = { value: number; unit: VoiceWeightUnit | null };

const KG_PREFIXES = ['kg', 'kilo', 'quilo', 'chilo', 'chili', 'кг', 'кило'];

const LB_PREFIXES = ['lb', 'pound', 'libr', 'libbr', 'livre', 'funt', 'фунт'];

const NOT_A_UNIT_PREFIXES = ['kilom', 'quilom'];

const WEIGHING_PREFIXES = [
  'weigh',
  'peso',
  'pesa',
  'poids',
  'pese',
  'wieg',
  'gewicht',
  'weeg',
  'waga',
  'waze',
  'tarti',
  'kilom',
  'kiloy',
  'вес',
  'вешу',
];

const NUMBER_PATTERN = /\d+(?:[.,]\d+)?/g;

const CLOCK_TIME_PATTERN = /\d{1,2}:\d{2}/g;

const WORD_PATTERN = /[a-zÀ-ɏЀ-ӿ]+/g;

type Figure = { value: number; start: number; end: number };
type Word = { text: string; start: number; end: number };

function normalizeTranscript(transcript: string): string {
  const ascii = toAsciiDigits(transcript).toLowerCase();
  return ascii.replace(CLOCK_TIME_PATTERN, ' ');
}

function figuresIn(text: string): Figure[] {
  const figures: Figure[] = [];
  for (const match of text.matchAll(NUMBER_PATTERN)) {
    const value = parseImportNumber(match[0]);
    if (value !== null) {
      figures.push({ value, start: match.index, end: match.index + match[0].length });
    }
  }

  return figures;
}

function wordsIn(text: string): Word[] {
  return [...text.matchAll(WORD_PATTERN)].map((match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function unitOf(word: string): VoiceWeightUnit | null {
  if (NOT_A_UNIT_PREFIXES.some((prefix) => word.startsWith(prefix))) {
    return null;
  }

  if (KG_PREFIXES.some((prefix) => word.startsWith(prefix))) {
    return 'kg';
  }

  if (LB_PREFIXES.some((prefix) => word.startsWith(prefix))) {
    return 'lb';
  }

  return null;
}

export function readSpokenWeight(transcript: string): SpokenWeight | null {
  const text = normalizeTranscript(transcript);
  const figures = figuresIn(text);
  if (figures.length === 0) {
    return null;
  }

  const [first] = figures;
  if (figures.some((figure) => figure.value !== first.value)) {
    return null;
  }

  const words = wordsIn(text);
  const after = words.find((word) => word.start >= first.end);
  const before = words.filter((word) => word.end <= first.start).pop();
  const unit = (after && unitOf(after.text)) || (before && unitOf(before.text)) || null;

  return { value: first.value, unit };
}

export function mentionsBodyWeight(transcript: string): boolean {
  if (readSpokenWeight(transcript)?.unit) {
    return true;
  }

  const folded = foldSpoken(normalizeTranscript(transcript));

  return wordsIn(folded).some((word) =>
    WEIGHING_PREFIXES.some((prefix) => word.text.startsWith(prefix))
  );
}
