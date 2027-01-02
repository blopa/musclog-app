import { Button } from 'platework/src/components/Button';
import { Slider } from 'platework/src/components/Slider';
import { TextInput } from 'platework/src/components/TextInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { type MealType } from '@/database/models/NutritionLog';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { mealLabelKey } from '@/utils/mealTypes';

const SAVE_PRESETS = [25, 50, 75, 100];

type Props = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (percentage: number, note?: string) => Promise<void>;
  isLoading?: boolean;
  mealType?: MealType;
};

export function SaveForLaterPortionModal({
  visible,
  onClose,
  onConfirm,
  isLoading = false,
  mealType,
}: Props) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();
  const [percentage, setPercentage] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? 100 : previous.value),
    [visible]
  );
  const [note, setNote] = useKeyedState<string>(
    (previous) => (previous === undefined || visible ? '' : previous.value),
    [visible]
  );
  const [isSubmitting, setIsSubmitting] = useSubModalVisibility(visible);

  const isBusy = isLoading || isSubmitting;

  const handleConfirm = async () => {
    if (isBusy) {
      return;
    }

    setIsSubmitting(true);
    await flushLoadingPaint();
    try {
      await onConfirm(percentage, note.trim() || undefined);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const remaining = 100 - percentage;

  return (
    <BottomPopUp
      visible={visible}
      onClose={isBusy ? undefined : onClose}
      title={t('food.mealGroup.saveForLater')}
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
            label={t('food.mealGroup.saveForLaterPortionSave')}
            variant="gradientCta"
            size="sm"
            width="flex-1"
            onPress={handleConfirm}
            disabled={isBusy}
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
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
            {t('food.mealGroup.saveForLaterPercentageLabel')}
          </Text>
          <Text
            className="font-bold"
            style={{
              color: theme.colors.accent.primary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            {percentage}%
          </Text>
        </View>

        <View className="flex-row gap-2">
          {SAVE_PRESETS.map((preset) => (
            <SkinPressable
              tone={percentage === preset ? 'primary' : 'neutral'}
              key={preset}
              className="flex-1 items-center justify-center rounded-control border py-2"
              style={{
                borderColor:
                  percentage === preset
                    ? theme.colors.accent.primary
                    : theme.colors.background.ink10,
                backgroundColor:
                  percentage === preset
                    ? theme.colors.tint.primary10
                    : theme.colors.background.tint,
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: percentage === preset }}
              onPress={() => setPercentage(preset)}
            >
              <Text
                className="font-semibold"
                style={{
                  color:
                    percentage === preset
                      ? (primaryInk ?? theme.colors.accent.primary)
                      : theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {preset}%
              </Text>
            </SkinPressable>
          ))}
        </View>

        <Slider
          accessibilityLabel={t('food.mealGroup.saveForLaterPercentageLabel')}
          value={percentage}
          min={1}
          max={100}
          step={1}
          onChange={setPercentage}
        />

        <TextInput
          label={t('food.mealGroup.saveForLaterNoteLabel')}
          value={note}
          onChangeText={setNote}
          placeholder={t('food.mealGroup.saveForLaterNotePlaceholder')}
          multiline
          numberOfLines={4}
          editable={!isBusy}
        />

        {remaining > 0 ? (
          <Text className="text-center text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('food.mealGroup.saveForLaterPortionHint', {
              remaining,
              mealType: mealType ? t(mealLabelKey(mealType)) : t('food.mealGroup.badge'),
            })}
          </Text>
        ) : (
          <Text className="text-center text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('food.mealGroup.saveForLaterPortionHintAll')}
          </Text>
        )}
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
    </BottomPopUp>
  );
}
