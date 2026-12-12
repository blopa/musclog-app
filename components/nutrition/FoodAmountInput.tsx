import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Chip } from '@/components/theme/Chip';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  amountChoicesFor,
  type AmountUnitChoice,
  densityFromGramsPerUnit,
  densityInUse,
  densityNeedsSaving,
  type FoodAmountValue,
  gramsPerUnit,
  type NutritionBasis,
  switchToVolume,
  VOLUME_STEP,
  VOLUME_UNIT_LABEL_KEYS,
  volumeEntry,
} from '@/utils/foodAmountEntry';
import { DENSITY_REFERENCES } from '@/utils/foodDensity';
import { isPlausibleGramsPerMl, type VolumeUnit } from '@/utils/foodVolume';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
  sanitizeLocalizedDecimalInput,
} from '@/utils/localizedDecimalInput';

type FoodAmountInputProps = {
  label: string;
  foodName: string;
  basis: NutritionBasis;
  value: FoodAmountValue;
  foodGramsPerMl?: number | null;
  onChange: (next: FoodAmountValue) => void;
  testID?: string;
};

const DENSITY_FRACTION_DIGITS = 1;
const VOLUME_FRACTION_DIGITS = 2;

export function FoodAmountInput({
  label,
  foodName,
  basis,
  value,
  foodGramsPerMl,
  onChange,
  testID,
}: FoodAmountInputProps) {
  const theme = useTheme();
  const infoInk = useSkinInk('info');
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const mass = useFoodMass();
  const { formatDecimal } = useFormatAppNumber();
  const decimalSeparator = getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language);

  const choices = useMemo(() => amountChoicesFor(basis, units), [basis, units]);
  const volumeUnit = value.enteredUnit;
  const selected: AmountUnitChoice = volumeUnit ?? 'mass';
  const isServing = basis === 'per_serving';

  const density = densityInUse(foodGramsPerMl, value.gramsPerMl);
  const saveDensity = densityNeedsSaving(foodGramsPerMl, density);
  const densityKnown = isPlausibleGramsPerMl(foodGramsPerMl);

  const [showDensityRow, setShowDensityRow] = useState(false);
  const [showReferences, setShowReferences] = useState(false);
  const [referencePicks, setReferencePicks] = useState(0);

  const weightOfOneUnit = (unit: VolumeUnit) =>
    formatDecimal(mass.toDisplay(gramsPerUnit(density, unit, units)), DENSITY_FRACTION_DIGITS);

  const [densityText, setDensityText] = useKeyedState(
    () => (volumeUnit ? weightOfOneUnit(volumeUnit) : ''),
    [volumeUnit, referencePicks]
  );
  const densityInvalid =
    densityText.trim() !== '' && !densityFromTyped(densityText, volumeUnit ?? 'ml');

  function densityFromTyped(text: string, unit: VolumeUnit): number | undefined {
    const parsed = parseStrictLocalizedNumber(text, decimalSeparator);

    return parsed === null || parsed <= 0
      ? undefined
      : densityFromGramsPerUnit(mass.fromDisplay(parsed), unit, units);
  }

  const emitVolume = (amount: number, unit: VolumeUnit, gramsPerMl: number) =>
    onChange(
      volumeEntry({
        amount,
        unit,
        system: units,
        gramsPerMl,
        saveDensity: densityNeedsSaving(foodGramsPerMl, gramsPerMl),
      })
    );

  const handleChoice = (choice: AmountUnitChoice) => {
    if (choice === selected) {
      return;
    }

    if (choice === 'mass') {
      onChange({ amount: value.amount });
      setShowDensityRow(false);
      setShowReferences(false);

      return;
    }

    onChange(
      switchToVolume({
        grams: volumeUnit !== undefined || densityKnown ? value.amount : undefined,
        unit: choice,
        system: units,
        gramsPerMl: density,
        saveDensity,
      })
    );
  };

  const handleDensityText = (raw: string) => {
    if (!volumeUnit) {
      return;
    }

    const text = sanitizeLocalizedDecimalInput(raw, decimalSeparator, DENSITY_FRACTION_DIGITS);
    setDensityText(text);
    const next = densityFromTyped(text, volumeUnit);
    if (next !== undefined) {
      emitVolume(value.enteredAmount ?? 0, volumeUnit, next);
    }
  };

  const handleReference = (gramsPerMl: number) => {
    if (volumeUnit) {
      emitVolume(value.enteredAmount ?? 0, volumeUnit, gramsPerMl);
      setReferencePicks((count) => count + 1);
    }

    setShowReferences(false);
  };

  let stepper: React.ReactNode;
  if (volumeUnit) {
    const entered = value.enteredAmount ?? 0;
    const step = VOLUME_STEP[volumeUnit];
    stepper = (
      <StepperInput
        label={label}
        value={entered}
        maxFractionDigits={VOLUME_FRACTION_DIGITS}
        onChangeValue={(next) => emitVolume(next, volumeUnit, density)}
        onIncrement={() => emitVolume(entered + step, volumeUnit, density)}
        onDecrement={() => emitVolume(Math.max(0, entered - step), volumeUnit, density)}
        unit={t(VOLUME_UNIT_LABEL_KEYS[volumeUnit])}
      />
    );
  } else if (isServing) {
    stepper = (
      <StepperInput
        label={label}
        value={value.amount}
        maxFractionDigits={2}
        onChangeValue={(next) => onChange({ amount: next })}
        onIncrement={() => onChange({ amount: value.amount + 0.5 })}
        onDecrement={() => onChange({ amount: Math.max(0.5, value.amount - 0.5) })}
        unit={t('food.foodDetails.serving')}
      />
    );
  } else {
    stepper = (
      <StepperInput
        label={label}
        value={mass.toDisplay(value.amount)}
        maxFractionDigits={mass.fractionDigits}
        onChangeValue={(next) => onChange({ amount: mass.gramsAfterEdit(value.amount, next) })}
        onIncrement={() => onChange({ amount: value.amount + mass.stepGrams() })}
        onDecrement={() => onChange({ amount: Math.max(0, value.amount - mass.stepGrams()) })}
        unit={mass.unitLabel}
      />
    );
  }

  const textStyle = {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  };
  const boxTextStyle = { ...textStyle, color: infoInk ?? textStyle.color };

  const showRow = volumeUnit !== undefined && (!densityKnown || showDensityRow);

  return (
    <View testID={testID} style={{ gap: theme.spacing.gap.md }}>
      {choices.length > 0 ? (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('food.volume.unitPicker')}
          className="flex-row flex-wrap gap-2"
        >
          {choices.map((choice) => (
            <Chip
              key={choice}
              label={choice === 'mass' ? mass.unitLabel : t(VOLUME_UNIT_LABEL_KEYS[choice])}
              selected={choice === selected}
              onPress={() => handleChoice(choice)}
              testID={`amount-unit-${choice}`}
            />
          ))}
        </View>
      ) : null}

      {stepper}

      {volumeUnit ? (
        <View style={{ gap: theme.spacing.gap.sm }}>
          <View className="flex-row flex-wrap items-center gap-x-3">
            <Text style={textStyle} testID="amount-weight-hint">
              {t('food.volume.weighsAbout', { weight: mass.formatMass(value.amount) })}
            </Text>
            {densityKnown && !showDensityRow ? (
              <TextButton
                label={t('food.density.change')}
                tone="muted"
                onPress={() => setShowDensityRow(true)}
              />
            ) : null}
          </View>

          {showRow ? (
            <SkinBox
              tone="info"
              style={{
                gap: theme.spacing.gap.sm,
                padding: theme.spacing.padding.md,
                borderRadius: theme.borderRadius.control,
                backgroundColor: theme.colors.background.ink5,
              }}
            >
              <Text style={{ ...boxTextStyle, color: infoInk ?? theme.colors.text.primary }}>
                {t('food.density.question', {
                  unit: t(VOLUME_UNIT_LABEL_KEYS[volumeUnit]),
                  food: foodName,
                })}
              </Text>
              <View className="flex-row flex-wrap items-center gap-3">
                <View className="grow basis-[96px]">
                  <NumericTextField
                    value={densityText}
                    onChangeText={handleDensityText}
                    accessibilityLabel={t('food.density.inputLabel', {
                      unit: t(VOLUME_UNIT_LABEL_KEYS[volumeUnit]),
                      food: foodName,
                      massUnit: mass.unitLabel,
                    })}
                    size="cell"
                    invalid={densityInvalid}
                    testID="density-input"
                  />
                </View>
                <Text style={boxTextStyle}>{mass.unitLabel}</Text>
                <Chip
                  label={t('food.density.like')}
                  role="button"
                  selected={showReferences}
                  onPress={() => setShowReferences((open) => !open)}
                  testID="density-like"
                />
              </View>
              {densityInvalid ? (
                <Text style={{ ...boxTextStyle, color: infoInk ?? theme.colors.status.error }}>
                  {t('food.density.invalid')}
                </Text>
              ) : null}
              {!densityKnown ? (
                <Text style={boxTextStyle}>{t('food.density.estimated')}</Text>
              ) : null}
              {showReferences ? (
                <View accessibilityLabel={t('food.density.likeTitle')} className="gap-2">
                  <Text style={boxTextStyle}>{t('food.density.likeTitle')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {DENSITY_REFERENCES.map((reference) => (
                      <Chip
                        key={reference.key}
                        label={t(reference.labelKey)}
                        role="button"
                        onPress={() => handleReference(reference.gramsPerMl)}
                        testID={`density-reference-${reference.key}`}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </SkinBox>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
