import type { VolumeUnit } from '@/utils/foodVolume';

export type RecipeTextLine = {
  kind: 'food' | 'subrecipe';
  name: string;
  grams: number;
  enteredUnit?: VolumeUnit;
  enteredAmount?: number;
  children?: readonly RecipeTextLine[];
};

export type RecipeTextFormat = {
  food: (line: { name: string; grams: number }) => string;
  volume: (line: {
    name: string;
    grams: number;
    enteredUnit: VolumeUnit;
    enteredAmount: number;
  }) => string;
  subrecipe: (line: { name: string; grams: number }) => string;
};

const INDENT = '  ';

export function formatRecipeLines(
  lines: readonly RecipeTextLine[],
  format: RecipeTextFormat,
  depth = 0
): string[] {
  const prefix = INDENT.repeat(depth);

  return lines.flatMap((line) => {
    if (line.kind === 'subrecipe') {
      return [
        `${prefix}${format.subrecipe({ name: line.name, grams: line.grams })}`,
        ...formatRecipeLines(line.children ?? [], format, depth + 1),
      ];
    }

    if (line.enteredUnit && line.enteredAmount && line.enteredAmount > 0) {
      return [
        `${prefix}${format.volume({
          name: line.name,
          grams: line.grams,
          enteredUnit: line.enteredUnit,
          enteredAmount: line.enteredAmount,
        })}`,
      ];
    }

    return [`${prefix}${format.food({ name: line.name, grams: line.grams })}`];
  });
}
