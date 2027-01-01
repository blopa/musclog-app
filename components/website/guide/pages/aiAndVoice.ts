import { Bot, Brain, Mic } from 'lucide-react-native';

import type { GuideScreenContent } from '@/components/website/guide/guideTypes';
import {
  AI_IMAGE_TIER_COPY,
  ON_DEVICE_ENGINE_COPY,
  SPEECH_ENGINE_COPY,
  SPEECH_MODEL_COPY,
  THINKING_LEVEL_COPY,
} from '@/constants/settingChoices';
import { SPEECH_ENGINE_CHOICES, SPEECH_LOCAL_MODEL_CHOICES } from '@/constants/settings';
import type { SettingsScreenId } from '@/constants/settingsMenu';
import { AI_IMAGE_TIER_ORDER } from '@/utils/aiImagePlan';
import { THINKING_LEVELS } from '@/utils/aiThinkingLevel';

export const AI_AND_VOICE_SCREENS = {
  'ai-providers': {
    icon: Bot,
    introKey: 'websiteGuide.screens.aiProviders',
    blocks: [
      {
        titleKey: 'websiteGuide.entries.runByMusclog',
        entries: [
          {
            id: 'musclog-iron',
            titleKey: 'premium.title',
            descriptionKey: 'websiteGuide.entries.iron',
            platform: 'phone',
          },
          {
            id: 'free-tier',
            titleKey: 'settings.aiSettings.musclogFreeTier.sectionTitle',
            descriptionKey: 'settings.aiSettings.musclogFreeTier.toggleSubtitle',
            hintKey: 'websiteGuide.entries.freeTierHint',
            setting: 'useMusclogFreeTier',
            platform: 'phone',
          },
        ],
      },
      {
        titleKey: 'settings.aiSettings.order.title',
        entries: [
          {
            id: 'ai-order',
            titleKey: 'websiteGuide.entries.aiOrder',
            descriptionKey: 'settings.aiSettings.order.description',
            setting: 'aiProviderOrder',
          },
          {
            id: 'ai-fallback',
            titleKey: 'settings.aiSettings.fallback.toggle',
            descriptionKey: 'settings.aiSettings.fallback.toggleSubtitle',
            setting: 'aiFallback',
          },
          {
            id: 'smart-routing',
            titleKey: 'websiteGuide.entries.smartRouting',
            descriptionKey: 'onDeviceAi.routerModel.description',
            platform: 'phone',
          },
        ],
      },
      {
        titleKey: 'websiteGuide.entries.ownKey.section',
        entries: [
          {
            id: 'own-key',
            titleKey: 'websiteGuide.entries.ownKey.title',
            descriptionKey: 'websiteGuide.entries.ownKey.description',
          },
          {
            id: 'ai-model',
            titleKey: 'settings.aiSettings.selectModel',
            descriptionKey: 'websiteGuide.entries.aiModel',
          },
          {
            id: 'test-key',
            titleKey: 'settings.aiSettings.testKey',
            descriptionKey: 'websiteGuide.entries.testKey',
          },
          {
            id: 'model-list',
            titleKey: 'settings.aiSettings.modelList.toggle',
            descriptionKey: 'settings.aiSettings.modelList.toggleSubtitle',
            setting: 'autoUpdateAiModels',
          },
        ],
      },
      {
        titleKey: 'settings.aiSettings.localLlmIntegration',
        entries: [
          {
            id: 'local-llm',
            titleKey: 'settings.aiSettings.enableLocalLlm',
            descriptionKey: 'websiteGuide.entries.localLlm',
            setting: 'enableLocalLlm',
          },
          {
            id: 'local-llm-key',
            titleKey: 'settings.aiSettings.localLlmApiKey',
            descriptionKey: 'settings.aiSettings.localLlmApiKeyHelper',
            setting: 'localLlmApiKey',
          },
          {
            id: 'custom-headers',
            titleKey: 'settings.aiSettings.customHeaders.title',
            descriptionKey: 'settings.aiSettings.customHeaders.helper',
          },
        ],
      },
      {
        titleKey: 'onDeviceAi.settings.sectionTitle',
        entries: [
          {
            id: 'on-device-ai',
            titleKey: 'onDeviceAi.settings.toggle',
            descriptionKey: 'onDeviceAi.settings.toggleSubtitle',
            hintKey: 'onDeviceAi.settings.priorityNote',
            platform: 'phone',
            choices: [
              {
                labelKey: ON_DEVICE_ENGINE_COPY.apple.labelKey,
                descriptionKey: 'websiteGuide.entries.appleIntelligence',
              },
              {
                labelKey: ON_DEVICE_ENGINE_COPY.gguf.labelKey,
                descriptionKey: 'websiteGuide.entries.downloadedModel',
              },
            ],
          },
        ],
      },
    ],
  },
  'ai-behavior': {
    icon: Brain,
    introKey: 'websiteGuide.screens.aiBehavior',
    blocks: [
      {
        titleKey: 'settings.aiSettings.insightsAlerts',
        entries: [
          {
            id: 'nutrition-insights',
            titleKey: 'settings.aiSettings.dailyNutritionInsights',
            descriptionKey: 'settings.aiSettings.dailyNutritionInsightsSubtitle',
            setting: 'dailyNutritionInsights',
          },
          {
            id: 'workout-insights',
            titleKey: 'settings.aiSettings.workoutInsights',
            descriptionKey: 'settings.aiSettings.workoutInsightsSubtitle',
            setting: 'workoutInsights',
          },
        ],
      },
      {
        titleKey: 'settings.aiSettings.thinkingLevel.label',
        entries: [
          {
            id: 'thinking-level',
            titleKey: 'websiteGuide.entries.thinkingLevel.title',
            descriptionKey: 'websiteGuide.entries.thinkingLevel.description',
            setting: 'thinkingLevel',
            choices: THINKING_LEVELS.map((level) => THINKING_LEVEL_COPY[level]),
          },
        ],
      },
      {
        titleKey: 'settings.aiSettings.memorySettings',
        entries: [
          {
            id: 'ai-memories',
            titleKey: 'settings.aiSettings.maxAiMemories',
            descriptionKey: 'settings.aiSettings.maxAiMemoriesSubtitle',
            setting: 'maxAiMemories',
          },
          {
            id: 'nutrition-history',
            titleKey: 'settings.aiSettings.nutritionLogHistoryDays',
            descriptionKey: 'settings.aiSettings.nutritionLogHistoryDaysSubtitle',
            setting: 'nutritionLogHistoryDays',
          },
          {
            id: 'workout-history',
            titleKey: 'settings.aiSettings.workoutHistoryDays',
            descriptionKey: 'settings.aiSettings.workoutHistoryDaysSubtitle',
            setting: 'workoutHistoryDays',
          },
        ],
      },
      {
        titleKey: 'settings.aiSettings.imageProcessing',
        entries: [
          {
            id: 'ocr-before-ai',
            titleKey: 'settings.aiSettings.useOcrBeforeAi',
            descriptionKey: 'settings.aiSettings.useOcrBeforeAiSubtitle',
            setting: 'useOcrBeforeAi',
          },
          {
            id: 'foundation-foods',
            titleKey: 'settings.aiSettings.sendFoundationFoodsToLlm',
            descriptionKey: 'settings.aiSettings.sendFoundationFoodsToLlmSubtitle',
            setting: 'sendFoundationFoodsToLlm',
          },
          {
            id: 'photo-quality',
            titleKey: 'settings.aiSettings.photoQuality.title',
            descriptionKey: 'settings.aiSettings.photoQuality.intro',
            setting: 'aiImageQuality',
            platform: 'phone',
            choices: AI_IMAGE_TIER_ORDER.map((tier) => AI_IMAGE_TIER_COPY[tier]),
          },
        ],
      },
      {
        titleKey: 'coach.personaPicker.title',
        entries: [
          {
            id: 'coach-personality',
            titleKey: 'websiteGuide.entries.coachPersonality.title',
            descriptionKey: 'coach.personaPicker.subtitle',
            hintKey: 'websiteGuide.entries.coachPersonality.hint',
            setting: 'coachPersona',
          },
        ],
      },
      {
        titleKey: 'settings.aiSettings.customPrompts',
        entries: [
          {
            id: 'prompt-language',
            titleKey: 'settings.aiSettings.promptLanguage.title',
            descriptionKey: 'settings.aiSettings.promptLanguage.description',
            hintKey: 'websiteGuide.entries.promptLanguageHint',
            setting: 'promptLanguage',
          },
          {
            id: 'custom-prompts',
            titleKey: 'settings.aiSettings.manageCustomPrompts',
            descriptionKey: 'settings.aiSettings.noPromptsDescription',
          },
        ],
      },
    ],
  },
  voice: {
    icon: Mic,
    introKey: 'websiteGuide.screens.voice',
    blocks: [
      {
        titleKey: 'voiceInput.tools.sectionTitle',
        entries: [
          {
            id: 'voice-tools',
            titleKey: 'voiceInput.tools.rowTitle',
            descriptionKey: 'voiceInput.tools.sheetSubtitle',
            setting: 'voiceCommandTools',
          },
          {
            id: 'voice-auto-send',
            titleKey: 'voiceInput.autoSend.title',
            descriptionKey: 'voiceInput.autoSend.hint',
            setting: 'voiceAutoSendSeconds',
          },
        ],
      },
      {
        titleKey: 'websiteGuide.entries.speechSection',
        entries: [
          {
            id: 'speech-recognizer',
            titleKey: 'speechRecognition.engine.heading',
            descriptionKey: 'websiteGuide.entries.speechRecognizer',
            setting: 'speechEngine',
            platform: 'phone',
            choices: SPEECH_ENGINE_CHOICES.map((engine) => SPEECH_ENGINE_COPY[engine]),
          },
          {
            id: 'speech-language',
            titleKey: 'speechRecognition.systemLanguage.heading',
            descriptionKey: 'speechRecognition.systemLanguage.description',
            platform: 'android',
          },
          {
            id: 'speech-models',
            titleKey: 'speechRecognition.models.heading',
            descriptionKey: 'speechRecognition.models.description',
            setting: 'speechLocalModel',
            platform: 'phone',
            choices: SPEECH_LOCAL_MODEL_CHOICES.map((model) => SPEECH_MODEL_COPY[model]),
          },
        ],
      },
    ],
  },
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;
