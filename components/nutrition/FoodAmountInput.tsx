import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { FoodDensityRow } from '@/components/nutrition/FoodDensityRow';
import { UnitChipRow } from '@/components/nutrition/UnitChipRow';
import { type Portion, useFoodQuickSizes } from '@/components/nutrition/useFoodQuickSizes';
import { ScrollableChipRow } from '@/components/ScrollableChipRow';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import type { Units } from '@/constants/settings';
import type Food from '@/database/models/Food';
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
  type QuickSize,
  switchToVolume,
  VOLUME_STEP,
  VOLUME_UNIT_LABEL_KEYS,
  volumeEntry,
} from '@/utils/foodAmountEntry';
import { isPlausibleGramsPerMl, type VolumeUnit } from '@/utils/foodVolume';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
  sanitizeLocalizedDecimalInput,
} from '@/utils/localizedDecimalInput';

export type FoodAmountInputProps = {
  label?: string;
  foodName?: string;
  basis?: NutritionBasis;
  value: FoodAmountValue;
  onChange: (next: FoodAmountValue) => void;
  food?: Food;
  foodGramsPerMl?: number | null;
  allowVolume?: boolean;
  unitLabel?: string;
  quickSizes?: QuickSize[];
  showQuickSizes?: boolean;
  referenceMealGrams?: number;
  productServingSize?: number;
  productMeasures?: { name: string; gramWeight: number }[];
  showUnitSelector?: boolean;
  massFractionDigits?: number;
  roundGrams?: boolean;
  framed?: boolean;
  onFocus?: () => void;
  testID?: string;
};

export type ActiveAmountMode =
  | { kind: 'serving' }
  | { kind: 'volume'; unit: VolumeUnit }
  | { kind: 'portion'; portion: Portion }
  | { kind: 'mass'; units: Units };

type StepperSpec = {
  label: string;
  value: number;
  step: number;
  maxFractionDigits: number;
  unit: string;
  onChangeValue: (next: number) => void;
  onIncrement: () => void;
  onDecrement: () => void;
};

const DENSITY_FRACTION_DIGITS = 1;
const VOLUME_FRACTION_DIGITS = 2;
const STEP_GRAMS = 10;
const STEP_OZ = 0.5;
const MASS_FRACTION_DIGITS = 1;

function resolveActiveMode(params: {
  isServing: boolean;
  allowVolume: boolean;
  enteredUnit: VolumeUnit | undefined;
  selectedMode: Units | 'portions' | undefined;
  defaultPortion: Portion | null;
  activeMassUnits: Units;
}): ActiveAmountMode {
  if (params.isServing) {
    return { kind: 'serving' };
  }

  if (params.allowVolume && params.enteredUnit) {
    return { kind: 'volume', unit: params.enteredUnit };
  }

  if (params.selectedMode === 'portions' && params.defaultPortion) {
    return { kind: 'portion', portion: params.defaultPortion };
  }

  return { kind: 'mass', units: params.activeMassUnits };
}

function segmentedValueForMode(mode: ActiveAmountMode): string {
  switch (mode.kind) {
    case 'mass':
      return mode.units;
    case 'portion':
      return 'portions';
    case 'volume':
    case 'serving':
      return '';
  }
}

