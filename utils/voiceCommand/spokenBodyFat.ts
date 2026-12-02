import { foldSpoken } from '@/utils/textTokens';
import {
  DECIMAL_WORDS,
  normalizeSpoken,
  readFigure,
  tokenizeSpoken,
} from '@/utils/voiceCommand/spokenNumbers';

const BODY_FAT =
  /(?:^|[^a-zа-я])(?:body[ -]?fat|bf\s*%|gordura corporal|grasa corporal|masse grasse|graisse corporelle|korperfett\w*|lichaamsvet\w*|vetpercentage|grasso corporeo|tkank\w* t[łl]uszczow\w*|t[łl]uszcz\w* w ciele|vucut yag\w*|жир[а-я]* (?:в теле|в организме)|процент[а-я]* жира)(?=$|[^a-zа-я])/;
const NEGATIVE = /(?:[-−]|\b(?:minus|menos|moins|meno|eksi|min))\s*$/;
const PERCENT_PHRASES = /\b(?:por cento|por ciento|pour cent|per cento)\b/g;
const NON_PERCENT_UNIT =
  /^(?:kg|kilos?|quil(?:o|os)|lb|lbs|pounds?|cm|mm|mg|g|grams?|pund|inches|кг)$/;

export function readSpokenBodyFat(transcript: string): number | null {
  const text = normalizeSpoken(transcript).replace(PERCENT_PHRASES, '%');
  if (!BODY_FAT.test(foldSpoken(text))) {
    return null;
  }

  const tokens = tokenizeSpoken(text);
  let percentage: number | null = null;
  for (let index = 0; index < tokens.length; index += 1) {
    const read = readFigure(tokens, index);
    if (!read) {
      continue;
    }

    const end = index + read.length;
    const after = tokens[end]?.word ?? '';
    if (
      read.value <= 0 ||
      read.value > 100 ||
      NEGATIVE.test(text.slice(0, tokens[index].start)) ||
      NON_PERCENT_UNIT.test(after) ||
      DECIMAL_WORDS.has(after) ||
      after === '/' ||
      (percentage !== null && percentage !== read.value)
    ) {
      return null;
    }

    percentage = read.value;
    index = end - 1;
  }

  return percentage;
}
