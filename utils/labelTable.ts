import terms from '@/data/nutritionLabelTerms.json';
import { MILLIGRAMS_PER_GRAM } from '@/utils/gramUnits';
import {
  foldLabelText,
  LABEL_LETTERS,
  PER_100_AMOUNT,
  toLabelNumber,
} from '@/utils/nutritionLabelText';

export type LabelRow =
  | 'fat'
  | 'carbohydrate'
  | 'protein'
  | 'fiber'
  | 'saturatedFat'
  | 'sugar'
  | 'salt'
  | 'sodium'
  | 'polyols'
  | 'energy'
  | 'other';

export type LabelTable = Map<LabelRow, number[][]>;

const sodiumTerms = new Set(terms.rows.sodium);
const ROW_TERMS: Record<LabelRow, string[]> = {
  fat: [...terms.nutrients.fat, ...terms.rows.fat],
  carbohydrate: [...terms.nutrients.carbohydrate, ...terms.rows.carbohydrate],
  protein: [...terms.nutrients.protein, ...terms.rows.protein],
  fiber: [...terms.nutrients.fiber, ...terms.rows.fiber],
  saturatedFat: terms.rows.saturatedFat,
  sugar: terms.nutrients.sugar,
  salt: terms.nutrients.salt.filter((term) => !sodiumTerms.has(term)),
  sodium: terms.rows.sodium,
  polyols: terms.rows.polyols,
  energy: [...terms.energyWords, ...terms.rows.energy],
  other: terms.rows.other,
};

const ROW_BY_TERM = new Map(
  (Object.entries(ROW_TERMS) as [LabelRow, string[]][]).flatMap(([row, list]) =>
    list.map((term): [string, LabelRow] => [foldLabelText(term), row])
  )
);

const escaped = (text: string) => text.replace(/[.]/g, '\\.');
const TERM = new RegExp(
  `(?<![${LABEL_LETTERS}])(?:${[...ROW_BY_TERM.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escaped)
    .join('|')})(?![${LABEL_LETTERS}])`,
  'g'
);

const NAME_WORD_PAIRS = new Set(
  [...ROW_BY_TERM.keys()].flatMap((term) => {
    const words = term.split(' ');

    return words.slice(1).map((word, index) => `${words[index]} ${word}`);
  })
);
const WORDS_ACROSS_LINES = new RegExp(
  `([${LABEL_LETTERS}]+)[ \t]*\n(?=[ \t]*([${LABEL_LETTERS}]+))`,
  'g'
);

const joinWrappedName = (broken: string, head: string, tail: string) =>
  NAME_WORD_PAIRS.has(`${head} ${tail}`) ? `${head} ` : broken;

const GROUPED_MILLIGRAMS = '[1-9]\\d{0,2}(?:[.,]\\d{3})+(?=\\s*(?:mg|мг|毫克))';
const FIGURE = new RegExp(
  `(?<![\\d%${LABEL_LETTERS}])(?<![${LABEL_LETTERS}]-)(${GROUPED_MILLIGRAMS}|\\d{1,3}(?:[.,]\\d+)?(?!\\d))(\\s*(?:%|毫克|微克|千焦|千卡|大卡|克|[${LABEL_LETTERS}µ°]+))?`,
  'g'
);
const GRAMS = /^(?:g|gr|г|гр|克)$/;
const MILLIGRAMS = /^(?:mg|мг|毫克)$/;
const UNIT_BESIDE_NAME = /\(\s*(mg|мг|毫克|g|г|克)\s*\)/;
const UNIT_COLUMN = new RegExp(`(?<=[${LABEL_LETTERS})]\\s+)[g9](?=\\s+(?:<\\s*)?\\d)`, 'g');
const MIN_UNIT_COLUMN_ROWS = 3;
const MIN_HEADING_NAMES = 3;
const MIN_NINES = 3;
const MIN_SPACED_NINES = 2;
const SPACED_NINE = /(?<=\d)[ \t]+9(?![\d.,])(?![ \t]*[a-z%])/g;
const DECIMAL_WITH_G_AS_NINE = /^\d+[.,]\d9$/;

const REWRITES: [RegExp, string][] = [
  [new RegExp(`(?<=[${LABEL_LETTERS}])-\n(?=[${LABEL_LETTERS}])`, 'g'), ''],
  [/(?<![\d.,])0(?=(?:\d{2}|[0-8])(?![\d.,]))/g, '0.'],
  [
    new RegExp(
      `(?:(?<![${LABEL_LETTERS}])(?:per|por|pour|pro|je|na|w|x|на|в)\\s*|每\\s*|\\/\\s*)${PER_100_AMOUNT}(?![${LABEL_LETTERS}\\d])`,
      'g'
    ),
    ' ',
  ],
  [new RegExp(`(?<=[${LABEL_LETTERS}])!`, 'g'), 'i'],
  [/亳(?=克)/g, '毫'],
  [/\(\s*[aq9]\s*\)/g, '(g)'],
  [new RegExp(`(?<=\\d\\s*)[aq](?![${LABEL_LETTERS}])`, 'g'), 'g'],
  [
    new RegExp(
      `(?<![${LABEL_LETTERS}\\d])[oо](?=[.,]\\d|\\s*(?:g|mg|г|мг)(?![${LABEL_LETTERS}]))`,
      'g'
    ),
    '0',
  ],
];