export function resolveStepperSpec(params: {
  mode: ActiveAmountMode;
  value: FoodAmountValue;
  resolvedLabel: string;
  unitLabel?: string;
  density: number;
  mass: ReturnType<typeof useFoodMass>;
  massFractionDigits: number;
  onChange: (next: FoodAmountValue) => void;
  emitMass: (nextGrams: number) => void;
  emitVolume: (amount: number, unit: VolumeUnit, gramsPerMl: number) => void;
  t: (key: string) => string;
}): StepperSpec {
  const {
    mode,
    value,
    resolvedLabel,
    unitLabel,
    density,
    mass,
    massFractionDigits,
    onChange,
    emitMass,
    emitVolume,
    t,
  } = params;

  switch (mode.kind) {
    case 'volume': {
      const entered = value.enteredAmount ?? 0;
      const step = VOLUME_STEP[mode.unit];

      return {
        label: resolvedLabel,
        value: entered,
        step,
        maxFractionDigits: VOLUME_FRACTION_DIGITS,
        unit: t(VOLUME_UNIT_LABEL_KEYS[mode.unit]),
        onChangeValue: (next) => emitVolume(next, mode.unit, density),
        onIncrement: () => emitVolume(entered + step, mode.unit, density),
        onDecrement: () => emitVolume(Math.max(0, entered - step), mode.unit, density),
      };
    }

    case 'serving':
      return {
        label: resolvedLabel,
        value: value.amount,
        step: 0.5,
        maxFractionDigits: 2,
        unit: unitLabel || t('food.foodDetails.serving'),
        onChangeValue: (next) => onChange({ amount: next }),
        onIncrement: () => onChange({ amount: value.amount + 0.5 }),
        onDecrement: () => onChange({ amount: Math.max(0.5, value.amount - 0.5) }),
      };

    case 'portion': {
      const { portion } = mode;
      const servingCount =
        portion.gramWeight > 0 ? Math.round((value.amount / portion.gramWeight) * 100) / 100 : 1;

      return {
        label: t('food.foodDetails.servings'),
        value: servingCount,
        step: 0.5,
        maxFractionDigits: 2,
        unit: /^\d/.test(portion.name) ? `× ${portion.name}` : portion.name,
        onChangeValue: (count) =>
          count === servingCount
            ? emitMass(value.amount)
            : emitMass(portion.gramWeight * Math.max(0.5, count)),
        onIncrement: () => emitMass(portion.gramWeight * (servingCount + 0.5)),
        onDecrement: () => emitMass(portion.gramWeight * Math.max(0.5, servingCount - 0.5)),
      };
    }

    case 'mass': {
      const stepAmount = mass.stepGrams(STEP_GRAMS);
      const stepDisplay = mode.units === 'imperial' ? STEP_OZ : STEP_GRAMS;

      return {
        label: resolvedLabel,
        value: mass.toDisplay(value.amount),
        step: stepDisplay,
        maxFractionDigits: massFractionDigits,
        unit: mass.unitLabel,
        onChangeValue: (next) =>
          emitMass(mass.gramsAfterEdit(value.amount, next, massFractionDigits)),
        onIncrement: () => emitMass(value.amount + stepAmount),
        onDecrement: () => emitMass(Math.max(0, value.amount - stepAmount)),
      };
    }
  }
}

