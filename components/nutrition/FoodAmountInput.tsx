import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView as RNScrollView, Text, View } from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';

import { GenericCard } from '@/components/cards/GenericCard';
import { FilterTabs } from '@/components/FilterTabs';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Chip } from '@/components/theme/Chip';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import type { Units } from '@/constants/settings';
import type Food from '@/database/models/Food';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFoodPortions } from '@/hooks/useFoodPortions';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { hidesContentToTheRight } from '@/components/workout/session/scrollOverflow';
import {
  amountChoicesFor,
  type AmountUnitChoice,
  densityFromGramsPerUnit,
  densityInUse,
  densityNeedsSaving,
  type FoodAmountValue,
  gramsPerUnit,
  mealGramsQuickSizes,
  type NutritionBasis,
  type QuickSize,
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

const DENSITY_FRACTION_DIGITS = 1;
const VOLUME_FRACTION_DIGITS = 2;
const STEP_GRAMS = 10;
const STEP_OZ = 0.5;
const MASS_FRACTION_DIGITS = 1;
const COMMON_GRAM_WEIGHTS = [25, 50, 100, 200] as const;
const EDGE_FADE_WIDTH = 40;
const EDGE_FADE_STOPS = [
  { alpha: 0, location: 0 },
  { alpha: 0.35, location: 0.35 },
  { alpha: 0.75, location: 0.7 },
  { alpha: 1, location: 1 },
] as const;
const UnitScrollView = Platform.OS === 'ios' ? RNScrollView : GHScrollView;

function UnitChipRow({
  choices,
  choiceLabels,
  selected,
  label,
  massUnitLabel,
  gap,
  verticalPadding,
  onChoice,
}: {
  choices: readonly AmountUnitChoice[];
  choiceLabels: Record<string, string>;
  selected: AmountUnitChoice;
  label: string;
  massUnitLabel: string;
  gap: number;
  verticalPadding: number;
  onChoice: (choice: AmountUnitChoice) => void;
}) {
  const surface = useSurfaceColor();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const hasMoreRight = hidesContentToTheRight(viewportWidth, contentWidth, offsetX);
  return (
    <View>
      <UnitScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContentWidth(width)}
        onScroll={(event) => setOffsetX(event.nativeEvent.contentOffset.x)}
        scrollEventThrottle={32}
        contentContainerStyle={{ gap, paddingVertical: verticalPadding }}
        className="flex-row"
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        testID="amount-unit-scroll"
      >
        {choices.map((choice) => (
          <Chip
            key={choice}
            label={choice === 'mass' ? massUnitLabel : choiceLabels[choice]}
            selected={choice === selected}
            onPress={() => onChoice(choice)}
            testID={`amount-unit-${choice}`}
          />
        ))}
      </UnitScrollView>
      {hasMoreRight ? (
        <LinearGradient
          testID="amount-unit-fade"
          pointerEvents="none"
          colors={[
            addOpacityToHex(surface, EDGE_FADE_STOPS[0].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[1].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[2].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[3].alpha),
          ]}
          locations={[
            EDGE_FADE_STOPS[0].location,
            EDGE_FADE_STOPS[1].location,
            EDGE_FADE_STOPS[2].location,
            EDGE_FADE_STOPS[3].location,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: EDGE_FADE_WIDTH }}
        />
      ) : null}
    </View>
  );
}

function isFarEnough(candidateGrams: number, existingGrams: number[]): boolean {
  return existingGrams.every((g) => {
    const diff = Math.abs(candidateGrams - g);

    return diff / Math.max(candidateGrams, g) >= 0.2;
  });
}

