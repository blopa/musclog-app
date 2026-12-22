import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { formatDisplayGrams } from '@/utils/formatDisplayWeight';
import { displayToGrams, gramsToDisplay } from '@/utils/unitConversion';
import { getMassUnitI18nKey } from '@/utils/units';

export function useFoodMass(overrideUnits?: Units) {
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const { units: accountUnits } = useSettings();
  const units = overrideUnits ?? accountUnits;
  const unitLabel = t(getMassUnitI18nKey(units));
  const fractionDigits = units === 'imperial' ? 1 : 0;

  const formatMass = useCallback(
    (grams: number) => `${formatDisplayGrams(locale, units, grams)} ${unitLabel}`,
    [locale, units, unitLabel]
  );
  const toDisplay = useCallback((grams: number) => gramsToDisplay(grams, units), [units]);
  const fromDisplay = useCallback((value: number) => displayToGrams(value, units), [units]);
  const stepGrams = useCallback(
    (metricStep = 1) => (units === 'imperial' ? displayToGrams(0.5, units) : metricStep),
    [units]
  );
  const gramsAfterEdit = useCallback(
    (grams: number, entered: number, digits = fractionDigits) => {
      const factor = 10 ** digits;
      const shown = Math.round(gramsToDisplay(grams, units) * factor) / factor;

      return entered === shown ? grams : displayToGrams(entered, units);
    },
    [units, fractionDigits]
  );

  return useMemo(
    () => ({
      unitLabel,
      fractionDigits,
      formatMass,
      toDisplay,
      fromDisplay,
      stepGrams,
      gramsAfterEdit,
    }),
    [unitLabel, fractionDigits, formatMass, toDisplay, fromDisplay, stepGrams, gramsAfterEdit]
  );
}