type Figure = { digits: string; unit: string };
type Amount = { grams: number; isMeasured: boolean; withoutNine?: number; isDecimalG?: boolean };
type NamedAmounts = { row: LabelRow; amounts: Amount[] };

const isMass = ({ unit }: Figure) => GRAMS.test(unit) || MILLIGRAMS.test(unit);

function milligramsToGrams(digits: string): number {
  const isGrouped = /^[1-9]\d{0,2}([.,]\d{3})+$/.test(digits);

  return (
    (isGrouped ? Number(digits.replace(/[.,]/g, '')) : toLabelNumber(digits)) / MILLIGRAMS_PER_GRAM
  );
}

function amountsIn(segment: string): Amount[] {
  const besideName = UNIT_BESIDE_NAME.exec(segment)?.[1] ?? '';
  const figures = [...segment.matchAll(FIGURE)].map(([, digits, unit = '']) => ({
    digits,
    unit: unit.trim(),
  }));
  const hasUnits = figures.some(isMass);

  return figures.flatMap((figure): Amount[] => {
    const { digits, unit } = figure;
    if (isMass(figure)) {
      return [
        {
          grams: MILLIGRAMS.test(unit) ? milligramsToGrams(digits) : toLabelNumber(digits),
          isMeasured: true,
        },
      ];
    }

    const endsInNine = /^\d+(?:[.,]\d+)?9$/.test(digits);
    if (unit || (hasUnits && !endsInNine)) {
      return [];
    }

    if (besideName) {
      return [
        {
          grams: MILLIGRAMS.test(besideName) ? milligramsToGrams(digits) : toLabelNumber(digits),
          isMeasured: true,
        },
      ];
    }

    return [
      {
        grams: toLabelNumber(digits),
        isMeasured: false,
        withoutNine: endsInNine
          ? toLabelNumber(digits.slice(0, -1).replace(/[.,]$/, ''))
          : undefined,
        isDecimalG: DECIMAL_WITH_G_AS_NINE.test(digits),
      },
    ];
  });
}

const rowOf = (match: RegExpExecArray) => ROW_BY_TERM.get(match[0]) as LabelRow;

function linesOf(text: string): string[] {
  const folded = REWRITES.reduce(
    (current, [printed, meant]) => current.replace(printed, meant),
    foldLabelText(text)
  ).replace(WORDS_ACROSS_LINES, joinWrappedName);
  const hasUnitColumn = (folded.match(UNIT_COLUMN)?.length ?? 0) >= MIN_UNIT_COLUMN_ROWS;

  const unitless = hasUnitColumn ? folded.replace(UNIT_COLUMN, '') : folded;
  const readsSpacedNineAsG = (unitless.match(SPACED_NINE)?.length ?? 0) >= MIN_SPACED_NINES;

  return (readsSpacedNineAsG ? unitless.replace(SPACED_NINE, 'g') : unitless)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function toTable(rows: NamedAmounts[]): LabelTable {
  const all = rows.flatMap(({ amounts }) => amounts);
  const unmeasured = all.filter(({ isMeasured }) => !isMeasured);
  const readsNineAsG =
    unmeasured.length * 2 <= all.length ||
    (unmeasured.length >= MIN_NINES &&
      unmeasured.every(({ withoutNine }) => withoutNine !== undefined));
  const isMeasured = ({ amounts }: NamedAmounts) => amounts.some((amount) => amount.isMeasured);
  const measuredRows = new Set(rows.filter(isMeasured).map(({ row }) => row));
  const showsUnit = ({ amounts }: NamedAmounts) =>
    amounts.some((amount) => amount.isMeasured || (readsNineAsG && amount.isDecimalG));
  const table: LabelTable = new Map();

  for (const { row, amounts } of rows) {
    if (amounts.length > 0 && (!measuredRows.has(row) || showsUnit({ row, amounts }))) {
      const grams = amounts.map((amount) =>
        readsNineAsG ? (amount.withoutNine ?? amount.grams) : amount.grams
      );
      table.set(row, [...(table.get(row) ?? []), grams]);
    }
  }

  return table;
}

export function readTable(text: string): LabelTable {
  const lines = linesOf(text).map((line) => ({ line, names: [...line.matchAll(TERM)] }));

  return toTable(
    lines.flatMap(({ line, names }, index) => {
      const sameLine = names.map((name, position) =>
        amountsIn(line.slice(name.index + name[0].length, names[position + 1]?.index))
      );
      const isHeading =
        new Set(names.map(rowOf)).size >= MIN_HEADING_NAMES &&
        sameLine.every((amounts) => amounts.length === 0);

      return names.map((name, position): NamedAmounts => {
        const next = names[position + 1];
        const amounts = sameLine[position];
        const following = lines[index + 1];
        if (amounts.length > 0 || next || !following || isHeading) {
          return { row: rowOf(name), amounts };
        }

        const [nextName] = following.names;
        const continuation = following.line.slice(0, nextName?.index);

        return {
          row: rowOf(name),
          amounts: !nextName || /^[\s<|.,:–-]*\d/.test(continuation) ? amountsIn(continuation) : [],
        };
      });
    })
  );
}

export const namesRow = (text: string, row: LabelRow): boolean =>
  [...foldLabelText(text).matchAll(TERM)].some((match) => rowOf(match) === row);