export function FoodAmountInput({
  label,
  foodName = '',
  basis = 'per_100g',
  value,
  onChange,
  food,
  foodGramsPerMl: foodGramsPerMlProp,
  allowVolume = true,
  unitLabel,
  quickSizes,
  showQuickSizes = false,
  referenceMealGrams,
  productServingSize,
  productMeasures,
  showUnitSelector = false,
  massFractionDigits = MASS_FRACTION_DIGITS,
  roundGrams = false,
  framed = false,
  onFocus,
  testID,
}: FoodAmountInputProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { units: preferredUnits, showFoodWeightUnits } = useSettings();
  const [selectedMode, setSelectedMode] = useState<Units | 'portions'>();

  const isServing = basis === 'per_serving';
  const canChooseUnits = !isServing && showUnitSelector && showFoodWeightUnits;
  const activeMassUnits: Units =
    canChooseUnits && selectedMode && selectedMode !== 'portions' ? selectedMode : preferredUnits;
  const mass = useFoodMass(activeMassUnits);
  const { formatDecimal } = useFormatAppNumber();
  const decimalSeparator = getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language);

  const foodGramsPerMl = foodGramsPerMlProp ?? food?.gramsPerMl;
  const effectiveFoodName = foodName || food?.name || '';

  const density = densityInUse(foodGramsPerMl, value.gramsPerMl);
  const saveDensity = densityNeedsSaving(foodGramsPerMl, density);
  const densityKnown = isPlausibleGramsPerMl(foodGramsPerMl);

  const [showDensityRow, setShowDensityRow] = useState(false);
  const [referencePicks, setReferencePicks] = useState(0);

  const { quickSizes: effectiveQuickSizes, defaultPortion } = useFoodQuickSizes({
    isServing,
    showQuickSizes,
    showUnitSelector,
    food,
    quickSizes,
    referenceMealGrams,
    productServingSize,
    productMeasures,
    mass,
  });

  const mode = resolveActiveMode({
    isServing,
    allowVolume,
    enteredUnit: value.enteredUnit,
    selectedMode,
    defaultPortion,
    activeMassUnits,
  });
  const activeVolumeUnit = mode.kind === 'volume' ? mode.unit : undefined;
  const selectedChoice: AmountUnitChoice = mode.kind === 'volume' ? mode.unit : 'mass';

  const showModeSelector =
    !isServing && showUnitSelector && (canChooseUnits || defaultPortion !== null);

  const allChoices = useMemo(
    () => (allowVolume ? amountChoicesFor(basis, preferredUnits) : []),
    [allowVolume, basis, preferredUnits]
  );
  const chipChoices = useMemo(
    () => (showModeSelector ? allChoices.filter((choice) => choice !== 'mass') : allChoices),
    [allChoices, showModeSelector]
  );

  const weightOfOneUnit = (unit: VolumeUnit) =>
    formatDecimal(
      mass.toDisplay(gramsPerUnit(density, unit, preferredUnits)),
      DENSITY_FRACTION_DIGITS
    );

  const [densityText, setDensityText] = useKeyedState(
    () => (activeVolumeUnit ? weightOfOneUnit(activeVolumeUnit) : ''),
    [activeVolumeUnit, referencePicks, activeMassUnits]
  );

  function densityFromTyped(text: string, unit: VolumeUnit): number | undefined {
    const parsed = parseStrictLocalizedNumber(text, decimalSeparator);

    return parsed === null || parsed <= 0
      ? undefined
      : densityFromGramsPerUnit(mass.fromDisplay(parsed), unit, preferredUnits);
  }

  const densityInvalid =
    densityText.trim() !== '' && !densityFromTyped(densityText, activeVolumeUnit ?? 'ml');

  const emitMass = (nextGrams: number) =>
    onChange({ amount: roundGrams ? Math.round(nextGrams) : nextGrams });

  const emitVolume = (amount: number, unit: VolumeUnit, gramsPerMl: number) =>
    onChange(
      volumeEntry({
        amount,
        unit,
        system: preferredUnits,
        gramsPerMl,
        saveDensity: densityNeedsSaving(foodGramsPerMl, gramsPerMl),
      })
    );

  const clearVolume = () => {
    setShowDensityRow(false);
    if (activeVolumeUnit !== undefined) {
      emitMass(value.amount);
    }
  };

  const handleModeChange = (nextMode: string) => {
    setSelectedMode(nextMode as Units | 'portions');
    clearVolume();
  };

  const handleChoice = (choice: AmountUnitChoice) => {
    if (choice === selectedChoice) {
      if (showModeSelector && choice !== 'mass') {
        clearVolume();
      }

      return;
    }

    if (choice === 'mass') {
      clearVolume();
      if (selectedMode === 'portions') {
        setSelectedMode(activeMassUnits);
      }

      return;
    }

    if (selectedMode === 'portions') {
      setSelectedMode(activeMassUnits);
    }

    onChange(
      switchToVolume({
        grams: activeVolumeUnit !== undefined || densityKnown ? value.amount : undefined,
        unit: choice,
        system: preferredUnits,
        gramsPerMl: density,
        saveDensity,
      })
    );
  };

  const handleDensityText = (raw: string) => {
    if (!activeVolumeUnit) {
      return;
    }

    const text = sanitizeLocalizedDecimalInput(raw, decimalSeparator, DENSITY_FRACTION_DIGITS);
    setDensityText(text);
    const next = densityFromTyped(text, activeVolumeUnit);
    if (next !== undefined) {
      emitVolume(value.enteredAmount ?? 0, activeVolumeUnit, next);
    }
  };

  const handleReference = (gramsPerMl: number) => {
    if (!activeVolumeUnit) {
      return;
    }

    emitVolume(value.enteredAmount ?? 0, activeVolumeUnit, gramsPerMl);
    setReferencePicks((count) => count + 1);
  };

  const quickSizeTabs = useMemo(
    () => effectiveQuickSizes.map((size) => ({ id: String(size.value), label: size.label })),
    [effectiveQuickSizes]
  );

  const resolvedLabel =
    label ?? (isServing ? t('food.foodDetails.servings') : t('food.foodDetails.servingSize'));
  const stepperSpec = resolveStepperSpec({
    mode,
    value,
    resolvedLabel,
    unitLabel,
    density,
    mass,
    massFractionDigits,
    onChange,
    emitMass,
    emitVolume,
    t,
  });

  const textStyle = {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  };
  const showDensityRowNow = activeVolumeUnit !== undefined && (!densityKnown || showDensityRow);
  const displayQuickSizes = mode.kind === 'mass' && quickSizeTabs.length > 0;

  const content = (
    <View
      testID={testID}
      style={{
        gap: theme.spacing.gap.md,
        ...(framed ? { padding: theme.spacing.padding.lg } : {}),
        ...(framed && displayQuickSizes ? { paddingBottom: theme.spacing.padding.md } : {}),
      }}
    >
      {showModeSelector ? (
        <SegmentedControl
          variant="outline"
          options={[
            ...(canChooseUnits || preferredUnits === 'metric'
              ? [{ label: t('food.foodDetails.byGrams'), value: 'metric' }]
              : []),
            ...(canChooseUnits || preferredUnits === 'imperial'
              ? [{ label: t('food.foodDetails.byOz'), value: 'imperial' }]
              : []),
            ...(defaultPortion
              ? [{ label: t('food.foodDetails.servings'), value: 'portions' }]
              : []),
          ]}
          value={segmentedValueForMode(mode)}
          onValueChange={handleModeChange}
        />
      ) : null}

      {chipChoices.length > 0 ? (
        <UnitChipRow
          choices={chipChoices}
          choiceLabels={Object.fromEntries(
            chipChoices
              .filter((choice) => choice !== 'mass')
              .map((choice) => [choice, t(VOLUME_UNIT_LABEL_KEYS[choice])])
          )}
          selected={selectedChoice}
          label={t('food.volume.unitPicker')}
          massUnitLabel={mass.unitLabel}
          gap={theme.spacing.gap.sm}
          verticalPadding={theme.spacing.padding.xs}
          onChoice={handleChoice}
        />
      ) : null}

      <StepperInput
        label={stepperSpec.label}
        value={stepperSpec.value}
        step={stepperSpec.step}
        maxFractionDigits={stepperSpec.maxFractionDigits}
        onChangeValue={stepperSpec.onChangeValue}
        onIncrement={stepperSpec.onIncrement}
        onDecrement={stepperSpec.onDecrement}
        onFocus={onFocus}
        unit={stepperSpec.unit}
        variant={framed ? 'portion' : undefined}
      />

      {displayQuickSizes ? (
        <ScrollableChipRow
          tabs={quickSizeTabs}
          activeTab={String(value.amount)}
          onTabChange={(id) => emitMass(Number(id))}
          showContainer={false}
          inactiveBackgroundColor={theme.colors.background.card}
          platedInactiveOutline
          scrollViewContentContainerStyle={{
            paddingHorizontal: theme.spacing.padding.zero,
            paddingVertical: theme.spacing.padding.xs,
          }}
        />
      ) : null}

      {activeVolumeUnit ? (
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

          {showDensityRowNow ? (
            <FoodDensityRow
              volumeUnit={activeVolumeUnit}
              foodName={effectiveFoodName}
              massUnitLabel={mass.unitLabel}
              densityKnown={densityKnown}
              densityText={densityText}
              densityInvalid={densityInvalid}
              onDensityText={handleDensityText}
              onReference={handleReference}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return framed ? <GenericCard variant="flat">{content}</GenericCard> : content;
}
