import { foldSpoken } from '@/utils/textTokens';
import { readSpelledNumber, tokenizeSpoken, unitTable } from '@/utils/voiceCommand/spokenNumbers';
import type { VoiceWeightUnit } from '@/utils/voiceCommand/types';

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

const unitOfPrefix = unitTable<VoiceWeightUnit>([
  ['kg', KG_PREFIXES],
  ['lb', LB_PREFIXES],
]);

function unitOf(word: string): VoiceWeightUnit | null {
  return NOT_A_UNIT_PREFIXES.some((prefix) => word.startsWith(prefix)) ? null : unitOfPrefix(word);
}

export function readSpokenWeight(transcript: string): SpokenWeight | null {
  const tokens = tokenizeSpoken(transcript).filter((token) => token.kind !== 'clock');
  const figures: { value: number; start: number; end: number }[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    let read = token.kind === 'word' ? readSpelledNumber(tokens, index) : null;
    if (token.kind === 'digits' && token.value !== null) {
      read = { value: token.value, length: 1 };
    }

    if (read) {
      figures.push({ value: read.value, start: index, end: index + read.length });
      index += read.length - 1;
    }
  }

  if (figures.length === 0 || figures.some((figure) => figure.value !== figures[0].value)) {
    return null;
  }

  const first = figures[0];
  const after = tokens.slice(first.end).find((token) => token.kind === 'word');
  const before = tokens
    .slice(0, first.start)
    .filter((token) => token.kind === 'word')
    .at(-1);
  const unit = (after && unitOf(after.word)) || (before && unitOf(before.word)) || null;
  return { value: first.value, unit };
}

export function mentionsBodyWeight(transcript: string): boolean {
  if (readSpokenWeight(transcript)?.unit) {
    return true;
  }

  return tokenizeSpoken(foldSpoken(transcript)).some(
    (token) =>
      token.kind === 'word' && WEIGHING_PREFIXES.some((prefix) => token.word.startsWith(prefix))
  );
}
