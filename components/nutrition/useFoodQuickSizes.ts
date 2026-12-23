import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type Food from '@/database/models/Food';
import type { useFoodMass } from '@/hooks/useFoodMass';
import { useFoodPortions } from '@/hooks/useFoodPortions';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { QuickSize } from '@/utils/foodAmountEntry';
import { COMMON_GRAM_WEIGHTS, selectQuickSizes } from '@/utils/foodQuickSizes';

const MASS_FRACTION_DIGITS = 1;

export type Portion = {
  name: string;
  gramWeight: number;
};

type UseFoodQuickSizesParams = {
  isServing: boolean;
  showQuickSizes?: boolean;
  showUnitSelector: boolean;
  food?: Food;
  quickSizes?: QuickSize[];
  referenceMealGrams?: number;
  productServingSize?: number;
  productMeasures?: { name: string; gramWeight: number }[];
  mass: ReturnType<typeof useFoodMass>;
};

function hasGramWeight<T extends { gramWeight?: number }>(
  item: T
): item is T & { gramWeight: number } {
  return item.gramWeight != null && item.gramWeight > 0;
}

export function useFoodQuickSizes({
  isServing,
  showQuickSizes = false,
  showUnitSelector,
  food,
  quickSizes,
  referenceMealGrams,
  productServingSize,
  productMeasures,
  mass,
}: UseFoodQuickSizesParams): {
  quickSizes: QuickSize[];
  defaultPortion: Portion | null;
} {
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();

  const shouldLoadPortions =
    !isServing &&
    quickSizes === undefined &&
    referenceMealGrams === undefined &&
    (showQuickSizes ||
      showUnitSelector ||
      Boolean(food) ||
      productServingSize !== undefined ||
      (productMeasures?.length ?? 0) > 0);

  const { portions, allGlobalPortions } = useFoodPortions({
    mode: 'all',
    food,
    visible: shouldLoadPortions,
  });

  const formatQuickSize = useCallback(
    (name: string, gramWeight: number): QuickSize => {
      const formatted = formatRoundedDecimal(mass.toDisplay(gramWeight), MASS_FRACTION_DIGITS);
      const chipLabel =
        name.replace(/\s/g, '') === `${formatted}${mass.unitLabel}`
          ? mass.formatMass(gramWeight)
          : t('portionSizes.portionWithValueUnit', {
              name,
              value: formatted,
              unit: mass.unitLabel,
            });

      return { label: chipLabel, value: gramWeight };
    },
    [t, formatRoundedDecimal, mass]
  );

  const databaseQuickSizes = useMemo(
    () =>
      portions
        .filter(hasGramWeight)
        .map((portion) => formatQuickSize(portion.name, portion.gramWeight)),
    [portions, formatQuickSize]
  );

  const commonPortionQuickSizes = useMemo(
    () =>
      COMMON_GRAM_WEIGHTS.flatMap((weight) => {
        const match = allGlobalPortions.find(
          (portion): portion is typeof portion & { gramWeight: number } =>
            portion.gramWeight === weight
        );

        return match ? [formatQuickSize(match.name, match.gramWeight)] : [];
      }),
    [allGlobalPortions, formatQuickSize]
  );

  const productServingQuickSize = useMemo(() => {
    if (!productServingSize || productServingSize <= 0) {
      return null;
    }

    return formatQuickSize(t('food.foodDetails.serving'), productServingSize);
  }, [productServingSize, formatQuickSize, t]);

  const productMeasureQuickSizes = useMemo(
    () =>
      (productMeasures ?? [])
        .filter((measure) => measure.gramWeight > 0)
        .map((measure) => formatQuickSize(measure.name, measure.gramWeight)),
    [productMeasures, formatQuickSize]
  );

  const effectiveQuickSizes = useMemo(
    () =>
      selectQuickSizes({
        isServing,
        quickSizes,
        referenceMealGrams,
        shouldLoadPortions,
        databaseQuickSizes,
        productServingQuickSize,
        productMeasureQuickSizes,
        commonPortionQuickSizes,
      }),
    [
      isServing,
      quickSizes,
      referenceMealGrams,
      shouldLoadPortions,
      databaseQuickSizes,
      productServingQuickSize,
      productMeasureQuickSizes,
      commonPortionQuickSizes,
    ]
  );

  const defaultPortion = useMemo(() => {
    if (isServing || !showUnitSelector || !food) {
      return null;
    }

    const first = portions.find(hasGramWeight);
    if (first) {
      return { name: first.name, gramWeight: first.gramWeight };
    }

    const firstQuick = effectiveQuickSizes.find((size) => size.value > 0);
    if (firstQuick) {
      return { name: firstQuick.label, gramWeight: firstQuick.value };
    }

    return null;
  }, [isServing, showUnitSelector, food, portions, effectiveQuickSizes]);

  return { quickSizes: effectiveQuickSizes, defaultPortion };
}
