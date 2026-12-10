import type { EnergyUnit } from '@/constants/settings';

import { displayToEnergyKcal, KJ_PER_KCAL, kjToKcal } from './energyUnit';

type Figure = { value: number; unit?: EnergyUnit };

const KJ_PRINTED = '(?:kj|kilojoules?|кдж)(?![a-zа-я])';
const KCAL_PRINTED = '(?:kcal|kilocalories?|calories?|cal|ккал)(?![a-zа-я])';
const UNIT_AFTER = new RegExp(`^\\s*(?:(${KJ_PRINTED})|(${KCAL_PRINTED}))`);
const UNIT_BEFORE = new RegExp(`(?:(${KJ_PRINTED})|(${KCAL_PRINTED}))[\\s):=]*$`);
const NOT_ENERGY = /^\s*(?:g|mg|µg|mcg|ml|cl|l|oz|%|г|мг|мл)(?![a-zа-я])/;
const RATIO_TOLERANCE = 0.03;

function unitOf([, kj]: RegExpExecArray): EnergyUnit {
  return kj ? 'kj' : 'kcal';
}

function findFigures(text: string): Figure[] {
  const normalized = text
    .toLowerCase()
    .replace(/(^|[^\d.,])(\d) (\d{3})(?=\s*(?:kj|кдж))/g, '$1$2$3')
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
  const namesKcal = /kcal|kilocalor|calorie|ккал/.test(lower);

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
