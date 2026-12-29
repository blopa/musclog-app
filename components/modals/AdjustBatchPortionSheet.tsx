import { Button } from 'platework/src/components/Button';
import { StepperInput } from 'platework/src/components/StepperInput';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { handleError } from '@/utils/handleError';

type AdjustBatchPortionSheetProps = {
  initialServings: number;
  onClose: () => void;
  onSave: (servings: number) => Promise<void>;
};

export function AdjustBatchPortionSheet({
  initialServings,
  onClose,
  onSave,
}: AdjustBatchPortionSheetProps) {
  const { t } = useTranslation();
  const [servings, setServings] = useState(initialServings);
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);
  const valid = Number.isFinite(servings) && servings > 0 && servings !== initialServings;

  const save = async () => {
    if (!valid || submitLock.current) {
      return;
    }

    submitLock.current = true;
    setBusy(true);
    try {
      await onSave(servings);
    } catch (error) {
      handleError(error, 'MealPrep.adjustDiaryPortion', {
        snackbarMessage: t('food.mealGroup.batchAdjustError'),
      });
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  };

  return (
    <BottomPopUp
      visible
      title={t('food.mealGroup.batchAdjust')}
      subtitle={t('food.mealGroup.batchAdjustHelp')}
      onClose={busy ? undefined : onClose}
      footer={
        <View className="flex-row gap-3">
          <Button
            label={t('common.cancel')}
            variant="outline"
            width="flex-1"
            disabled={busy}
            onPress={onClose}
          />
          <Button
            label={t('common.confirm')}
            variant="accent"
            width="flex-1"
            disabled={busy || !valid}
            loading={busy}
            onPress={save}
          />
        </View>
      }
    >
      <StepperInput
        label={t('food.mealGroup.batchServings')}
        value={servings}
        step={0.25}
        maxFractionDigits={3}
        onChangeValue={setServings}
        onIncrement={() => setServings((value) => roundToDecimalPlaces(value + 0.25, 3))}
        onDecrement={() =>
          setServings((value) => Math.max(0, roundToDecimalPlaces(value - 0.25, 3)))
        }
      />
    </BottomPopUp>
  );
}
