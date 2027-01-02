import { Bot, ChevronDown } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { IconBadge } from 'platework/src/components/IconBadge';
import { SecretInput } from 'platework/src/components/SecretInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import {
  ProviderCard,
  ProviderCardBlock,
  ProviderCardHint,
  ProviderSaveButton,
} from '@/components/settings/ProviderCard';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { refreshAiModelList } from '@/services/aiModelList';
import { type AiKeyTestResult, testApiKey } from '@/utils/aiKeyTest';
import type { ListedAiProvider } from '@/utils/aiModelList';
import { inBackground } from '@/utils/inBackground';

const AI_KEY_TEST_MESSAGE_KEYS = {
  ok: 'errors.aiKeyTestOk',
  rejected: 'errors.aiKeyTestRejected',
  network: 'errors.aiKeyTestNetwork',
} as const satisfies Record<AiKeyTestResult, string>;

const BADGE_LOOKS = {
  info: { tint: 'info10', status: 'info', tone: 'cyan' },
  indigo: { tint: 'indigo10', status: 'indigo', tone: 'lilac' },
} as const;

export const OWN_KEY_PROVIDERS = {
  gemini: {
    enabledSetting: 'enableGoogleGemini',
    keySetting: 'googleGeminiApiKey',
    modelSetting: 'googleGeminiModel',
    sectionTitle: 'settings.aiSettings.googleGeminiIntegration',
    apiKeyLabel: 'settings.aiSettings.googleGeminiApiKey',
    apiKeyHelper: 'settings.aiSettings.apiKeyHelper',
    toggleLabel: 'settings.aiSettings.enableGoogleGemini',
    modelLabel: 'settings.aiSettings.geminiModel',
    modelFallbackText: undefined,
    menuTitle: 'settings.aiSettings.selectGeminiModel',
    menuSubtitle: 'settings.aiSettings.selectGeminiModelSubtitle',
    modelDescriptionPrefix: 'Google Gemini',
    badge: 'info',
    iconSize: 'lg',
  },
  openai: {
    enabledSetting: 'enableOpenAi',
    keySetting: 'openAiApiKey',
    modelSetting: 'openAiModel',
    sectionTitle: 'settings.aiSettings.openAiIntegration',
    apiKeyLabel: 'settings.aiSettings.openAiApiKey',
    apiKeyHelper: undefined,
    toggleLabel: 'settings.aiSettings.enableOpenAi',
    modelLabel: 'settings.aiSettings.openAiModel',
    modelFallbackText: 'settings.aiSettings.selectModel',
    menuTitle: 'settings.aiSettings.selectOpenAiModel',
    menuSubtitle: 'settings.aiSettings.selectOpenAiModelSubtitle',
    modelDescriptionPrefix: 'OpenAI',
    badge: 'indigo',
    iconSize: 'md',
  },
  claude: {
    enabledSetting: 'enableClaude',
    keySetting: 'claudeApiKey',
    modelSetting: 'claudeModel',
    sectionTitle: 'settings.aiSettings.claudeIntegration',
    apiKeyLabel: 'settings.aiSettings.claudeApiKey',
    apiKeyHelper: undefined,
    toggleLabel: 'settings.aiSettings.enableClaude',
    modelLabel: 'settings.aiSettings.claudeModel',
    modelFallbackText: 'settings.aiSettings.selectModel',
    menuTitle: 'settings.aiSettings.selectClaudeModel',
    menuSubtitle: 'settings.aiSettings.selectClaudeModelSubtitle',
    modelDescriptionPrefix: 'Anthropic',
    badge: 'indigo',
    iconSize: 'md',
  },
} as const;

type OwnKeyProviderSectionProps = {
  provider: ListedAiProvider;
  enabled: boolean;
  onToggle: (value: boolean) => void;
  requestConsent: (provider: ListedAiProvider, onConfirm: () => void) => Promise<void>;
  onOpenModelMenu: (provider: ListedAiProvider) => void;
};

