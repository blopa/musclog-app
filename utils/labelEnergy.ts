import type { EnergyUnit } from '@/constants/settings';
import { LABEL_LETTERS, toHalfWidth } from '@/utils/nutritionLabelText';

import { displayToEnergyKcal, KJ_PER_KCAL, kjToKcal } from './energyUnit';

type Figure = { value: number; unit?: EnergyUnit };

const KJ_PRINTED = `(?:kj|kilojoules?|кдж|千焦)(?![${LABEL_LETTERS}])`;
const KCAL_PRINTED = `(?:kcal|kilocalories?|calories?|cal|ккал|千卡|大卡)(?![${LABEL_LETTERS}])`;
const UNIT_AFTER = new RegExp(`^\\s*(?:(${KJ_PRINTED})|(${KCAL_PRINTED}))`);
const UNIT_BEFORE = new RegExp(`(?:(${KJ_PRINTED})|(${KCAL_PRINTED}))[\\s):=]*$`);
const NOT_ENERGY = new RegExp(
  `^\\s*(?:g|mg|µg|mcg|ml|cl|l|oz|%|г|мг|мл|克|毫克|微克|毫升)(?![${LABEL_LETTERS}])`
);
const RATIO_TOLERANCE = 0.03;
const CHINESE_ENERGY_ROW = /能量|热量/;

function unitOf([, kj]: RegExpExecArray): EnergyUnit {
  return kj ? 'kj' : 'kcal';
}

function findFigures(text: string): Figure[] {
  const normalized = toHalfWidth(text)
    .toLowerCase()
    .replace(/(^|[^\d.,])(\d) (\d{3})(?=\s*(?:kj|кдж|千焦))/g, '$1$2$3')
    .replace(/(\d)[.,](\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d),(\d)/g, '$1.$2');

  return [...normalized.matchAll(/\d+(?:\.\d+)?/g)].flatMap((match) => {
    const after = normalized.slice(match.index + match[0].length);
    if (NOT_ENERGY.test(after)) {
      return [];
    }

    const printed = UNIT_AFTER.exec(after) ?? UNIT_BEFORE.exec(normalized.slice(0, match.index));

    return [{ value: Number(match[0]), unit: printed ? unitOf(printed) : undefined }];
  });
}

function onlyUnitNamed(text: string): EnergyUnit | undefined {
  const lower = text.toLowerCase();
  const namesKj = new RegExp(KJ_PRINTED).test(lower);
  const namesKcal = /kcal|kilocalor|calorie|ккал|千卡|大卡/.test(lower);

  if (namesKj === namesKcal) {
    return undefined;
  }

  return namesKj ? 'kj' : 'kcal';
}

function isSameEnergy(kcal: Figure, kj: Figure): boolean {
  return (
    kcal.value > 0 &&
    (!kcal.unit || kcal.unit !== kj.unit) &&
    Math.abs(kj.value / kcal.value - KJ_PER_KCAL) <= RATIO_TOLERANCE * KJ_PER_KCAL
  );
}

function chooseKcal(
  figures: Figure[],
  picked: EnergyUnit | '',
  onlyPrinted: EnergyUnit | undefined
): number | undefined {
  for (const kcal of figures) {
    const kj = figures.find((other) => isSameEnergy(kcal, other));
    if (kj) {
      return picked === 'kj' ? kjToKcal(kj.value) : kcal.value;
    }
  }

  const wanted = picked || 'kcal';
  const figure =
    figures.find(({ unit }) => unit === wanted) ?? figures.find(({ unit }) => unit) ?? figures[0];

  return figure && displayToEnergyKcal(figure.value, onlyPrinted ?? figure.unit ?? wanted);
}

export function readLabelEnergyKcal(
  copiedText: string,
  picked: EnergyUnit | '',
  labelText = ''
): number {
  const onlyPrinted = onlyUnitNamed(labelText);
  const fromCopy = chooseKcal(findFigures(copiedText), picked, onlyPrinted);
  if (fromCopy !== undefined) {
    return fromCopy;
  }

  const labelled = findFigures(labelText).filter(({ unit }) => unit);

  return chooseKcal(labelled, picked, onlyPrinted) ?? 0;
}

export type PrintedEnergy = { kcal: number; unit: EnergyUnit };

export const isSamePrintedEnergy = (a: PrintedEnergy, b: PrintedEnergy): boolean =>
  Math.abs(a.kcal - b.kcal) <= RATIO_TOLERANCE * b.kcal;

const DAILY_REFERENCE = /(?:8[\s.,]?400|2[\s.,]?000)(?=\s*[kк千])/gi;
const NAMES_ENERGY = /kcal|k[jl]|кдж|ккал|千焦|千卡|大卡|能量|热量|calor|\d\s*\/\s*\d/i;

const isSamePair = (kj?: Figure, kcal?: Figure) =>
  kj !== undefined && kcal !== undefined && isSameEnergy(kcal, kj);

function unitInRow(figures: Figure[], index: number, line: string): EnergyUnit | undefined {
  const figure = figures[index];
  const [before, after] = [figures[index - 1], figures[index + 1]];
  if (isSamePair(figure, after) || isSamePair(figure, before)) {
    return 'kj';
  }

  if (isSamePair(before, figure) || isSamePair(after, figure)) {
    return 'kcal';
  }

  if (figure.unit) {
    return figure.unit;
  }

  const named = new Set(figures.flatMap(({ unit }) => (unit ? [unit] : [])));

  if (named.size > 0) {
    return named.size === 1 ? [...named][0] : undefined;
  }

  // GB 28050 prints energy in kilojoules, and ML Kit often garbles the unit.
  return CHINESE_ENERGY_ROW.test(line) ? 'kj' : undefined;
}

export function printedEnergies(text: string): PrintedEnergy[] {
  return text
    .replace(DAILY_REFERENCE, ' ')
    .split('\n')
    .filter((line) => NAMES_ENERGY.test(line))
    .flatMap((line) => {
      const figures = findFigures(line);

      return figures.flatMap(({ value }, index): PrintedEnergy[] => {
        const unit = unitInRow(figures, index, line);

        return unit ? [{ kcal: unit === 'kj' ? kjToKcal(value) : value, unit }] : [];
      });
    });
}
