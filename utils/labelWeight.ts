import type { PrintedEnergy } from '@/utils/labelEnergy';
import {
  foldLabelText,
  LABEL_LETTERS,
  PER_100_AMOUNT,
  toLabelNumber,
} from '@/utils/nutritionLabelText';
import { nutritionRules } from '@/utils/rules/nutrition';

const PER_100 = new RegExp(`(?<![\\d.,])${PER_100_AMOUNT}`);
const WEIGHT = `(?<![\\d.,])(\\d{1,3}(?:[.,]\\d+)?)\\s*(?:gr?|ml|г|мл)(?![${LABEL_LETTERS}])`;
const SERVING =
  '(?:serving|portion|porcion|racion|portie|porcao|dose|porzione|porcj|порци|porsiyon)';
const SERVING_WEIGHT = new RegExp(`${SERVING}[^\\n]{0,30}?${WEIGHT}`);

const isAbout = (value: number, target: number) =>
  Math.abs(value / target - 1) <= nutritionRules.labelCheck.servingRatioTolerance;

const weightsIn = (folded: string) =>
  [...folded.matchAll(new RegExp(WEIGHT, 'g'))].map(([, digits]) => toLabelNumber(digits));

export const printsWeight = (text: string, grams: number): boolean =>
  weightsIn(foldLabelText(text)).includes(grams);

export function columnWeights(
  text: string,
  energies: PrintedEnergy[]
): (columnKcal: number) => number {
  const folded = foldLabelText(text);
  if (!PER_100.test(folded)) {
    const serving = toLabelNumber(SERVING_WEIGHT.exec(folded)?.[1] ?? '') || 100;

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
