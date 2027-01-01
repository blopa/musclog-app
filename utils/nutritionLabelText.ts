import terms from '@/data/nutritionLabelTerms.json';
import { nutritionRules } from '@/utils/rules/nutrition';

export type LabelTextVerdict = 'label' | 'unsure' | 'notLabel';

export const LABEL_LETTERS = 'a-zа-я';
export const toLabelNumber = (digits: string): number => Number(digits.replace(',', '.'));
export const PER_100_AMOUNT = '100\\s*(?:g|ml|г|мл|6|9|克|毫升)';
const HAN = '\\u3400-\\u9fff';
const SPACE_BETWEEN_HAN = new RegExp(`(?<=[${HAN}])[ \t]+(?=[${HAN}])`, 'g');

export const toHalfWidth = (text: string): string =>
  text.replace(/[\uff01-\uff5e]/g, (wide) => String.fromCharCode(wide.charCodeAt(0) - 0xfee0));

export function foldLabelText(text: string): string {
  return toHalfWidth(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/ı/g, 'i')
    .replace(/ß/g, 'ss')
    .replace(SPACE_BETWEEN_HAN, '');
}

function words(folded: string): string[] {
  return folded
    .replace(new RegExp(`[${HAN}]`, 'g'), ' $& ')
    .replace(new RegExp(`(\\d)([${LABEL_LETTERS}])`, 'g'), '$1 $2')
    .replace(new RegExp(`([${LABEL_LETTERS}])(\\d)`, 'g'), '$1 $2')
    .split(new RegExp(`[^${LABEL_LETTERS}${HAN}0-9µ]+`))
    .filter(Boolean);
}

const phrase = (tokens: string[]) => ` ${tokens.join(' ')} `;
const foldTerms = (list: string[]) => list.map((term) => phrase(words(foldLabelText(term))));

const NUTRIENTS = Object.values(terms.nutrients).map(foldTerms);
const ENERGY_WORDS = foldTerms(terms.energyWords);
const HEADERS = foldTerms(terms.headers);

const alternation = (units: string[]) => units.map(foldLabelText).join('|');
const amountPattern = (units: string[]) =>
  new RegExp(`\\d\\s*(?:${alternation(units)})(?![${LABEL_LETTERS}])`, 'g');

const AMOUNT = amountPattern([...terms.energyUnits, ...terms.massUnits]);
const ENERGY_UNIT = new RegExp(
  `(?<![${LABEL_LETTERS}])(?:${alternation(terms.energyUnits)})(?![${LABEL_LETTERS}])`
);

const namedIn = (haystack: string) => (needles: string[]) =>
  needles.some((needle) => haystack.includes(needle));

export const namesNutrient = (text: string): boolean =>
  NUTRIENTS.some(namedIn(phrase(words(foldLabelText(text)))));

export const hasUnnamedFigures = (text: string): boolean =>
  (text.match(/\d+/g)?.length ?? 0) >= nutritionRules.chineseReader.minUnnamedFigures &&
  !namesNutrient(text);

export function classifyLabelText(text: string): LabelTextVerdict {
  const rules = nutritionRules.photoRouting;
  const folded = foldLabelText(text);
  const tokens = words(folded);
  const has = namedIn(phrase(tokens));

  const nutrients = NUTRIENTS.filter(has).length;
  const amounts = folded.match(AMOUNT)?.length ?? 0;
  const header = has(HEADERS);
  const energy = ENERGY_UNIT.test(folded) || (has(ENERGY_WORDS) && /\d/.test(folded));

  const hasTable = header || amounts >= rules.labelMinAmounts;
  if (nutrients >= rules.labelMinNutrients && (energy || hasTable)) {
    return 'label';
  }

  if (nutrients >= rules.unsureMinNutrients && energy && header) {
    return 'label';
  }

  const hasSignals =
    nutrients >= rules.unsureMinNutrients ||
    (nutrients > 0 && (energy || header)) ||
    (energy && (header || amounts >= rules.labelMinAmounts)) ||
    header;
  const wordCount = tokens.filter((token) => token.length > 1 && !/^\d+$/.test(token)).length;

  return hasSignals || wordCount >= rules.unsureMinWords ? 'unsure' : 'notLabel';
}