function hasGramWeight<T extends { gramWeight?: number }>(
  item: T
): item is T & { gramWeight: number } {
  return item.gramWeight != null && item.gramWeight > 0;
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
  const infoInk = useSkinInk('info');
  const { t, i18n } = useTranslation();
  const { units: preferredUnits, showFoodWeightUnits } = useSettings();
  const [selectedMode, setSelectedMode] = useState<Units | 'portions'>();

  const isServing = basis === 'per_serving';
  const canChooseUnits = !isServing && showUnitSelector && showFoodWeightUnits;
  const activeMassUnits: Units =
    canChooseUnits && selectedMode && selectedMode !== 'portions' ? selectedMode : preferredUnits;
  const mass = useFoodMass(activeMassUnits);
  const { formatDecimal, formatRoundedDecimal } = useFormatAppNumber();
  const decimalSeparator = getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language);

  const foodGramsPerMl = foodGramsPerMlProp ?? food?.gramsPerMl;
  const effectiveFoodName = foodName || food?.name || '';
  const volumeUnit = allowVolume && !isServing ? value.enteredUnit : undefined;
  const selected: AmountUnitChoice = volumeUnit ?? 'mass';

  const density = densityInUse(foodGramsPerMl, value.gramsPerMl);
  const saveDensity = densityNeedsSaving(foodGramsPerMl, density);
  const densityKnown = isPlausibleGramsPerMl(foodGramsPerMl);

  const [showDensityRow, setShowDensityRow] = useState(false);
  const [showReferences, setShowReferences] = useState(false);
  const [referencePicks, setReferencePicks] = useState(0);

  const shouldLoadPortions =
    !isServing &&
    quickSizes === undefined &&
    referenceMealGrams === undefined &&
    (framed ||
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

  const effectiveQuickSizes = useMemo(() => {
    if (isServing) {
      return [];
    }

    if (quickSizes !== undefined) {
      return quickSizes;
    }

    if (referenceMealGrams !== undefined) {
      return mealGramsQuickSizes(referenceMealGrams);
    }

    if (!shouldLoadPortions) {
      return [];
    }

    const apiPortions: QuickSize[] = [];
    if (productServingQuickSize) {
      apiPortions.push(productServingQuickSize);
    }

    for (const measure of productMeasureQuickSizes) {
      if (!apiPortions.some((existing) => existing.value === measure.value)) {
        apiPortions.push(measure);
      }
    }

    const foodDbPortions = databaseQuickSizes;
    const alreadyShown = [...foodDbPortions, ...apiPortions].filter(
      (item, index, list) => list.findIndex((other) => other.value === item.value) === index
    );

    const apiCount = apiPortions.length;
    let supplement: QuickSize[] = [];

    if (apiCount === 0) {
      supplement = commonPortionQuickSizes.filter(
        (candidate) => !alreadyShown.some((shown) => shown.value === candidate.value)
      );
    } else if (apiCount <= 2) {
      const existingGrams = alreadyShown.map((item) => item.value);
      const picked: QuickSize[] = [];
      while (picked.length < 2) {
        const combined = [...existingGrams, ...picked.map((item) => item.value)];
        const candidates = commonPortionQuickSizes.filter(
          (candidate) =>
            !alreadyShown.some((shown) => shown.value === candidate.value) &&
            !picked.some((item) => item.value === candidate.value) &&
            isFarEnough(candidate.value, combined)
        );
        if (candidates.length === 0) {
          break;
        }

        candidates.sort((a, b) => {
          const distA = Math.min(...existingGrams.map((g) => Math.abs(a.value - g)));
          const distB = Math.min(...existingGrams.map((g) => Math.abs(b.value - g)));

          return distA - distB;
        });
        picked.push(candidates[0]);
      }

      supplement = picked;
    } else if (apiCount === 3 && !apiPortions.some((item) => item.value === 100)) {
      const entry = commonPortionQuickSizes.find((item) => item.value === 100);
      if (entry && !alreadyShown.some((shown) => shown.value === 100)) {
        supplement = [entry];
      }
    }

    const result: QuickSize[] = foodDbPortions.filter(
      (item, index, list) => list.findIndex((other) => other.value === item.value) === index
    );
    for (const item of apiPortions) {
      if (!result.some((existing) => existing.value === item.value)) {
        result.push(item);
      }
    }

    for (const item of supplement) {
      if (!result.some((existing) => existing.value === item.value)) {
        result.push(item);
      }
    }

    return result;
  }, [
    isServing,
    quickSizes,
    referenceMealGrams,
    shouldLoadPortions,
    databaseQuickSizes,
    productServingQuickSize,
    productMeasureQuickSizes,
    commonPortionQuickSizes,
  ]);

  const defaultPortionForMode = useMemo(() => {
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

  const servingMode =
    selectedMode === 'portions' && defaultPortionForMode ? 'portions' : activeMassUnits;
  const showModeSelector =
    !isServing && showUnitSelector && (canChooseUnits || defaultPortionForMode !== null);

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
    () => (volumeUnit ? weightOfOneUnit(volumeUnit) : ''),
    [volumeUnit, referencePicks, activeMassUnits]
  );

  function densityFromTyped(text: string, unit: VolumeUnit): number | undefined {
    const parsed = parseStrictLocalizedNumber(text, decimalSeparator);

    return parsed === null || parsed <= 0
      ? undefined
      : densityFromGramsPerUnit(mass.fromDisplay(parsed), unit, preferredUnits);
  }

  const densityInvalid =
    densityText.trim() !== '' && !densityFromTyped(densityText, volumeUnit ?? 'ml');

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
    setShowReferences(false);
    if (volumeUnit !== undefined) {
      emitMass(value.amount);
    }
  };

  const handleModeChange = (nextMode: string) => {
    setSelectedMode(nextMode as Units | 'portions');
    clearVolume();
  };

  const handleChoice = (choice: AmountUnitChoice) => {
    if (choice === selected) {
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
        grams: volumeUnit !== undefined || densityKnown ? value.amount : undefined,
        unit: choice,
        system: preferredUnits,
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

  const servingCount = useMemo(() => {
    if (!defaultPortionForMode || defaultPortionForMode.gramWeight <= 0) {
      return 1;
    }

    return Math.round((value.amount / defaultPortionForMode.gramWeight) * 100) / 100;
  }, [value.amount, defaultPortionForMode]);

  const quickSizeTabs = useMemo(
    () =>
      effectiveQuickSizes
        .filter(
          (size, index, list) => list.findIndex((other) => other.value === size.value) === index
        )
        .map((size) => ({ id: String(size.value), label: size.label })),
    [effectiveQuickSizes]
  );

  const stepperVariant = framed ? 'portion' : undefined;
  const resolvedLabel =
    label ?? (isServing ? t('food.foodDetails.servings') : t('food.foodDetails.servingSize'));
  const stepAmount = mass.stepGrams(STEP_GRAMS);
  const stepDisplay = activeMassUnits === 'imperial' ? STEP_OZ : STEP_GRAMS;

  let stepper: React.ReactNode;
  if (volumeUnit) {
    const entered = value.enteredAmount ?? 0;
    const step = VOLUME_STEP[volumeUnit];
    stepper = (
      <StepperInput
        label={resolvedLabel}
        value={entered}
        step={step}
        maxFractionDigits={VOLUME_FRACTION_DIGITS}
        onChangeValue={(next) => emitVolume(next, volumeUnit, density)}
        onIncrement={() => emitVolume(entered + step, volumeUnit, density)}
        onDecrement={() => emitVolume(Math.max(0, entered - step), volumeUnit, density)}
        onFocus={onFocus}
        unit={t(VOLUME_UNIT_LABEL_KEYS[volumeUnit])}
        variant={stepperVariant}
      />
    );
  } else if (isServing) {
    stepper = (
      <StepperInput
        label={resolvedLabel}
        value={value.amount}
        step={0.5}
        maxFractionDigits={2}
        onChangeValue={(next) => onChange({ amount: next })}
        onIncrement={() => onChange({ amount: value.amount + 0.5 })}
        onDecrement={() => onChange({ amount: Math.max(0.5, value.amount - 0.5) })}
        onFocus={onFocus}
        unit={unitLabel || t('food.foodDetails.serving')}
        variant={stepperVariant}
      />
    );
  } else if (servingMode === 'portions' && defaultPortionForMode) {
    stepper = (
      <StepperInput
        label={t('food.foodDetails.servings')}
        value={servingCount}
        step={0.5}
        maxFractionDigits={2}
        onIncrement={() => emitMass(defaultPortionForMode.gramWeight * (servingCount + 0.5))}
        onDecrement={() =>
          emitMass(defaultPortionForMode.gramWeight * Math.max(0.5, servingCount - 0.5))
        }
        onChangeValue={(count) =>
          count === servingCount
            ? emitMass(value.amount)
            : emitMass(defaultPortionForMode.gramWeight * Math.max(0.5, count))
        }
        onFocus={onFocus}
        unit={
          /^\d/.test(defaultPortionForMode.name)
            ? `× ${defaultPortionForMode.name}`
            : defaultPortionForMode.name
        }
        variant={stepperVariant}
      />
    );
  } else {
    stepper = (
      <StepperInput
        label={resolvedLabel}
        value={mass.toDisplay(value.amount)}
        step={stepDisplay}
        maxFractionDigits={massFractionDigits}
        onChangeValue={(next) =>
          emitMass(mass.gramsAfterEdit(value.amount, next, massFractionDigits))
        }
        onIncrement={() => emitMass(value.amount + stepAmount)}
        onDecrement={() => emitMass(Math.max(0, value.amount - stepAmount))}
        onFocus={onFocus}
        unit={mass.unitLabel}
        variant={stepperVariant}
      />
    );
  }

  const textStyle = {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  };
  const boxTextStyle = { ...textStyle, color: infoInk ?? textStyle.color };
  const showRow = volumeUnit !== undefined && (!densityKnown || showDensityRow);
  const showQuickSizes =
    !volumeUnit && !isServing && servingMode !== 'portions' && quickSizeTabs.length > 0;

  const content = (
    <View
      testID={testID}
      style={{
        gap: theme.spacing.gap.md,
        ...(framed ? { padding: theme.spacing.padding.lg } : {}),
        ...(framed && showQuickSizes ? { paddingBottom: theme.spacing.padding.md } : {}),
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
            ...(defaultPortionForMode
              ? [{ label: t('food.foodDetails.servings'), value: 'portions' }]
              : []),
          ]}
          value={volumeUnit ? '' : servingMode}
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
          selected={selected}
          label={t('food.volume.unitPicker')}
          massUnitLabel={mass.unitLabel}
          gap={theme.spacing.gap.sm}
          verticalPadding={theme.spacing.padding.xs}
          onChoice={handleChoice}
        />
      ) : null}

      {stepper}

      {showQuickSizes ? (
        <FilterTabs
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
                  food: effectiveFoodName,
                })}
              </Text>
              <View className="flex-row flex-wrap items-center gap-3">
                <View className="grow basis-[96px]">
                  <NumericTextField
                    value={densityText}
                    onChangeText={handleDensityText}
                    accessibilityLabel={t('food.density.inputLabel', {
                      unit: t(VOLUME_UNIT_LABEL_KEYS[volumeUnit]),
                      food: effectiveFoodName,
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

  return framed ? <GenericCard variant="flat">{content}</GenericCard> : content;
}
