import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { Button } from '@/components/theme/Button';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';

export type ScaleMealPortionMealNutrients = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

type ScaleMealPortionModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (totalGrams: number) => Promise<void>;
  initialTotalGrams: number;
  mealNutrients: ScaleMealPortionMealNutrients;
  isLoading?: boolean;
};

export function ScaleMealPortionModal({
  visible,
  onClose,
  onConfirm,
  initialTotalGrams,
  mealNutrients,
  isLoading = false,
}: ScaleMealPortionModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { intuitiveEatingMode } = useSettings();
  const [targetGrams, setTargetGrams] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialTotalGrams : previous.value),
    [visible ? initialTotalGrams : null]
  );
  const [isSubmitting, setIsSubmitting] = useSubModalVisibility(visible);

  const isBusy = isLoading || isSubmitting;

  const previewNutrients = useMemo(() => {
    if (initialTotalGrams <= 0) {
      return null;
    }

    const ratio = targetGrams / initialTotalGrams;
    return {
      calories: mealNutrients.calories * ratio,
      protein: mealNutrients.protein * ratio,
      carbs: mealNutrients.carbs * ratio,
      fat: mealNutrients.fat * ratio,
      fiber: mealNutrients.fiber * ratio,
    };
  }, [initialTotalGrams, targetGrams, mealNutrients]);

  const handleConfirm = async () => {
    if (isBusy || targetGrams < 1) {
      return;
    }

    setIsSubmitting(true);
    await flushLoadingPaint();
    try {
      await onConfirm(targetGrams);
    } catch {
    } finally {
      setIsSubmitting(false);
    }
  };

  const isUnchanged = Math.abs(targetGrams - initialTotalGrams) < 0.5;

  return (
    <BottomPopUp
      visible={visible}
      onClose={isBusy ? undefined : onClose}
      title={t('food.actions.scaleMealPortionModalTitle')}
      subtitle={t('food.actions.scaleMealPortionModalSubtitle')}
      footer={
        <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
          <Button
            label={t('common.cancel')}
            variant="outline"
            size="sm"
            width="flex-1"
            onPress={onClose}
            disabled={isBusy}
          />
          <Button
            label={t('common.confirm')}
            variant="gradientCta"
            size="sm"
            width="flex-1"
            onPress={handleConfirm}
            disabled={isBusy || targetGrams < 1 || isUnchanged}
            loading={isBusy}
          />
        </View>
      }
    >
      <View
        className="gap-4"
        pointerEvents={isBusy ? 'none' : 'auto'}
        style={{ opacity: isBusy ? 0.65 : 1 }}
      >
        {previewNutrients ? (
          <FoodInfoCard
            food={{
              name: '',
              category: t('food.actions.scaleMealPortionPreview'),
              calories: previewNutrients.calories,
              protein: previewNutrients.protein,
              carbs: previewNutrients.carbs,
              fat: previewNutrients.fat,
              fiber: previewNutrients.fiber,
            }}
            intuitiveMode={intuitiveEatingMode}
            showName={false}
            showChart={false}
          />
        ) : null}
        <FoodAmountInput
          basis="per_100g"
          value={{ amount: targetGrams }}
          onChange={(next) => setTargetGrams(next.amount)}
          allowVolume={false}
          framed
        />
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
    </BottomPopUp>
  );
}
