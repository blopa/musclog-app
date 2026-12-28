import { Bot, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { IconBadge } from '@/components/theme/IconBadge';
import { SecretInput } from '@/components/theme/SecretInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { type AiKeyTestResult, testApiKey } from '@/utils/aiKeyTest';

const AI_KEY_TEST_MESSAGE_KEYS = {
  ok: 'errors.aiKeyTestOk',
  rejected: 'errors.aiKeyTestRejected',
  network: 'errors.aiKeyTestNetwork',
} as const satisfies Record<AiKeyTestResult, string>;

export type OwnKeyProvider = 'gemini' | 'openai' | 'claude';

export const OWN_KEY_PROVIDERS = {
  gemini: {
    sectionTitle: 'settings.aiSettings.googleGeminiIntegration',
    apiKeyLabel: 'settings.aiSettings.googleGeminiApiKey',
    apiKeyHelper: 'settings.aiSettings.apiKeyHelper',
    toggleLabel: 'settings.aiSettings.enableGoogleGemini',
    modelLabel: 'settings.aiSettings.geminiModel',
    modelFallbackText: undefined,
    menuTitle: 'settings.aiSettings.selectGeminiModel',
    menuSubtitle: 'settings.aiSettings.selectGeminiModelSubtitle',
    modelDescriptionPrefix: 'Google Gemini',
    iconTint: 'info',
    iconSize: 'lg',
    saveKey: (key: string) => SettingsService.set(SETTINGS.googleGeminiApiKey, key),
    selectModel: (model: string) => SettingsService.set(SETTINGS.googleGeminiModel, model),
  },
  openai: {
    sectionTitle: 'settings.aiSettings.openAiIntegration',
    apiKeyLabel: 'settings.aiSettings.openAiApiKey',
    apiKeyHelper: undefined,
    toggleLabel: 'settings.aiSettings.enableOpenAi',
    modelLabel: 'settings.aiSettings.openAiModel',
    modelFallbackText: 'settings.aiSettings.selectModel',
    menuTitle: 'settings.aiSettings.selectOpenAiModel',
    menuSubtitle: 'settings.aiSettings.selectOpenAiModelSubtitle',
    modelDescriptionPrefix: 'OpenAI',
    iconTint: 'indigo',
    iconSize: 'md',
    saveKey: (key: string) => SettingsService.set(SETTINGS.openAiApiKey, key),
    selectModel: (model: string) => SettingsService.set(SETTINGS.openAiModel, model),
  },
  claude: {
    sectionTitle: 'settings.aiSettings.claudeIntegration',
    apiKeyLabel: 'settings.aiSettings.claudeApiKey',
    apiKeyHelper: undefined,
    toggleLabel: 'settings.aiSettings.enableClaude',
    modelLabel: 'settings.aiSettings.claudeModel',
    modelFallbackText: 'settings.aiSettings.selectModel',
    menuTitle: 'settings.aiSettings.selectClaudeModel',
    menuSubtitle: 'settings.aiSettings.selectClaudeModelSubtitle',
    modelDescriptionPrefix: 'Anthropic',
    iconTint: 'indigo',
    iconSize: 'md',
    saveKey: (key: string) => SettingsService.set(SETTINGS.claudeApiKey, key),
    selectModel: (model: string) => SettingsService.set(SETTINGS.claudeModel, model),
  },
} as const;

type OwnKeyProviderSectionProps = {
  provider: OwnKeyProvider;
  enabled: boolean;
  savedKey: string;
  savedModel: string;
  onToggle: (value: boolean) => void;
  onSaveKey: (provider: OwnKeyProvider, key: string) => void;
  onOpenModelMenu: (provider: OwnKeyProvider) => void;
};

export function OwnKeyProviderSection({
  provider,
  enabled,
  savedKey,
  savedModel,
  onToggle,
  onSaveKey,
  onOpenModelMenu,
}: OwnKeyProviderSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [localKey, setLocalKey] = useKeyedState<string>(() => savedKey, [savedKey]);
  const [testResult, setTestResult] = useState<AiKeyTestResult | 'testing' | null>(null);
  const config = OWN_KEY_PROVIDERS[provider];
  const hasUnsavedChanges = localKey !== savedKey;
  const tint =
    config.iconTint === 'info'
      ? { background: theme.colors.tint.info10, foreground: theme.colors.status.info }
      : { background: theme.colors.tint.indigo10, foreground: theme.colors.status.indigo };

  const handleTestKey = async () => {
    setTestResult('testing');
    setTestResult(await testApiKey(provider, localKey));
  };

  return (
    <View>
      <Text
        className="mb-2 px-5 text-xs font-semibold"
        style={{ color: theme.colors.accent.primary }}
      >
        {t(config.sectionTitle)}
      </Text>

      <ToggleInput
        items={[
          {
            key: `enable-${provider}`,
            label: t(config.toggleLabel),
            value: enabled,
            onValueChange: onToggle,
            icon: (
              <IconBadge
                icon={Bot}
                color={tint.foreground}
                backgroundColor={tint.background}
                iconSize={config.iconSize === 'lg' ? theme.iconSize.lg : theme.iconSize.md}
                tone={config.iconTint === 'info' ? 'cyan' : 'lilac'}
              />
            ),
          },
        ]}
      />

      {enabled ? (
        <SkinBox
          style={{
            backgroundColor: theme.colors.background.card,
            borderRadius: theme.borderRadius.lg,
            borderWidth: theme.borderWidth.thin,
            borderColor: theme.colors.border.light,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              padding: theme.spacing.padding.base,
              borderBottomWidth: theme.borderWidth.thin,
              borderBottomColor: theme.colors.border.light,
            }}
          >
            <SecretInput
              label={t(config.apiKeyLabel)}
              value={localKey}
              onChangeText={setLocalKey}
              placeholder={t('settings.aiSettings.apiKeyPlaceholder')}
            />
            {config.apiKeyHelper ? (
              <Text
                style={{
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.text.tertiary,
                  marginTop: theme.spacing.padding.sm,
                  marginLeft: theme.spacing.padding.xs,
                }}
              >
                {t(config.apiKeyHelper)}
              </Text>
            ) : null}

            <View className="mb-2 mt-3">
              <Button
                label={
                  hasUnsavedChanges ? t('settings.aiSettings.save') : t('settings.aiSettings.saved')
                }
                onPress={() => onSaveKey(provider, localKey)}
                disabled={!hasUnsavedChanges}
                size="sm"
                width="full"
                variant={hasUnsavedChanges ? 'accent' : 'outline'}
              />
            </View>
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
          </View>

          <Pressable
            onPress={() => onOpenModelMenu(provider)}
            className="overflow-hidden active:bg-bg-tint"
          >
            <View className="flex-row items-center justify-between p-4">
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-medium text-text-primary">
                  {t(config.modelLabel)}
                </Text>
                <Text
                  className="text-xs text-accent-primary"
                  style={{ marginTop: theme.spacing.padding.xsHalf }}
                >
                  {savedModel ||
                    (config.modelFallbackText ? t(config.modelFallbackText) : undefined)}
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
        </SkinBox>
      ) : null}
    </View>
  );
}
