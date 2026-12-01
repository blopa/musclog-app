import { foldSpoken } from '@/utils/textTokens';
import {
  halfLengthAt,
  normalizeSpoken,
  readSpelledNumber,
  type SpokenLexeme,
  tokenizeSpoken,
} from '@/utils/voiceCommand/spokenNumbers';

const BODY_FAT =
  /(?:^|[^a-zа-я])(?:body[ -]?fat|bf\s*%|gordura corporal|grasa corporal|masse grasse|graisse corporelle|korperfett\w*|lichaamsvet\w*|vetpercentage|grasso corporeo|tkank\w* t[łl]uszczow\w*|t[łl]uszcz\w* w ciele|vucut yag\w*|жир[а-я]* (?:в теле|в организме)|процент[а-я]* жира)(?=$|[^a-zа-я])/;
const NEGATIVE = /(?:[-−]|\b(?:minus|menos|moins|meno|eksi|min))\s*$/;
const DECIMAL_WORD =
  /^(?:point|dot|comma|virgula|coma|virgule|komma|przecinek|virgola|virgul|запятая|точка)$/;
const NON_PERCENT_UNIT =
  /^(?:kg|kilos?|quil(?:o|os)|lb|lbs|pounds?|cm|mm|mg|g|grams?|pund|inches|кг)$/;

function readDecimalDigits(tokens: SpokenLexeme[], start: number) {
  let digits = '';
  let length = 0;
  for (const token of tokens.slice(start)) {
    if (token.kind === 'digits' && /^\d+$/.test(token.raw)) {
      digits += token.raw;
    } else if (token.kind === 'word' && token.value !== null && token.value < 10) {
      digits += String(token.value);
    } else {
      break;
    }

    length += 1;
  }

  return { digits, length };
}

export function readSpokenBodyFat(transcript: string): number | null {
  const text = normalizeSpoken(transcript)
    .replace(/\b([ap])\.\s?m\b\.?/g, '$1m')
    .replace(/\b(?:por cento|por ciento|pour cent|per cento)\b/g, '%');
  if (!BODY_FAT.test(foldSpoken(text))) {
    return null;
  }

  const tokens = tokenizeSpoken(text);
  let percentage: number | null = null;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    let read = token.kind === 'word' ? readSpelledNumber(tokens, index) : null;
    if (token.kind === 'digits') {
      read = { value: Number(token.raw.replace(',', '.')), length: 1 };
    }

    if (!read) {
      continue;
    }

    const half = halfLengthAt(tokens, index + read.length);
    let end = index + read.length + half;
    let value = read.value + (half > 0 ? 0.5 : 0);
    if (DECIMAL_WORD.test(tokens[end]?.word ?? '')) {
      const decimal = readDecimalDigits(tokens, end + 1);
      if (!Number.isInteger(value) || !decimal.digits) {
        return null;
      }

      value = Number(`${value}.${decimal.digits}`);
      end += decimal.length + 1;
    }

    if (
      value <= 0 ||
      value > 100 ||
      NEGATIVE.test(text.slice(0, token.start)) ||
      NON_PERCENT_UNIT.test(tokens[end]?.word ?? '') ||
      tokens[end]?.word === '/' ||
      (percentage !== null && percentage !== value)
    ) {
      return null;
    }

    percentage = value;
    index = end - 1;
  }

  return percentage;
}
