import { StepperInput } from 'platework/src/components/StepperInput';
import { useTranslation } from 'react-i18next';

import { useFoodMass } from '@/hooks/useFoodMass';
import {
  subrecipeAmountGrams,
  type SubrecipeBasis,
  subrecipeDisplayAmount,
} from '@/utils/recipeGraph';

type RecipeAmountInputProps = {
  label: string;
  basis: SubrecipeBasis;
  referenceGrams: number;
  recipeServingsCount: number;
  amountGrams: number;
  onChange: (grams: number) => void;
};

const SERVING_STEP = 0.5;
const GRAMS_STEP = 10;

export function RecipeAmountInput({
  label,
  basis,
  referenceGrams,
  recipeServingsCount,
  amountGrams,
  onChange,
}: RecipeAmountInputProps) {
  const { t } = useTranslation();
  const mass = useFoodMass();

  if (basis === 'per_serving') {
    const servings = subrecipeDisplayAmount({
      basis,
      amountGrams,
      referenceGrams,
      recipeServingsCount,
    });
    const toGrams = (count: number) =>
      subrecipeAmountGrams({ basis, amount: count, referenceGrams, recipeServingsCount });

    return (
      <StepperInput
        label={label}
        value={servings}
        maxFractionDigits={2}
        step={SERVING_STEP}
        onChangeValue={(count) => onChange(toGrams(count))}
        onIncrement={() => onChange(toGrams(servings + SERVING_STEP))}
        onDecrement={() => onChange(toGrams(Math.max(0, servings - SERVING_STEP)))}
        unit={t('food.foodDetails.serving')}
      />
    );
  }

  return (
    <StepperInput
      label={label}
      value={mass.toDisplay(amountGrams)}
      maxFractionDigits={mass.fractionDigits}
      onChangeValue={(entered) => onChange(mass.gramsAfterEdit(amountGrams, entered))}
      onIncrement={() => onChange(amountGrams + mass.stepGrams(GRAMS_STEP))}
      onDecrement={() => onChange(Math.max(0, amountGrams - mass.stepGrams(GRAMS_STEP)))}
      unit={mass.unitLabel}
    />
  );
}
