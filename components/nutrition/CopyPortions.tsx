import { Info } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { type FoodAmountValue, VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { parseVolumeUnit } from '@/utils/foodVolume';

import { type CopyPortionRow, copyRatio } from './copyPortions';
import { FoodAmountInput } from './FoodAmountInput';
import { IngredientReviewCard } from './IngredientReviewCard';
import { IngredientReviewList } from './IngredientReviewList';

type CopyPortionsProps = {
  rows: readonly CopyPortionRow[];
  edits: ReadonlyMap<string, FoodAmountValue>;
  onChange: (key: string, value: FoodAmountValue) => void;
  disabled: boolean;
};

type PortionInputProps = {
  row: CopyPortionRow;
  value: FoodAmountValue;
  onChange: (value: FoodAmountValue) => void;
  energy: string | null;
};

function PortionInput({ row, value, onChange, energy }: PortionInputProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [showMealHint, setShowMealHint] = useState(false);
  const isFood = row.kind === 'food';
  const food = isFood ? (row.entries[0].food ?? undefined) : undefined;

  return (
    <View className="gap-2">
      <FoodAmountInput
        key={row.key}
        foodName={row.name}
        basis={row.basis}
        food={food}
        value={value}
        onChange={onChange}
        showUnitSelector={isFood}
        allowVolume={Boolean(row.base?.enteredUnit)}
        framed
      />
      <View className="min-h-9 flex-row items-center gap-2">
        {row.kind === 'savedMeal' ? (
          <IconButton
            icon={Info}
            size="sm"
            variant="ghost"
            color={theme.colors.text.secondary}
            accessibilityLabel={t('common.a11y.moreInfo')}
            accessibilityState={{ expanded: showMealHint }}
            onPress={() => setShowMealHint((shown) => !shown)}
            testID="copy-saved-meal-info"
          />
        ) : null}
        <View className="min-w-0 flex-1" />
        {energy ? (
          <Text className="shrink-0 text-xs tabular-nums text-text-secondary">{energy}</Text>
        ) : null}
      </View>
      {showMealHint ? (
        <Text className="text-xs text-text-secondary">{t('food.copyPortions.savedMealInfo')}</Text>
      ) : null}
    </View>
  );
}

export function CopyPortions({ rows, edits, onChange, disabled }: CopyPortionsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const intake = useIntakeMask();
  const { formatMass } = useFoodMass();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const [editingKey, setEditingKey] = useSubModalState<string | null>(true, null);
  const editing = rows.find((row) => row.key === editingKey);
  const only = rows.length === 1 ? rows[0] : undefined;

  const valueOf = (row: CopyPortionRow) => edits.get(row.key) ?? row.base;

  const amountLabel = (row: CopyPortionRow) => {
    const value = valueOf(row);
    if (!value) {
      return '';
    }

    const unit = parseVolumeUnit(value.enteredUnit);
    if (unit && value.enteredAmount !== undefined) {
      return `${formatRoundedDecimal(value.enteredAmount, 2)} ${t(VOLUME_UNIT_LABEL_KEYS[unit])}`;
    }

    return row.basis === 'per_serving'
      ? `${formatRoundedDecimal(value.amount, 2)} ${t('food.foodDetails.serving')}`
      : formatMass(value.amount);
  };

  const energyLabel = (row: CopyPortionRow) => {
    if (intake.isHidden) {
      return null;
    }

    const calories = row.entries.reduce((sum, entry) => sum + entry.nutrients.calories, 0);
    return formatEnergyWithUnit(calories * copyRatio(row, edits.get(row.key)));
  };

  const onlyValue = only ? valueOf(only) : null;
  if (only && onlyValue) {
    return (
      <View pointerEvents={disabled ? 'none' : 'auto'}>
        <PortionInput
          row={only}
          value={onlyValue}
          energy={energyLabel(only)}
          onChange={(value) => onChange(only.key, value)}
        />
      </View>
    );
  }

  if (only) {
    return null;
  }

  const editingValue = editing ? valueOf(editing) : null;

  return (
    <>
      <IngredientReviewCard title={t('food.copyPortions.title')}>
        <IngredientReviewList
          disabled={disabled}
          items={rows.map((row, index) => {
            const energy = energyLabel(row);

            return {
              key: row.key,
              name: row.name,
              amount: amountLabel(row),
              details: energy ? (
                <Text className="text-xs tabular-nums text-text-secondary">{energy}</Text>
              ) : undefined,
              changeTestID: `copy-portion-edit-${index}`,
              onChange: row.base ? () => setEditingKey(row.key) : undefined,
            };
          })}
        />
      </IngredientReviewCard>

      {editing && editingValue ? (
        <BottomPopUp
          visible
          onClose={() => setEditingKey(null)}
          title={editing.name}
          footer={
            <Button
              label={t('food.dayReview.done')}
              variant="gradientCta"
              size="sm"
              width="full"
              onPress={() => setEditingKey(null)}
              disabled={!(editingValue.amount > 0)}
            />
          }
        >
          <PortionInput
            row={editing}
            value={editingValue}
            energy={energyLabel(editing)}
            onChange={(value) => onChange(editing.key, value)}
          />
          <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
        </BottomPopUp>
      ) : null}
    </>
  );
}
