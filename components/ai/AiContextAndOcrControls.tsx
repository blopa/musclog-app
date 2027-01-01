import { Apple, ScanText } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useTranslation } from 'react-i18next';

import { HistoryPickerField } from '@/components/modals/aiHistorySettings';
import type { NutritionLogHistoryDays, WorkoutHistoryDays } from '@/constants/settings';
import { useTextReader } from '@/hooks/useTextReader';
import { useTheme } from '@/hooks/useTheme';

type AiHistoryPickersProps = {
  nutritionLogHistoryDays: NutritionLogHistoryDays;
  onNutritionLogHistoryDaysChange: (value: NutritionLogHistoryDays) => void;
  workoutHistoryDays: WorkoutHistoryDays;
  onWorkoutHistoryDaysChange: (value: WorkoutHistoryDays) => void;
};

export function AiHistoryPickers({
  nutritionLogHistoryDays,
  onNutritionLogHistoryDaysChange,
  workoutHistoryDays,
  onWorkoutHistoryDaysChange,
}: AiHistoryPickersProps) {
  return (
    <>
      <HistoryPickerField
        kind="nutrition"
        value={nutritionLogHistoryDays}
        onChange={(value) => onNutritionLogHistoryDaysChange(value as NutritionLogHistoryDays)}
      />
      <HistoryPickerField
        kind="workout"
        value={workoutHistoryDays}
        onChange={(value) => onWorkoutHistoryDaysChange(value as WorkoutHistoryDays)}
      />
    </>
  );
}

type AiOcrAndFoundationTogglesProps = {
  isOnDevice: boolean;
  useOcrBeforeAi: boolean;
  onUseOcrBeforeAiChange: (value: boolean) => void;
  sendFoundationFoodsToLlm: boolean;
  onSendFoundationFoodsToLlmChange: (value: boolean) => void;
  hideOcrWhenOnDevice?: boolean;
};

export function AiOcrAndFoundationToggles({
  isOnDevice,
  useOcrBeforeAi,
  onUseOcrBeforeAiChange,
  sendFoundationFoodsToLlm,
  onSendFoundationFoodsToLlmChange,
  hideOcrWhenOnDevice = false,
}: AiOcrAndFoundationTogglesProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { canReadText } = useTextReader();

  const items = [
    ...(!canReadText || (hideOcrWhenOnDevice && isOnDevice)
      ? []
      : [
          {
            key: 'use-ocr-before-ai',
            label: t('settings.aiSettings.useOcrBeforeAi'),
            subtitle: isOnDevice
              ? t('settings.aiSettings.useOcrBeforeAiOnDeviceSubtitle')
              : t('settings.aiSettings.useOcrBeforeAiSubtitle'),
            value: useOcrBeforeAi,
            onValueChange: onUseOcrBeforeAiChange,
            disabled: isOnDevice,
            icon: (
              <IconBadge
                icon={ScanText}
                color={theme.colors.status.success}
                backgroundColor={theme.colors.tint.success20}
              />
            ),
          },
        ]),
    {
      key: 'send-foundation-foods',
      label: t('settings.aiSettings.sendFoundationFoodsToLlm'),
      subtitle: isOnDevice
        ? t('settings.aiSettings.onDeviceAi.foundationFoodsDisabled')
        : t('settings.aiSettings.sendFoundationFoodsToLlmSubtitle'),
      value: isOnDevice ? false : sendFoundationFoodsToLlm,
      onValueChange: onSendFoundationFoodsToLlmChange,
      disabled: isOnDevice,
      icon: (
        <IconBadge
          icon={Apple}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
    },
  ];

  return <ToggleInput items={items} />;
}
