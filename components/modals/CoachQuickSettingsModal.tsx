import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AiHistoryPickers,
  AiOcrAndFoundationToggles,
} from '@/components/ai/AiContextAndOcrControls';
import { ThinkingLevelPicker } from '@/components/ai/ThinkingLevelPicker';
import { Button } from '@/components/theme/Button';
import { type NutritionLogHistoryDays, type WorkoutHistoryDays } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useOnChange } from '@/hooks/useOnChange';
import { useSettings } from '@/hooks/useSettings';
import type { ThinkingLevel } from '@/utils/aiThinkingLevel';
import { handleError } from '@/utils/handleError';

import { FullScreenModal } from './FullScreenModal';

type CoachQuickSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function CoachQuickSettingsModal({ visible, onClose }: CoachQuickSettingsModalProps) {
  const { t } = useTranslation();
  const settings = useSettings();

  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>(settings.thinkingLevel);
  const [useOcrBeforeAi, setUseOcrBeforeAi] = useState(settings.useOcrBeforeAi);
  const [sendFoundationFoodsToLlm, setSendFoundationFoodsToLlm] = useState(
    settings.sendFoundationFoodsToLlm
  );
  const [nutritionLogHistoryDays, setNutritionLogHistoryDays] = useState<NutritionLogHistoryDays>(
    settings.nutritionLogHistoryDays
  );
  const [workoutHistoryDays, setWorkoutHistoryDays] = useState<WorkoutHistoryDays>(
    settings.workoutHistoryDays
  );

  const [isSaving, setIsSaving] = useState(false);

  const isOnDeviceActive = settings.aiProvider === 'on-device';

  useOnChange(visible, (_previous, next) => {
    if (next) {
      setThinkingLevel(settings.thinkingLevel);
      setUseOcrBeforeAi(settings.useOcrBeforeAi);
      setSendFoundationFoodsToLlm(settings.sendFoundationFoodsToLlm);
      setNutritionLogHistoryDays(settings.nutritionLogHistoryDays);
      setWorkoutHistoryDays(settings.workoutHistoryDays);
    }
  });

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await SettingsService.setCoachQuickSettings({
        thinkingLevel,
        sendFoundationFoodsToLlm,
        nutritionLogHistoryDays,
        workoutHistoryDays,
        ...(isOnDeviceActive ? {} : { useOcrBeforeAi }),
      });
      onClose();
    } catch (err) {
      handleError(err, 'CoachQuickSettingsModal.handleSave', {
        snackbarMessage: t('coach.errors.generalError'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('coach.quickSettings.title')}
      subtitle={t('coach.quickSettings.subtitle')}
      footer={
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label={t('common.cancel')}
              onPress={onClose}
              variant="outline"
              width="full"
              disabled={isSaving}
            />
          </View>
          <View className="flex-1">
            <Button
              label={t('common.save')}
              onPress={handleSave}
              variant="accent"
              width="full"
              loading={isSaving}
            />
          </View>
        </View>
      }
    >
      <View className="gap-6 px-4 py-6">
        <View className="gap-3">
          <ThinkingLevelPicker
            value={thinkingLevel}
            onChange={setThinkingLevel}
            provider={settings.aiProvider}
            parentVisible={visible}
          />
          <AiOcrAndFoundationToggles
            isOnDevice={isOnDeviceActive}
            useOcrBeforeAi={useOcrBeforeAi}
            onUseOcrBeforeAiChange={setUseOcrBeforeAi}
            sendFoundationFoodsToLlm={sendFoundationFoodsToLlm}
            onSendFoundationFoodsToLlmChange={setSendFoundationFoodsToLlm}
            hideOcrWhenOnDevice
          />
        </View>

        <View className="gap-3">
          <AiHistoryPickers
            nutritionLogHistoryDays={nutritionLogHistoryDays}
            onNutritionLogHistoryDaysChange={setNutritionLogHistoryDays}
            workoutHistoryDays={workoutHistoryDays}
            onWorkoutHistoryDaysChange={setWorkoutHistoryDays}
          />
        </View>
      </View>
    </FullScreenModal>
  );
}