export function OwnKeyProviderSection({
  provider,
  enabled,
  onToggle,
  requestConsent,
  onOpenModelMenu,
}: OwnKeyProviderSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const settings = useSettings();
  const config = OWN_KEY_PROVIDERS[provider];
  const savedKey = settings[config.keySetting] ?? '';
  const savedModel = settings[config.modelSetting];
  const [localKey, setLocalKey] = useKeyedState<string>(() => savedKey, [savedKey]);
  const [testResult, setTestResult] = useState<AiKeyTestResult | 'testing' | null>(null);
  const look = BADGE_LOOKS[config.badge];

  const askThen = (action: () => void) => {
    inBackground(requestConsent(provider, action), 'AISettingsModal.consent.request');
  };

  const handleToggle = (value: boolean) => {
    if (value) {
      askThen(() => onToggle(true));
    } else {
      onToggle(false);
    }
  };

  const saveKey = () => {
    inBackground(
      SettingsService.set(SETTINGS[config.keySetting], localKey).then(() =>
        refreshAiModelList({ force: true })
      ),
      'AISettingsModal.saveOwnKey'
    );
  };

  const handleSave = () => {
    if (localKey.trim()) {
      askThen(saveKey);
    } else {
      saveKey();
    }
  };

  const handleTestKey = async () => {
    setTestResult('testing');
    setTestResult(await testApiKey(provider, localKey));
  };

  return (
    <ProviderCard
      title={t(config.sectionTitle)}
      toggle={{
        key: `enable-${provider}`,
        label: t(config.toggleLabel),
        value: enabled,
        onValueChange: handleToggle,
        icon: (
          <IconBadge
            icon={Bot}
            color={theme.colors.status[look.status]}
            backgroundColor={theme.colors.tint[look.tint]}
            iconSize={theme.iconSize[config.iconSize]}
            tone={look.tone}
          />
        ),
      }}
    >
      <ProviderCardBlock>
        <SecretInput
          label={t(config.apiKeyLabel)}
          value={localKey}
          onChangeText={setLocalKey}
          placeholder={t('settings.aiSettings.apiKeyPlaceholder')}
        />
        {config.apiKeyHelper ? <ProviderCardHint>{t(config.apiKeyHelper)}</ProviderCardHint> : null}

        <ProviderSaveButton dirty={localKey !== savedKey} onPress={handleSave} />
        <View className="mb-2 gap-2">
          <Button
            label={
              testResult === 'testing'
                ? t('settings.aiSettings.testingKey')
                : t('settings.aiSettings.testKey')
            }
            onPress={handleTestKey}
            disabled={testResult === 'testing' || !localKey.trim()}
            size="sm"
            width="full"
            variant="outline"
          />
          {testResult && testResult !== 'testing' ? (
            <Text
              className="text-xs font-medium"
              style={{
                color:
                  testResult === 'ok' ? theme.colors.status.success : theme.colors.status.error,
              }}
              testID="ai-key-test-result"
            >
              {t(AI_KEY_TEST_MESSAGE_KEYS[testResult])}
            </Text>
          ) : null}
        </View>
      </ProviderCardBlock>

      <Pressable
        accessibilityRole="button"
        onPress={() => onOpenModelMenu(provider)}
        className="overflow-hidden active:bg-bg-tint"
      >
        <View className="flex-row items-center justify-between p-4">
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-medium text-text-primary">{t(config.modelLabel)}</Text>
            <Text
              className="text-xs text-accent-primary"
              style={{ marginTop: theme.spacing.padding.xsHalf }}
            >
              {savedModel || (config.modelFallbackText ? t(config.modelFallbackText) : undefined)}
            </Text>
          </View>
          <View className="shrink-0 justify-center pl-2">
            <ChevronIndicator
              icon={ChevronDown}
              size={theme.iconSize.lg}
              color={theme.colors.text.tertiary}
            />
          </View>
        </View>
      </Pressable>
    </ProviderCard>
  );
}
