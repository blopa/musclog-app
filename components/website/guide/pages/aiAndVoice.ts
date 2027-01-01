import { Bot, Brain, Mic } from 'lucide-react-native';

import type { GuideScreenContent } from '@/components/website/guide/guideTypes';
import type { SettingsScreenId } from '@/constants/settingsMenu';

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
                titleKey: 'onDeviceAi.settings.engine.apple',
                descriptionKey: 'websiteGuide.entries.appleIntelligence',
              },
              {
                titleKey: 'onDeviceAi.settings.engine.model',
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
            byDefault: false,
          },
          {
            id: 'workout-insights',
            titleKey: 'settings.aiSettings.workoutInsights',
            descriptionKey: 'settings.aiSettings.workoutInsightsSubtitle',
            setting: 'workoutInsights',
            byDefault: false,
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
            choices: [
              {
                titleKey: 'settings.aiSettings.thinkingLevel.levels.off.name',
                descriptionKey: 'settings.aiSettings.thinkingLevel.levels.off.description',
              },
              {
                titleKey: 'settings.aiSettings.thinkingLevel.levels.medium.name',
                descriptionKey: 'settings.aiSettings.thinkingLevel.levels.medium.description',
              },
              {
                titleKey: 'settings.aiSettings.thinkingLevel.levels.high.name',
                descriptionKey: 'settings.aiSettings.thinkingLevel.levels.high.description',
              },
              {
                titleKey: 'settings.aiSettings.thinkingLevel.levels.tokenmaxxing.name',
                descriptionKey: 'settings.aiSettings.thinkingLevel.levels.tokenmaxxing.description',
              },
            ],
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
            choices: [
              {
                titleKey: 'settings.aiSettings.photoQuality.tier.low.label',
                descriptionKey: 'settings.aiSettings.photoQuality.tier.low.hint',
              },
              {
                titleKey: 'settings.aiSettings.photoQuality.tier.medium.label',
                descriptionKey: 'settings.aiSettings.photoQuality.tier.medium.hint',
              },
              {
                titleKey: 'settings.aiSettings.photoQuality.tier.high.label',
                descriptionKey: 'settings.aiSettings.photoQuality.tier.high.hint',
              },
              {
                titleKey: 'settings.aiSettings.photoQuality.tier.max.label',
                descriptionKey: 'settings.aiSettings.photoQuality.tier.max.hint',
              },
            ],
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
            choices: [
              {
                titleKey: 'speechRecognition.engine.auto',
                descriptionKey: 'speechRecognition.engine.autoHint',
              },
              {
                titleKey: 'speechRecognition.engine.system',
                descriptionKey: 'speechRecognition.engine.systemHint',
              },
              {
                titleKey: 'speechRecognition.engine.local',
                descriptionKey: 'speechRecognition.engine.localHint',
              },
            ],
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
            choices: [
              { titleKey: 'speechRecognition.models.option.auto' },
              {
                titleKey: 'speechRecognition.models.option.tiny',
                descriptionKey: 'speechRecognition.models.note.tiny',
              },
              {
                titleKey: 'speechRecognition.models.option.base',
                descriptionKey: 'speechRecognition.models.note.base',
              },
              {
                titleKey: 'speechRecognition.models.option.small',
                descriptionKey: 'speechRecognition.models.note.small',
              },
            ],
          },
        ],
      },
    ],
  },
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;
