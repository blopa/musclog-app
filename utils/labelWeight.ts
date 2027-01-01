import type { PrintedEnergy } from '@/utils/labelEnergy';
import {
  foldLabelText,
  LABEL_LETTERS,
  PER_100_AMOUNT,
  toLabelNumber,
} from '@/utils/nutritionLabelText';
import { nutritionRules } from '@/utils/rules/nutrition';

const PER_100 = new RegExp(`(?<![\\d.,])${PER_100_AMOUNT}`);
const WEIGHT = `(?<![\\d.,])(\\d{1,3}(?:[.,]\\d+)?)\\s*(?:gr?|ml|г|мл|克|毫升)(?![${LABEL_LETTERS}])`;
const SERVING =
  '(?:serving|portion|porcion|racion|portie|porcao|dose|porzione|porcj|порци|porsiyon|每份|每一份|食用份量)';
const SERVING_WEIGHT = new RegExp(`${SERVING}[^\\n]{0,30}?${WEIGHT}`);
const NAMES_SERVING = new RegExp(SERVING);

export type ColumnWeight = { grams: number; isPerServing: boolean };

const isAbout = (value: number, target: number) =>
  Math.abs(value / target - 1) <= nutritionRules.labelCheck.servingRatioTolerance;

const weightsIn = (folded: string) =>
  [...folded.matchAll(new RegExp(WEIGHT, 'g'))].map(([, digits]) => toLabelNumber(digits));

export const printsWeight = (text: string, grams: number): boolean =>
  weightsIn(foldLabelText(text)).includes(grams);

const namesOnlyServings = (folded: string): boolean =>
  !PER_100.test(folded) && NAMES_SERVING.test(folded);

export const printsOnlyServings = (text: string): boolean => namesOnlyServings(foldLabelText(text));

export function columnWeights(
  text: string,
  energies: PrintedEnergy[]
): (columnKcal: number, column: number) => ColumnWeight {
  const folded = foldLabelText(text);
  if (!PER_100.test(folded)) {
    const serving = toLabelNumber(SERVING_WEIGHT.exec(folded)?.[1] ?? '');
    const weight = {
      grams: serving || 100,
      isPerServing: !serving && namesOnlyServings(folded),
    };

    return () => weight;
  }

  const servings = weightsIn(folded).filter((weight) => weight > 0 && weight !== 100);

  return (columnKcal, column) => {
    const ratios = energies
      .filter(({ kcal }) => kcal > 0 && !isAbout(kcal, columnKcal))
      .map(({ kcal }) => columnKcal / kcal);
    const isPer100 = servings.some((weight) =>
      ratios.some((ratio) => isAbout(ratio, 100 / weight))
    );
    const serving = servings.find((weight) => ratios.some((ratio) => isAbout(ratio, weight / 100)));

    const isPortionColumn = !isPer100 && serving === undefined && column > 0 && ratios.length > 0;

    return { grams: isPer100 ? 100 : (serving ?? 100), isPerServing: isPortionColumn };
  };
}
