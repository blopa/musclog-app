import type { PrintedEnergy } from '@/utils/labelEnergy';
import { foldLabelText } from '@/utils/nutritionLabelText';
import { nutritionRules } from '@/utils/rules/nutrition';

const PER_100 = /(?<![\d.,])100\s*(?:g|ml|г|мл|6|9)/;
const WEIGHT = '(?<![\\d.,])(\\d{1,3}(?:[.,]\\d+)?)\\s*(?:gr?|ml|г|мл)(?![a-zа-я])';
const SERVING =
  '(?:serving|portion|porcion|racion|portie|porcao|dose|porzione|porcj|порци|porsiyon)';
const SERVING_WEIGHT = new RegExp(`${SERVING}[^\\n]{0,30}?${WEIGHT}`);

const toNumber = (digits: string) => Number(digits.replace(',', '.'));

const isAbout = (value: number, target: number) =>
  Math.abs(value / target - 1) <= nutritionRules.labelCheck.servingRatioTolerance;

const weightsIn = (folded: string) =>
  [...folded.matchAll(new RegExp(WEIGHT, 'g'))].map(([, digits]) => toNumber(digits));

export const printsWeight = (text: string, grams: number): boolean =>
  weightsIn(foldLabelText(text)).includes(grams);

export function columnWeights(
  text: string,
  energies: PrintedEnergy[]
): (columnKcal: number) => number {
  const folded = foldLabelText(text);
  if (!PER_100.test(folded)) {
    const serving = toNumber(SERVING_WEIGHT.exec(folded)?.[1] ?? '') || 100;

    return () => serving;
  }

  const servings = weightsIn(folded).filter((weight) => weight > 0 && weight !== 100);

  return (columnKcal) => {
    const ratios = energies
      .filter(({ kcal }) => kcal > 0 && !isAbout(kcal, columnKcal))
      .map(({ kcal }) => columnKcal / kcal);
    const isPer100 = servings.some((weight) =>
      ratios.some((ratio) => isAbout(ratio, 100 / weight))
    );
    const serving = servings.find((weight) => ratios.some((ratio) => isAbout(ratio, weight / 100)));

    return isPer100 ? 100 : (serving ?? 100);
  };
}
