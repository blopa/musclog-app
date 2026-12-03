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
import { useKeyedState } from '@/hooks/useKeyedState';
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

  const [thinkingLevel, setThinkingLevel] = useKeyedState<ThinkingLevel>(
    (previous) => (previous === undefined || visible ? settings.thinkingLevel : previous.value),
    [visible]
  );
  const [useOcrBeforeAi, setUseOcrBeforeAi] = useKeyedState<boolean>(
    (previous) => (previous === undefined || visible ? settings.useOcrBeforeAi : previous.value),
    [visible]
  );
  const [sendFoundationFoodsToLlm, setSendFoundationFoodsToLlm] = useKeyedState<boolean>(
    (previous) =>
      previous === undefined || visible ? settings.sendFoundationFoodsToLlm : previous.value,
    [visible]
  );
  const [nutritionLogHistoryDays, setNutritionLogHistoryDays] =
    useKeyedState<NutritionLogHistoryDays>(
      (previous) =>
        previous === undefined || visible ? settings.nutritionLogHistoryDays : previous.value,
      [visible]
    );
  const [workoutHistoryDays, setWorkoutHistoryDays] = useKeyedState<WorkoutHistoryDays>(
    (previous) =>
      previous === undefined || visible ? settings.workoutHistoryDays : previous.value,
    [visible]
  );

  const [isSaving, setIsSaving] = useState(false);

  const isOnDeviceActive = settings.aiProvider === 'on-device';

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
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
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
