import { handleError } from '@/utils/handleError';

import { Apple, ChevronRight, Dumbbell, Mic, Settings2 } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, View } from 'react-native';

import {
  AiHistoryPickers,
  AiOcrAndFoundationToggles,
} from '@/components/ai/AiContextAndOcrControls';
import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { ThinkingLevelPicker } from '@/components/ai/ThinkingLevelPicker';
import { CoachPersonaPicker } from '@/components/coach/CoachPersonaPicker';
import { VoiceAutoSendPicker } from '@/components/settings/VoiceAutoSendPicker';
import { VoiceToolsSheet } from '@/components/settings/VoiceToolsSheet';
import NewNumericalInput from '@/components/theme/NewNumericalInput';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { AI_MEAL_CAMERA_FLOWS, type AiMealCameraFlow } from '@/constants/settings';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSettings } from '@/hooks/useSettings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { AI_IMAGE_TIER_ORDER, type AiImageTier } from '@/utils/aiImagePlan';
import { isSpeechReady, speechCanBeSetUp } from '@/utils/speechAvailability';

import { AiCustomPromptsModal } from './AiCustomPromptsModal';
import { FullScreenModal } from './FullScreenModal';
import { SpeechRecognitionSettingsModal } from './SpeechRecognitionSettingsModal';

export const AI_MEAL_CAMERA_FLOW_KEYS: Record<AiMealCameraFlow, { label: string; hint: string }> = {
  detailed: {
    label: 'settings.aiSettings.mealCameraFlow.detailed',
    hint: 'settings.aiSettings.mealCameraFlow.detailedHint',
  },
  quick: {
    label: 'settings.aiSettings.mealCameraFlow.quick',
    hint: 'settings.aiSettings.mealCameraFlow.quickHint',
  },
};

export const AI_IMAGE_TIER_KEYS: Record<AiImageTier, { label: string; hint: string }> = {
  low: {
    label: 'settings.aiSettings.photoQuality.tier.low.label',
    hint: 'settings.aiSettings.photoQuality.tier.low.hint',
  },
  medium: {
    label: 'settings.aiSettings.photoQuality.tier.medium.label',
    hint: 'settings.aiSettings.photoQuality.tier.medium.hint',
  },
  high: {
    label: 'settings.aiSettings.photoQuality.tier.high.label',
    hint: 'settings.aiSettings.photoQuality.tier.high.hint',
  },
  max: {
    label: 'settings.aiSettings.photoQuality.tier.max.label',
    hint: 'settings.aiSettings.photoQuality.tier.max.hint',
  },
};

type AIBehaviorSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function AIBehaviorSettingsModal({ visible, onClose }: AIBehaviorSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [isCustomPromptsVisible, setIsCustomPromptsVisible] = useSubModalVisibility(visible);
  const [isVoiceToolsVisible, setIsVoiceToolsVisible] = useSubModalVisibility(visible);
  const { aiProvider, isAiConfigured } = useSettings();
  const speechAvailability = useSpeechAvailability();
  const [isSpeechSettingsVisible, setIsSpeechSettingsVisible] = useSubModalVisibility(visible);
  const showVoiceSection = isSpeechReady(speechAvailability);
  const showSpeechSetup =
    !showVoiceSection && speechCanBeSetUp(speechAvailability) && Platform.OS !== 'web';
  const isOnDeviceActive = aiProvider === 'on-device';

  const {
    dailyNutritionInsights: debouncedDailyNutritionInsights,
    workoutInsights: debouncedWorkoutInsights,
    useOcrBeforeAi: debouncedUseOcrBeforeAi,
    sendFoundationFoodsToLlm: debouncedSendFoundationFoodsToLlm,
    thinkingLevel: debouncedThinkingLevel,
    aiImageQuality: debouncedAiImageQuality,
    aiMealCameraFlow: debouncedAiMealCameraFlow,
    maxAiMemories: debouncedMaxAiMemories,
    nutritionLogHistoryDays: debouncedNutritionLogHistoryDays,
    workoutHistoryDays: debouncedWorkoutHistoryDays,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  useEffect(() => {
    if (!visible) {
      void Promise.resolve(flushAllPendingChanges()).catch((error: unknown) => {
        void handleError(error, 'AIBehaviorSettingsModal.flushAllPendingChanges', {
          showSnackbar: false,
        });
      });
    }
  }, [visible, flushAllPendingChanges]);

  const insightsItems = [
    {
      key: 'nutrition-insights',
      label: t('settings.aiSettings.dailyNutritionInsights'),
      subtitle: t('settings.aiSettings.dailyNutritionInsightsSubtitle'),
      value: debouncedDailyNutritionInsights,
      onValueChange: handleChange.bind(null, 'dailyNutritionInsights'),
      icon: (
        <View
          style={{
            width: theme.size['8'],
            height: theme.size['8'],
            borderRadius: theme.borderRadius.full / 2,
            backgroundColor: theme.colors.accent.primary20,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Apple size={theme.iconSize.md} color={theme.colors.accent.primary} />
        </View>
      ),
    },
    {
      key: 'workout-insights',
      label: t('settings.aiSettings.workoutInsights'),
      subtitle: t('settings.aiSettings.workoutInsightsSubtitle'),
      value: debouncedWorkoutInsights,
      onValueChange: handleChange.bind(null, 'workoutInsights'),
      icon: (
        <View
          style={{
            width: theme.size['8'],
            height: theme.size['8'],
            borderRadius: theme.borderRadius.full / 2,
            backgroundColor: theme.colors.status.warning10,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Dumbbell size={theme.iconSize.md} color={theme.colors.status.warning} />
        </View>
      ),
    },
  ];

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('settings.aiBehavior.title')}>
      <View className="gap-6 px-4 py-6" style={{ minHeight: '100%' }}>
        <ThinkingLevelPicker
          value={debouncedThinkingLevel}
          onChange={handleChange.bind(null, 'thinkingLevel')}
          provider={aiProvider}
          parentVisible={visible}
        />

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.aiSettings.insightsAlerts')}
          </SectionLabel>
          <ToggleInput items={insightsItems} />
          <View className="mt-2">
            <AiOutputNotice kind="insight" />
          </View>
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.aiSettings.memorySettings')}
          </SectionLabel>
          <View className="gap-3">
            <View
              className="rounded-card border bg-bg-card p-4"
              style={{
                borderColor: theme.colors.border.light,
                borderWidth: theme.borderWidth.thin,
              }}
            >
              <NewNumericalInput
                label={t('settings.aiSettings.maxAiMemories')}
                value={debouncedMaxAiMemories || 50}
                onChange={handleChange.bind(null, 'maxAiMemories')}
                min={1}
              />
              <Text className="mt-3 text-xs text-text-secondary">
                {t('settings.aiSettings.maxAiMemoriesSubtitle')}
              </Text>
            </View>
            <AiHistoryPickers
              nutritionLogHistoryDays={debouncedNutritionLogHistoryDays ?? 'none'}
              onNutritionLogHistoryDaysChange={handleChange.bind(null, 'nutritionLogHistoryDays')}
              workoutHistoryDays={debouncedWorkoutHistoryDays ?? 'none'}
              onWorkoutHistoryDaysChange={handleChange.bind(null, 'workoutHistoryDays')}
            />
          </View>
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.aiSettings.imageProcessing')}
          </SectionLabel>
          <AiOcrAndFoundationToggles
            isOnDevice={isOnDeviceActive}
            useOcrBeforeAi={debouncedUseOcrBeforeAi}
            onUseOcrBeforeAiChange={handleChange.bind(null, 'useOcrBeforeAi')}
            sendFoundationFoodsToLlm={debouncedSendFoundationFoodsToLlm}
            onSendFoundationFoodsToLlmChange={handleChange.bind(null, 'sendFoundationFoodsToLlm')}
          />
          {Platform.OS !== 'web' ? (
            <View
              className="mt-4 gap-2 px-1"
              style={{ opacity: isOnDeviceActive ? 0.4 : 1 }}
              pointerEvents={isOnDeviceActive ? 'none' : 'auto'}
            >
              <Text className="text-sm font-semibold" style={{ color: theme.colors.text.primary }}>
                {t('settings.aiSettings.photoQuality.title')}
              </Text>
              <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
                {t('settings.aiSettings.photoQuality.intro')}
              </Text>
              <SegmentedControl
                variant="pill"
                fullWidth
                value={debouncedAiImageQuality}
                onValueChange={(value) => handleChange('aiImageQuality', value as AiImageTier)}
                options={AI_IMAGE_TIER_ORDER.map((tier) => ({
                  value: tier,
                  label: t(AI_IMAGE_TIER_KEYS[tier].label),
                }))}
              />
              <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
                {t(AI_IMAGE_TIER_KEYS[debouncedAiImageQuality].hint)}
              </Text>
            </View>
          ) : null}
          <View className="mt-4 gap-2 px-1">
            <Text className="text-sm font-semibold" style={{ color: theme.colors.text.primary }}>
              {t('settings.aiSettings.mealCameraFlow.title')}
            </Text>
            <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {t('settings.aiSettings.mealCameraFlow.description')}
            </Text>
            <SegmentedControl
              variant="pill"
              fullWidth
              value={debouncedAiMealCameraFlow}
              onValueChange={(value) => handleChange('aiMealCameraFlow', value as AiMealCameraFlow)}
              options={AI_MEAL_CAMERA_FLOWS.map((flow) => ({
                value: flow,
                label: t(AI_MEAL_CAMERA_FLOW_KEYS[flow].label),
              }))}
            />
            <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {t(AI_MEAL_CAMERA_FLOW_KEYS[debouncedAiMealCameraFlow].hint)}
            </Text>
          </View>
        </View>

        <View>
          <SectionLabel className="mb-1 px-1">{t('coach.personaPicker.title')}</SectionLabel>
          <Text className="mb-2 px-1 text-xs text-text-secondary">
            {t('coach.personaPicker.subtitle')}
          </Text>
          <CoachPersonaPicker />
        </View>

        {showSpeechSetup ? (
          <View>
            <SectionLabel className="mb-2 px-1">{t('voiceInput.tools.sectionTitle')}</SectionLabel>
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsSpeechSettingsVisible(true)}
              className="overflow-hidden rounded-control border bg-bg-card active:bg-bg-tint"
              style={{
                borderColor: theme.colors.border.light,
                borderWidth: theme.borderWidth.thin,
              }}
            >
              <View className="flex-row items-center justify-between p-4">
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View
                    style={{
                      width: theme.size['8'],
                      height: theme.size['8'],
                      borderRadius: theme.borderRadius.full / 2,
                      backgroundColor: theme.colors.accent.primary20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Mic size={theme.iconSize.md} color={theme.colors.accent.primary} />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-medium text-text-primary">
                      {t('speechRecognition.row.setupTitle')}
                    </Text>
                    <Text className="text-xs text-text-secondary" style={{ marginTop: 2 }}>
                      {t('speechRecognition.row.setupDescription')}
                    </Text>
                  </View>
                </View>
                <View className="shrink-0 justify-center pl-2">
                  <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
                </View>
              </View>
            </Pressable>
          </View>
        ) : null}

        {showVoiceSection ? (
          <View>
            <SectionLabel className="mb-2 px-1">{t('voiceInput.tools.sectionTitle')}</SectionLabel>
            <View className="gap-4">
              {isAiConfigured ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setIsVoiceToolsVisible(true)}
                  className="overflow-hidden rounded-control border bg-bg-card active:bg-bg-tint"
                  style={{
                    borderColor: theme.colors.border.light,
                    borderWidth: theme.borderWidth.thin,
                  }}
                >
                  <View className="flex-row items-center justify-between p-4">
                    <View className="min-w-0 flex-1 flex-row items-center gap-3">
                      <View
                        style={{
                          width: theme.size['8'],
                          height: theme.size['8'],
                          borderRadius: theme.borderRadius.full / 2,
                          backgroundColor: theme.colors.accent.primary20,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Mic size={theme.iconSize.md} color={theme.colors.accent.primary} />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-sm font-medium text-text-primary">
                          {t('voiceInput.tools.rowTitle')}
                        </Text>
                        <Text className="text-xs text-text-secondary" style={{ marginTop: 2 }}>
                          {t('voiceInput.tools.rowDescription')}
                        </Text>
                      </View>
                    </View>
                    <View className="shrink-0 justify-center pl-2">
                      <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
                    </View>
                  </View>
                </Pressable>
              ) : null}
              <VoiceAutoSendPicker parentVisible={visible} />
            </View>
          </View>
        ) : null}

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.aiSettings.customPrompts')}
          </SectionLabel>
          <Pressable
            onPress={() => setIsCustomPromptsVisible(true)}
            className="overflow-hidden rounded-control border bg-bg-card active:bg-bg-tint"
            style={{
              borderColor: theme.colors.border.light,
              borderWidth: theme.borderWidth.thin,
            }}
          >
            <View className="flex-row items-center justify-between p-4">
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View
                  style={{
                    width: theme.size['8'],
                    height: theme.size['8'],
                    borderRadius: theme.borderRadius.full / 2,
                    backgroundColor: theme.colors.accent.primary20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Settings2 size={theme.iconSize.md} color={theme.colors.accent.primary} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-sm font-medium text-text-primary">
                    {t('settings.aiSettings.manageCustomPrompts')}
                  </Text>
                  <Text className="text-xs text-text-secondary" style={{ marginTop: 2 }}>
                    {t('settings.aiSettings.customPromptsSubtitle')}
                  </Text>
                </View>
              </View>
              <View className="shrink-0 justify-center pl-2">
                <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
              </View>
            </View>
          </Pressable>
        </View>
      </View>

      <AiCustomPromptsModal
        visible={isCustomPromptsVisible}
        onClose={() => setIsCustomPromptsVisible(false)}
      />
      <SpeechRecognitionSettingsModal
        visible={isSpeechSettingsVisible}
        onClose={() => setIsSpeechSettingsVisible(false)}
      />
      <VoiceToolsSheet
        visible={isVoiceToolsVisible}
        onClose={() => setIsVoiceToolsVisible(false)}
      />
    </FullScreenModal>
  );
}
