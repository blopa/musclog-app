import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { GenericCard } from '@/components/cards/GenericCard';
import { MealNutritionHighlightCard } from '@/components/cards/MealNutritionHighlightCard';
import type { MacroTotals, ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { StepperInput } from '@/components/theme/StepperInput';
import type FoodPortion from '@/database/models/FoodPortion';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { FoodPortionUtils } from '@/hooks/useFoodPortions';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import {
  isValidAddition,
  portionIncreaseRatio,
  portionIncreaseSubject,
  portionQuantity,
  quickAdditions,
  scaleTotals,
  VOLUME_ADD_STEP,
} from '@/utils/portionIncrease';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

export type IncreasePortionSheetProps = {
  visible: boolean;
  entry: ResolvedLogEntry | null;
  onClose: () => void;
  onConfirm: (added: number) => Promise<void>;
};

const SERVING_STEP = 0.5;
const MAX_PORTION_CHIPS = 3;
const AMOUNT_EPSILON = 1e-6;

type EntryExtras = { servingUnit: string | null; portions: FoodPortion[] };

const NO_EXTRAS: EntryExtras = { servingUnit: null, portions: [] };

export function IncreasePortionSheet({
  visible,
  entry,
  onClose,
  onConfirm,
}: IncreasePortionSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { intuitiveEatingMode } = useSettings();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const {
    toDisplay: toEnergyDisplay,
    fromDisplay: fromEnergyDisplay,
    unitLabel: energyUnitLabel,
  } = useEnergyUnit();
  const mass = useFoodMass();
  const entryKey = visible ? (entry?.log.id ?? null) : null;
  const subject = entry ? portionIncreaseSubject(entry.log, entry.gramWeight) : null;
  const kind = subject?.kind ?? null;

  const [added, setAdded] = useKeyedState<number>(() => 0, [entryKey]);
  const [stepperVersion, setStepperVersion] = useKeyedState<number>(() => 0, [entryKey]);
  const [isSubmitting, setIsSubmitting] = useSubModalVisibility(visible);
  const [extras, setExtras] = useKeyedState<EntryExtras>(() => NO_EXTRAS, [entryKey, kind]);

  useEffect(() => {
    if (!entry || entryKey === null || kind === null) {
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        if (kind === 'servings') {
          const display = await entry.log.getDisplayAmount();
          if (!cancelled) {
            setExtras({ servingUnit: display.unit, portions: [] });
          }
        } else if (kind === 'mass' && entry.food) {
          const portions = await entry.food.getPortionsAsync();
          if (!cancelled) {
            setExtras({ servingUnit: null, portions });
          }
        }
      } catch (error) {
        handleError(error, 'food.increasePortion.extras', { showSnackbar: false });
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload per opened entry, not per entry object
  }, [entryKey, kind]);

  if (!entry || !subject) {
    return null;
  }

  const servingLabel = extras.servingUnit || t('food.foodDetails.serving');
  const volumeLabel = subject.kind === 'volume' ? t(VOLUME_UNIT_LABEL_KEYS[subject.unit]) : '';
  const unitLabels = { mass: mass.unitLabel, volume: volumeLabel, servings: servingLabel };
  const unitLabel = unitLabels[subject.kind];

  const formatQuantity = (native: number) =>
    subject.kind === 'mass'
      ? mass.formatMass(native)
      : `${formatRoundedDecimal(native, 2)} ${unitLabel}`;

  const steps = {
    mass: mass.stepGrams(5),
    volume: subject.kind === 'volume' ? VOLUME_ADD_STEP[subject.unit] : 0,
    servings: SERVING_STEP,
  };
  const step = steps[subject.kind];
  const stepperValue = subject.kind === 'mass' ? mass.toDisplay(added) : added;
  const fractionDigits = subject.kind === 'mass' ? mass.fractionDigits : 2;

  const isBusy = isSubmitting;
  const canConfirm = isValidAddition(added) && !isBusy;

  const setAmount = (native: number) => {
    setAdded(Math.max(0, native));
    setStepperVersion((version) => version + 1);
  };

  const quick = quickAdditions(subject);
  const quickChips = quick.map((item) => ({
    key: item.id,
    amount: item.amount,
    label: t(
      item.id === 'half' ? 'food.increasePortion.halfAgain' : 'food.increasePortion.sameAgain',
      {
        amount: formatQuantity(item.amount),
      }
    ),
  }));
  const portionChips =
    subject.kind === 'mass'
      ? FoodPortionUtils.sortPortions(extras.portions)
          .flatMap((portion) => {
            const grams = portion.gramWeight ?? 0;
            const repeatsQuickChip = quick.some((item) => Math.abs(item.amount - grams) <= 0.5);

            return grams > 0 && !repeatsQuickChip
              ? [
                  {
                    key: portion.id,
                    amount: grams,
                    label: t('food.increasePortion.portionChip', {
                      portion: t('portionSizes.portionWithValueUnit', {
                        name: portion.name,
                        value: formatRoundedDecimal(mass.toDisplay(grams), 1),
                        unit: mass.unitLabel,
                      }),
                    }),
                  },
                ]
              : [];
          })
          .slice(0, MAX_PORTION_CHIPS)
      : [];

  const current = portionQuantity(subject);
  const hasAddition = isValidAddition(added);
  const ratio = portionIncreaseRatio(subject, added);
  const totals = scaleTotals(entry.nutrients, ratio);
  const shownGain = (now: number, after: number, fractionDigits: number) =>
    roundToDecimalPlaces(after, fractionDigits) - roundToDecimalPlaces(now, fractionDigits);
  const gain = {
    energy: shownGain(
      toEnergyDisplay(entry.nutrients.calories),
      toEnergyDisplay(totals.calories),
      0
    ),
    protein: shownGain(entry.nutrients.protein, totals.protein, 1),
    carbs: shownGain(entry.nutrients.carbs, totals.carbs, 1),
    fat: shownGain(entry.nutrients.fat, totals.fat, 1),
  };

  const figuresOf = (nutrients: MacroTotals) =>
    intuitiveEatingMode
      ? []
      : [
          formatRoundedDecimal(toEnergyDisplay(nutrients.calories), 0),
          formatRoundedDecimal(nutrients.protein, 1),
          formatRoundedDecimal(nutrients.carbs, 1),
          formatRoundedDecimal(nutrients.fat, 1),
        ];
  const totalsColumns = intuitiveEatingMode
    ? []
    : [
        energyUnitLabel,
        t('food.macros.proteinShort'),
        t('food.macros.carbsShort'),
        t('food.macros.fatShort'),
      ];
  const totalsRows: TotalsRow[] = [
    {
      key: 'now',
      label: t('food.increasePortion.nowRow'),
      amount: formatQuantity(current),
      figures: figuresOf(entry.nutrients),
      emphasis: false,
    },
    {
      key: 'after',
      label: t('food.increasePortion.newTotalRow'),
      amount: formatQuantity(current + added),
      figures: figuresOf(totals),
      emphasis: true,
    },
  ];

  const handleConfirm = async () => {
    if (!canConfirm) {
      return;
    }

    setIsSubmitting(true);
    await flushLoadingPaint();
    try {
      await onConfirm(added);
    } catch {
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={isBusy ? undefined : onClose}
      title={t('food.increasePortion.title')}
      subtitle={t('food.increasePortion.subtitle', {
        name: entry.displayName,
        amount: formatQuantity(current),
      })}
      footer={
        <View className="flex-row flex-wrap" style={{ gap: theme.spacing.gap.md }}>
          <View className="grow basis-[140px]">
            <Button
              label={t('common.cancel')}
              variant="outline"
              size="sm"
              width="full"
              onPress={onClose}
              disabled={isBusy}
            />
          </View>
          <View className="grow basis-[140px]">
            <Button
              label={
                hasAddition
                  ? t('food.increasePortion.confirm', { amount: formatQuantity(added) })
                  : t('food.increasePortion.confirmEmpty')
              }
              variant="gradientCta"
              size="sm"
              width="full"
              onPress={handleConfirm}
              disabled={!canConfirm}
              loading={isBusy}
            />
          </View>
        </View>
      }
    >
      <View
        className="gap-4"
        pointerEvents={isBusy ? 'none' : 'auto'}
        style={{ opacity: isBusy ? 0.65 : 1 }}
      >
        <MealNutritionHighlightCard
          caption={t('food.increasePortion.addingCaption', { amount: formatQuantity(added) })}
          signed
          calories={fromEnergyDisplay(gain.energy)}
          protein={gain.protein}
          carbs={gain.carbs}
          fat={gain.fat}
          intuitiveMode={intuitiveEatingMode}
        />
        <StepperInput
          key={stepperVersion}
          label={t('food.increasePortion.amountLabel')}
          variant="portion"
          autoFocus={stepperVersion === 0}
          emptyValue={0}
          value={stepperValue}
          unit={unitLabel}
          step={subject.kind === 'mass' ? mass.toDisplay(step) : step}
          maxFractionDigits={fractionDigits}
          onIncrement={() => setAmount(added + step)}
          onDecrement={() => setAmount(added - step)}
          onChangeValue={(typed) =>
            setAdded(Math.max(0, subject.kind === 'mass' ? mass.fromDisplay(typed) : typed))
          }
        />
        <View className="flex-row flex-wrap" style={{ gap: theme.spacing.gap.sm }}>
          {[...quickChips, ...portionChips].map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              selected={Math.abs(added - chip.amount) < AMOUNT_EPSILON}
              onPress={() => setAmount(chip.amount)}
            />
          ))}
        </View>
        <PortionTotalsTable columns={totalsColumns} rows={totalsRows} />
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
    </BottomPopUp>
  );
}

type TotalsRow = {
  key: string;
  label: string;
  amount: string;
  figures: string[];
  emphasis: boolean;
};

function PortionTotalsTable({ columns, rows }: { columns: string[]; rows: TotalsRow[] }) {
  const theme = useTheme();

  return (
    <GenericCard variant="flat">
      <View className="px-4 py-3">
        {columns.length > 0 ? (
          <View className="flex-row pb-1">
            <View className="min-w-0 flex-[1.6]" />
            {columns.map((column, index) => (
              <Text
                key={`column-${index}`}
                className="flex-1 text-right text-xs"
                style={{ color: theme.colors.text.secondary }}
              >
                {column}
              </Text>
            ))}
          </View>
        ) : null}
        {rows.map((row, rowIndex) => {
          const color = row.emphasis ? theme.colors.text.primary : theme.colors.text.secondary;

          return (
            <View
              key={row.key}
              className="flex-row items-center py-2"
              style={
                rowIndex > 0
                  ? {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: theme.colors.border.light,
                    }
                  : undefined
              }
            >
              <View className="min-w-0 flex-[1.6] pr-2">
                <Text
                  className={`text-sm ${row.emphasis ? 'font-semibold' : ''}`}
                  style={{ color }}
                >
                  {row.label}
                </Text>
                <Text
                  className="text-xs tabular-nums"
                  style={{ color: theme.colors.text.secondary }}
                >
                  {row.amount}
                </Text>
              </View>
              {row.figures.map((figure, index) => (
                <Text
                  key={`${row.key}-${index}`}
                  className={`flex-1 text-right text-sm tabular-nums ${row.emphasis ? 'font-semibold' : ''}`}
                  style={{ color }}
                >
                  {figure}
                </Text>
              ))}
            </View>
          );
        })}
      </View>
    </GenericCard>
  );
}
