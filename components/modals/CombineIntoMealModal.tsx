import { Button } from 'platework/src/components/Button';
import { TextInput } from 'platework/src/components/TextInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { MealTypeChipRow } from '@/components/nutrition/MealTypeChipRow';
import type { MealType } from '@/database/models/NutritionLog';
import { useTheme } from '@/hooks/useTheme';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';

type CombineIntoMealModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (mealName: string, mealType: MealType) => Promise<void>;
  initialMealType: MealType;
  itemCount: number;
};

export function CombineIntoMealModal({
  visible,
  onClose,
  onConfirm,
  initialMealType,
  itemCount,
}: CombineIntoMealModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [mealName, setMealName] = useState('');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmedName = mealName.trim();

  const handleConfirm = async () => {
    if (isSubmitting || !trimmedName) {
      return;
    }

    setIsSubmitting(true);
    await flushLoadingPaint();
    try {
      await onConfirm(trimmedName, mealType);
      onClose();
    } catch {
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={isSubmitting ? undefined : onClose}
      title={t('food.selection.combineTitle')}
      subtitle={t('food.selection.combineSubtitle', { count: itemCount })}
      footer={
        <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
          <Button
            label={t('common.cancel')}
            variant="outline"
            size="sm"
            width="flex-1"
            onPress={onClose}
            disabled={isSubmitting}
          />
          <Button
            label={t('food.selection.combineConfirm')}
            variant="accent"
            size="sm"
            width="flex-1"
            onPress={handleConfirm}
            disabled={isSubmitting || !trimmedName}
            loading={isSubmitting}
          />
        </View>
      }
    >
      <View className="gap-5" pointerEvents={isSubmitting ? 'none' : 'auto'}>
        <TextInput
          label={t('food.selection.combineNameLabel')}
          value={mealName}
          onChangeText={setMealName}
          placeholder={t('food.selection.combineNamePlaceholder')}
          autoCapitalize="sentences"
          maxLength={80}
          required
        />
        <View className="gap-2">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
            {t('food.actions.targetMealType')}
          </Text>
          <MealTypeChipRow value={mealType} onChange={setMealType} />
        </View>
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
    </BottomPopUp>
  );
}
