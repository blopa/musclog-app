import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { ChipScroller } from '@/components/ChipScroller';
import type { MacroTotals, ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { StepperInput } from '@/components/theme/StepperInput';
import type FoodPortion from '@/database/models/FoodPortion';
import { NutritionService } from '@/database/services/NutritionService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { FoodPortionUtils } from '@/hooks/useFoodPortions';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import {
  isValidAddition,
  portionIncreaseRatio,
  type PortionIncreaseSubject,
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
  onIncreased: () => void;
};

const SERVING_STEP = 0.5;
const MAX_PORTION_CHIPS = 3;
const AMOUNT_EPSILON = 1e-6;

type UnitAdapter = {
  label: string;
  step: number;
  toDisplay: (native: number) => number;
  fromDisplay: (shown: number) => number;
  fractionDigits: number;
  format: (native: number) => string;
};

function unitAdapterFor(
  subject: PortionIncreaseSubject,
  context: {
    mass: ReturnType<typeof useFoodMass>;
    servingLabel: string;
    volumeLabel: string;
    formatDecimal: (value: number) => string;
  }
): UnitAdapter {
  const { mass, servingLabel, volumeLabel, formatDecimal } = context;
  if (subject.kind === 'mass') {
    return {
      label: mass.unitLabel,
      step: mass.stepGrams(5),
      toDisplay: mass.toDisplay,
      fromDisplay: mass.fromDisplay,
      fractionDigits: mass.fractionDigits,
      format: mass.formatMass,
    };
  }

  const label = subject.kind === 'volume' ? volumeLabel : servingLabel;

  return {
    label,
    step: subject.kind === 'volume' ? VOLUME_ADD_STEP[subject.unit] : SERVING_STEP,
    toDisplay: (native) => native,
    fromDisplay: (shown) => shown,
    fractionDigits: 2,
    format: (native) => `${formatDecimal(native)} ${label}`,
  };
}

type EntryExtras = { servingUnit: string | null; portions: FoodPortion[] };

const NO_EXTRAS: EntryExtras = { servingUnit: null, portions: [] };

export function IncreasePortionSheet({
  visible,
  entry,
  onClose,
  onIncreased,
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
  const unit = unitAdapterFor(subject, {
    mass,
    servingLabel,
    volumeLabel,
    formatDecimal: (value) => formatRoundedDecimal(value, 2),
  });

  const canConfirm = isValidAddition(added) && !isSubmitting;

  const setAmount = (native: number) => setAdded(Math.max(0, native));

  const quick = quickAdditions(subject);
  const quickChips = quick.map((item) => ({
    key: item.id,
    amount: item.amount,
    label: t(
      item.id === 'half' ? 'food.increasePortion.halfAgain' : 'food.increasePortion.sameAgain',
      {
        amount: unit.format(item.amount),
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
      amount: unit.format(current),
      figures: figuresOf(entry.nutrients),
      emphasis: false,
    },
    {
      key: 'after',
      label: t('food.increasePortion.newTotalRow'),
      amount: unit.format(current + added),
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
      await NutritionService.increaseNutritionLogAmount(entry.log.id, added);
    } catch (error) {
      handleError(error, 'IncreasePortionSheet.increase', {
        snackbarMessage: t('food.increasePortion.error', { name: entry.displayName }),
      });
      setIsSubmitting(false);
      return;
    }

    confirmHaptic();
    setIsSubmitting(false);
    onIncreased();
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={isSubmitting ? undefined : onClose}
      title={t('food.increasePortion.title')}
      subtitle={t('food.increasePortion.subtitle', {
        name: entry.displayName,
        amount: unit.format(current),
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
              disabled={isSubmitting}
            />
          </View>
          <View className="grow basis-[140px]">
            <Button
              label={
                hasAddition
                  ? t('food.increasePortion.confirm', { amount: unit.format(added) })
                  : t('food.increasePortion.confirmEmpty')
              }
              variant="gradientCta"
              size="sm"
              width="full"
              onPress={handleConfirm}
              disabled={!canConfirm}
              loading={isSubmitting}
            />
          </View>
        </View>
      }
    >
      <View
        className="gap-4"
        pointerEvents={isSubmitting ? 'none' : 'auto'}
        style={{ opacity: isSubmitting ? 0.65 : 1 }}
      >
        <FoodInfoCard
          food={{
            name: '',
            category: t('food.increasePortion.addingCaption', { amount: unit.format(added) }),
            calories: fromEnergyDisplay(gain.energy),
            protein: gain.protein,
            carbs: gain.carbs,
            fat: gain.fat,
          }}
          signed
          intuitiveMode={intuitiveEatingMode}
          showName={false}
          showChart={false}
        />
        <StepperInput
          label={t('food.increasePortion.amountLabel')}
          variant="portion"
          autoFocus
          emptyValue={0}
          value={unit.toDisplay(added)}
          unit={unit.label}
          step={unit.toDisplay(unit.step)}
          maxFractionDigits={unit.fractionDigits}
          onIncrement={() => setAmount(added + unit.step)}
          onDecrement={() => setAmount(added - unit.step)}
          onChangeValue={(typed) => setAmount(unit.fromDisplay(typed))}
        />
        <ChipScroller>
          {[...quickChips, ...portionChips].map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              selected={Math.abs(added - chip.amount) < AMOUNT_EPSILON}
              onPress={() => setAmount(chip.amount)}
            />
          ))}
        </ChipScroller>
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
