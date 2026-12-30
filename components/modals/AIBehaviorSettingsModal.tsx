import { Apple, ChevronRight, Dumbbell, Languages, Mic, Settings2 } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListGroup } from 'platework/src/components/ListGroup';
import NewNumericalInput from 'platework/src/components/NewNumericalInput';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { SkinBox, SkinPressable } from 'platework/src/skin/SkinBox';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import {
  AiHistoryPickers,
  AiOcrAndFoundationToggles,
} from '@/components/ai/AiContextAndOcrControls';
import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { ThinkingLevelPicker } from '@/components/ai/ThinkingLevelPicker';
import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { CoachPersonaPicker } from '@/components/coach/CoachPersonaPicker';
import { PromptLanguageConfirmModal } from '@/components/settings/PromptLanguageConfirmModal';
import { VoiceAutoSendPicker } from '@/components/settings/VoiceAutoSendPicker';
import { VoiceToolsSheet } from '@/components/settings/VoiceToolsSheet';
import {
  DEFAULT_PROMPT_LANGUAGE,
  PROMPT_LANGUAGE_NAMES,
  PROMPT_LANGUAGES,
  type PromptLanguage,
} from '@/constants/promptLanguages';
import { AI_MEAL_CAMERA_FLOWS, type AiMealCameraFlow } from '@/constants/settings';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSettings } from '@/hooks/useSettings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { AI_IMAGE_TIER_ORDER, type AiImageTier } from '@/utils/aiImagePlan';
import { inBackground } from '@/utils/inBackground';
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
  const [isPromptLanguageMenuVisible, setIsPromptLanguageMenuVisible] =
    useSubModalVisibility(visible);
  const [pendingPromptLanguage, setPendingPromptLanguage] = useSubModalState<PromptLanguage | null>(
    visible,
    null
  );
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
    promptLanguage: debouncedPromptLanguage,
    maxAiMemories: debouncedMaxAiMemories,
    nutritionLogHistoryDays: debouncedNutritionLogHistoryDays,
    workoutHistoryDays: debouncedWorkoutHistoryDays,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  useEffect(() => {
    if (!visible) {
      inBackground(flushAllPendingChanges(), 'AIBehaviorSettingsModal.flushAllPendingChanges');
    }
  }, [visible, flushAllPendingChanges]);

  const promptLanguageMenuItems: BottomPopUpMenuItem[] = PROMPT_LANGUAGES.map((language) => ({
    icon: Languages,
    selected: language === debouncedPromptLanguage,
    title: PROMPT_LANGUAGE_NAMES[language],
    description: language,
    onPress: () => {
      if (
        debouncedPromptLanguage === DEFAULT_PROMPT_LANGUAGE &&
        language !== DEFAULT_PROMPT_LANGUAGE
      ) {
        setPendingPromptLanguage(language);
        return;
      }

      handleChange('promptLanguage', language);
    },
  }));

  const insightsItems = [
    {
      key: 'nutrition-insights',
      label: t('settings.aiSettings.dailyNutritionInsights'),
      subtitle: t('settings.aiSettings.dailyNutritionInsightsSubtitle'),
      value: debouncedDailyNutritionInsights,
      onValueChange: handleChange.bind(null, 'dailyNutritionInsights'),
      icon: (
        <IconBadge
          icon={Apple}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
    },
    {
      key: 'workout-insights',
      label: t('settings.aiSettings.workoutInsights'),
      subtitle: t('settings.aiSettings.workoutInsightsSubtitle'),
      value: debouncedWorkoutInsights,
      onValueChange: handleChange.bind(null, 'workoutInsights'),
      icon: (
        <IconBadge
          icon={Dumbbell}
          color={theme.colors.status.warning}
          backgroundColor={theme.colors.tint.warning10}
          tone="orange"
        />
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
            <SkinBox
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
            </SkinBox>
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
            <SkinPressable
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
                  <IconBadge
                    icon={Mic}
                    color={theme.colors.accent.primary}
                    backgroundColor={theme.colors.tint.primary20}
                  />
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
                  <ChevronIndicator
                    icon={ChevronRight}
                    size={theme.iconSize.md}
                    color={theme.colors.text.tertiary}
                  />
                </View>
              </View>
            </SkinPressable>
          </View>
        ) : null}

        {showVoiceSection ? (
          <View>
            <SectionLabel className="mb-2 px-1">{t('voiceInput.tools.sectionTitle')}</SectionLabel>
            <View className="gap-4">
              {isAiConfigured ? (
                <SkinPressable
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
                      <IconBadge
                        icon={Mic}
                        color={theme.colors.accent.primary}
                        backgroundColor={theme.colors.tint.primary20}
                      />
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
                      <ChevronIndicator
                        icon={ChevronRight}
                        size={theme.iconSize.md}
                        color={theme.colors.text.tertiary}
                      />
                    </View>
                  </View>
                </SkinPressable>
              ) : null}
              <VoiceAutoSendPicker parentVisible={visible} />
            </View>
          </View>
        ) : null}

        <View>
          <ListGroup>
            <SettingsCard
              title={t('settings.aiSettings.promptLanguage.title')}
              subtitle={PROMPT_LANGUAGE_NAMES[debouncedPromptLanguage]}
              onPress={() => setIsPromptLanguageMenuVisible(true)}
              icon={<Languages size={theme.iconSize.xl} color={theme.colors.text.primary} />}
            />
          </ListGroup>
          <Text className="mt-2 px-1 text-xs text-text-secondary">
            {t('settings.aiSettings.promptLanguage.description')}
          </Text>
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.aiSettings.customPrompts')}
          </SectionLabel>
          <SkinPressable
            onPress={() => setIsCustomPromptsVisible(true)}
            className="overflow-hidden rounded-control border bg-bg-card active:bg-bg-tint"
            style={{
              borderColor: theme.colors.border.light,
              borderWidth: theme.borderWidth.thin,
            }}
          >
            <View className="flex-row items-center justify-between p-4">
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <IconBadge
                  icon={Settings2}
                  color={theme.colors.accent.primary}
                  backgroundColor={theme.colors.tint.primary20}
                />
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
                <ChevronIndicator
                  icon={ChevronRight}
                  size={theme.iconSize.md}
                  color={theme.colors.text.tertiary}
                />
              </View>
            </View>
          </SkinPressable>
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
      <BottomPopUpMenu
        visible={isPromptLanguageMenuVisible}
        onClose={() => setIsPromptLanguageMenuVisible(false)}
        title={t('settings.aiSettings.promptLanguage.title')}
        items={promptLanguageMenuItems}
      />
      <PromptLanguageConfirmModal
        language={pendingPromptLanguage}
        isOnDevice={isOnDeviceActive}
        onConfirm={(language) => handleChange('promptLanguage', language)}
        onClose={() => setPendingPromptLanguage(null)}
      />
    </FullScreenModal>
  );
}
