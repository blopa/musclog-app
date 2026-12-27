import { Bot, ChevronDown, Settings2 } from 'lucide-react-native';
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { AiProviderOrderSection } from '@/components/settings/AiProviderOrderSection';
import { CustomHeadersInput } from '@/components/settings/CustomHeadersInput';
import { OnDeviceAiSection } from '@/components/settings/OnDeviceAiSection';
import { PremiumCard } from '@/components/settings/PremiumCard';
import { SmartRoutingSection } from '@/components/settings/SmartRoutingSection';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { IconBadge } from '@/components/theme/IconBadge';
import { ListRow } from '@/components/theme/ListRow';
import { SecretInput } from '@/components/theme/SecretInput';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useAiConsentGate } from '@/hooks/useAiConsentGate';
import { useAiModelList } from '@/hooks/useAiModelList';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { usePremium } from '@/hooks/usePremium';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { refreshAiModelList } from '@/services/aiModelList';
import { needsFreeTierConsent } from '@/utils/aiConsent';
import { type AiKeyTestResult, testApiKey } from '@/utils/aiKeyTest';
import {
  type CustomHeader,
  type CustomHeaderProblem,
  findCustomHeaderProblem,
  parseCustomHeaders,
  serializeCustomHeaders,
} from '@/utils/customHeaders';
import { inBackground } from '@/utils/inBackground';
import {
  effectiveUseMusclogGateway,
  isMusclogGatewayAvailable,
} from '@/utils/musclogGatewayAvailability';

import { AIBehaviorSettingsModal } from './AIBehaviorSettingsModal';
import { AiProviderConsentModal } from './AiProviderConsentModal';
import { FullScreenModal } from './FullScreenModal';
import { PremiumModal } from './PremiumModal';

const AI_KEY_TEST_MESSAGE_KEYS = {
  ok: 'errors.aiKeyTestOk',
  rejected: 'errors.aiKeyTestRejected',
  network: 'errors.aiKeyTestNetwork',
} as const satisfies Record<AiKeyTestResult, string>;

const CUSTOM_HEADER_ERROR_KEYS = {
  name: 'settings.aiSettings.customHeaders.errorName',
  reserved: 'settings.aiSettings.customHeaders.errorReserved',
  repeated: 'settings.aiSettings.customHeaders.errorRepeated',
  value: 'settings.aiSettings.customHeaders.errorValue',
} as const satisfies Record<CustomHeaderProblem, string>;

function ModelSelectorRow({
  label,
  value,
  fallbackText,
  onPress,
}: {
  label: string;
  value: string;
  fallbackText?: string;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const content = (
    <View className="flex-row items-center justify-between p-4">
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-medium text-text-primary">{label}</Text>
        <Text
          className="text-xs text-accent-primary"
          style={{
            marginTop: theme.spacing.padding.xsHalf,
          }}
        >
          {value || fallbackText}
        </Text>
      </View>
      {onPress ? (
        <View className="shrink-0 justify-center pl-2">
          <ChevronIndicator
            icon={ChevronDown}
            size={theme.iconSize.lg}
            color={theme.colors.text.tertiary}
          />
        </View>
      ) : null}
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <Pressable onPress={onPress} className="overflow-hidden active:bg-bg-tint">
      {content}
    </Pressable>
  );
}

type AIIntegrationCardProps = {
  sectionTitle: string;
  sectionTitleColor: string;
  toggleItems: {
    key: string;
    label: string;
    value: boolean;
    onValueChange: (value: boolean) => void;
    icon?: ReactNode;
    subtitle?: string;
  }[];
  enabled?: boolean;
  headerContent?: ReactNode;
  apiKeyLabel: string;
  apiKeyValue: string;
  onApiKeyChange: (value: string) => void;
  apiKeyPlaceholder: string;
  apiKeyHelper?: string;
  onSaveApiKey: () => void;
  onTestKey?: () => Promise<AiKeyTestResult>;
  hasUnsavedChanges?: boolean;
  modelLabel: string;
  modelValue: string;
  onModelPress?: () => void;
  modelFallbackText?: string;
};

function AIIntegrationCard({
  sectionTitle,
  sectionTitleColor,
  toggleItems,
  enabled = true,
  headerContent,
  apiKeyLabel,
  apiKeyValue,
  onApiKeyChange,
  apiKeyPlaceholder,
  apiKeyHelper,
  onSaveApiKey,
  onTestKey,
  hasUnsavedChanges,
  modelLabel,
  modelValue,
  onModelPress,
  modelFallbackText,
  extraInputs,
  afterApiKey,
}: AIIntegrationCardProps & { extraInputs?: ReactNode; afterApiKey?: ReactNode }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [testResult, setTestResult] = useState<AiKeyTestResult | 'testing' | null>(null);

  const handleTestKey = async () => {
    if (!onTestKey) {
      return;
    }

    setTestResult('testing');
    setTestResult(await onTestKey());
  };

  return (
    <View>
      <Text className="mb-2 px-5 text-xs font-semibold" style={{ color: sectionTitleColor }}>
        {sectionTitle}
      </Text>

      <ToggleInput items={toggleItems} />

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
          {headerContent ? (
            <View
              className="w-full items-center"
              style={{
                padding: theme.spacing.padding.base,
                borderBottomWidth: theme.borderWidth.thin,
                borderBottomColor: theme.colors.border.light,
              }}
            >
              {headerContent}
            </View>
          ) : null}

          <View
            style={{
              padding: theme.spacing.padding.base,
              borderBottomWidth: theme.borderWidth.thin,
              borderBottomColor: theme.colors.border.light,
            }}
          >
            {extraInputs}

            <SecretInput
              label={apiKeyLabel}
              value={apiKeyValue}
              onChangeText={onApiKeyChange}
              placeholder={apiKeyPlaceholder}
            />
            {apiKeyHelper ? (
              <Text
                style={{
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.text.tertiary,
                  marginTop: theme.spacing.padding.sm,
                  marginLeft: theme.spacing.padding.xs,
                }}
              >
                {apiKeyHelper}
              </Text>
            ) : null}

            {afterApiKey}

            <View className="mb-2 mt-3">
              <Button
                label={
                  hasUnsavedChanges ? t('settings.aiSettings.save') : t('settings.aiSettings.saved')
                }
                onPress={onSaveApiKey}
                disabled={!hasUnsavedChanges}
                size="sm"
                width="full"
                variant={hasUnsavedChanges ? 'accent' : 'outline'}
              />
            </View>
            {onTestKey ? (
              <View className="mb-2 gap-2">
                <Button
                  label={
                    testResult === 'testing'
                      ? t('settings.aiSettings.testingKey')
                      : t('settings.aiSettings.testKey')
                  }
                  onPress={handleTestKey}
                  disabled={testResult === 'testing' || !apiKeyValue.trim()}
                  size="sm"
                  width="full"
                  variant="outline"
                />
                {testResult && testResult !== 'testing' ? (
                  <Text
                    className="text-xs font-medium"
                    style={{
                      color:
                        testResult === 'ok'
                          ? theme.colors.status.success
                          : theme.colors.status.error,
                    }}
                    testID="ai-key-test-result"
                  >
                    {t(AI_KEY_TEST_MESSAGE_KEYS[testResult])}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <ModelSelectorRow
            label={modelLabel}
            value={modelValue}
            fallbackText={modelFallbackText}
            onPress={onModelPress}
          />
        </SkinBox>
      ) : null}
    </View>
  );
}

type AISettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

type OwnKeyProvider = 'gemini' | 'openai' | 'claude';

const OWN_KEY_PROVIDERS = {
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
    saveKey: (key: string) => SettingsService.setGoogleGeminiApiKey(key),
    selectModel: (model: string) => SettingsService.setGoogleGeminiModel(model),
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
    saveKey: (key: string) => SettingsService.setOpenAiApiKey(key),
    selectModel: (model: string) => SettingsService.setOpenAiModel(model),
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
    saveKey: (key: string) => SettingsService.setClaudeApiKey(key),
    selectModel: (model: string) => SettingsService.set(SETTINGS.claudeModel, model),
  },
} as const;

const OWN_KEY_PROVIDER_ORDER: readonly OwnKeyProvider[] = ['gemini', 'openai', 'claude'];

export function AISettingsModal({ visible, onClose }: AISettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const settings = useSettings();
  const modelList = useAiModelList();
  const [activeModelMenu, setActiveModelMenu] = useSubModalState<OwnKeyProvider | null>(
    visible,
    null
  );
  const [behaviorVisible, setBehaviorVisible] = useState(false);
  const consent = useAiConsentGate();
  const [premiumVisible, setPremiumVisible] = useState(false);
  const premium = usePremium({ load: visible });
  const isMusclogIronActive =
    premium.enabled && premium.view.phase === 'active' && premium.useHostedAi;

  const savedKeys: Record<OwnKeyProvider, string> = {
    gemini: settings.googleGeminiApiKey ?? '',
    openai: settings.openAiApiKey ?? '',
    claude: settings.claudeApiKey ?? '',
  };
  const savedModels: Record<OwnKeyProvider, string> = {
    gemini: settings.googleGeminiModel,
    openai: settings.openAiModel,
    claude: settings.claudeModel,
  };
  const resolvedLocalLlmApiKey = settings.localLlmApiKey ?? '';
  const resolvedLocalLlmHeaders = settings.localLlmHeaders ?? '';
  const resolvedLocalLlmModel = settings.localLlmModel ?? 'llama3';
  const resolvedLocalLlmBaseUrl = settings.localLlmBaseUrl ?? 'http://localhost:11434/v1';

  const {
    enableGoogleGemini: debouncedEnableGoogleGemini,
    enableOpenAi: debouncedEnableOpenAi,
    enableClaude: debouncedEnableClaude,
    enableLocalLlm: debouncedEnableLocalLlm,
    useMusclogFreeTier: debouncedUseMusclogFreeTier,
    autoUpdateAiModels: debouncedAutoUpdateAiModels,
    thinkingLevel: debouncedThinkingLevel,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);
  const { showSnackbar } = useSnackbar();

  const handleEnableLocalLlmWithThinking = useCallback(
    (enabled: boolean) => {
      handleChange('enableLocalLlm', enabled);

      if (enabled && !debouncedEnableLocalLlm && debouncedThinkingLevel === 'off') {
        handleChange('thinkingLevel', 'medium');
        showSnackbar('success', t('settings.aiSettings.localLlmThinkingEnabled'), {
          duration: 5000,
        });
      }
    },
    [debouncedEnableLocalLlm, debouncedThinkingLevel, handleChange, showSnackbar, t]
  );
  const musclogGatewayAvailable = isMusclogGatewayAvailable();
  const useMusclogGateway = effectiveUseMusclogGateway(debouncedUseMusclogFreeTier);

  useEffect(() => {
    if (visible) {
      void refreshAiModelList();
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      return;
    }

    const flush = () => {
      inBackground(flushAllPendingChanges(), 'AISettingsModal.flushAllPendingChanges');
    };

    flush();
  }, [visible, flushAllPendingChanges]);

  const savedDraft = useMemo(
    () => ({
      keys: {
        gemini: savedKeys.gemini,
        openai: savedKeys.openai,
        claude: savedKeys.claude,
      },
      llmApiKey: resolvedLocalLlmApiKey,
      llmHeaders: resolvedLocalLlmHeaders,
      llmModel: resolvedLocalLlmModel,
      llmBaseUrl: resolvedLocalLlmBaseUrl,
    }),
    [
      savedKeys.gemini,
      savedKeys.openai,
      savedKeys.claude,
      resolvedLocalLlmApiKey,
      resolvedLocalLlmHeaders,
      resolvedLocalLlmModel,
      resolvedLocalLlmBaseUrl,
    ]
  );

  const [localKeys, setLocalKeys] = useKeyedState<Record<OwnKeyProvider, string>>(
    (previous) => (previous === undefined ? savedKeys : savedDraft.keys),
    [savedDraft]
  );
  const [localStateLlmApiKey, setLocalStateLlmApiKey] = useKeyedState<string>(
    (previous) => (previous === undefined ? resolvedLocalLlmApiKey : savedDraft.llmApiKey),
    [savedDraft]
  );
  const [localStateLlmModel, setLocalStateLlmModel] = useKeyedState<string>(
    (previous) => (previous === undefined ? resolvedLocalLlmModel : savedDraft.llmModel),
    [savedDraft]
  );
  const [localStateLlmBaseUrl, setLocalStateLlmBaseUrl] = useKeyedState<string>(
    (previous) => (previous === undefined ? resolvedLocalLlmBaseUrl : savedDraft.llmBaseUrl),
    [savedDraft]
  );

  const [localStateLlmHeaders, setLocalStateLlmHeaders] = useKeyedState<CustomHeader[]>(
    () => parseCustomHeaders(savedDraft.llmHeaders),
    [savedDraft]
  );
  const [customHeaderProblem, setCustomHeaderProblem] = useState<CustomHeaderProblem | null>(null);

  const handleCustomHeadersChange = (headers: CustomHeader[]) => {
    setLocalStateLlmHeaders(headers);
    setCustomHeaderProblem(null);
  };

  const setLocalKey = (provider: OwnKeyProvider, value: string) => {
    setLocalKeys((previous) => ({ ...previous, [provider]: value }));
  };

  const hasLocalLlmChanges =
    localStateLlmApiKey !== resolvedLocalLlmApiKey ||
    serializeCustomHeaders(localStateLlmHeaders) !== resolvedLocalLlmHeaders ||
    localStateLlmModel !== resolvedLocalLlmModel ||
    localStateLlmBaseUrl !== resolvedLocalLlmBaseUrl;

  const saveOwnKey = (provider: OwnKeyProvider) => {
    const key = localKeys[provider];
    const save = () => {
      inBackground(
        OWN_KEY_PROVIDERS[provider].saveKey(key).then(refreshAiModelList),
        'AISettingsModal.saveOwnKey'
      );
    };

    if (key.trim()) {
      inBackground(consent.request(provider, save), 'AISettingsModal.consent.request');
    } else {
      save();
    }
  };

  const saveLocalLlmConfig = () => {
    void SettingsService.setLocalLlmApiKey(localStateLlmApiKey);
    void SettingsService.setLocalLlmHeaders(serializeCustomHeaders(localStateLlmHeaders));
    void SettingsService.setLocalLlmModel(localStateLlmModel);
    void SettingsService.setLocalLlmBaseUrl(localStateLlmBaseUrl);
  };

  const handleSaveLocalLlmConfig = () => {
    const problem = findCustomHeaderProblem(localStateLlmHeaders);
    setCustomHeaderProblem(problem);

    if (problem) {
      return;
    }

    if (debouncedEnableLocalLlm) {
      inBackground(consent.request('local', saveLocalLlmConfig), 'AISettingsModal.consent.request');
    } else {
      saveLocalLlmConfig();
    }
  };

  const ownKeyEnabled: Record<OwnKeyProvider, boolean> = {
    gemini: debouncedEnableGoogleGemini,
    openai: debouncedEnableOpenAi,
    claude: debouncedEnableClaude,
  };
  const ownKeyEnableHandlers: Record<OwnKeyProvider, (enabled: boolean) => void> = {
    gemini: handleChange.bind(null, 'enableGoogleGemini'),
    openai: handleChange.bind(null, 'enableOpenAi'),
    claude: handleChange.bind(null, 'enableClaude'),
  };

  const ownKeyToggleItem = (provider: OwnKeyProvider) => {
    const config = OWN_KEY_PROVIDERS[provider];
    const tint =
      config.iconTint === 'info'
        ? { background: theme.colors.tint.info10, foreground: theme.colors.status.info }
        : { background: theme.colors.tint.indigo10, foreground: theme.colors.status.indigo };

    return {
      key: `enable-${provider}`,
      label: t(config.toggleLabel),
      value: ownKeyEnabled[provider],
      onValueChange: (value: boolean) => {
        if (value) {
          inBackground(
            consent.request(provider, () => ownKeyEnableHandlers[provider](true)),
            'AISettingsModal.consent.request'
          );
        } else {
          ownKeyEnableHandlers[provider](false);
        }
      },
      icon: (
        <IconBadge
          icon={Bot}
          color={tint.foreground}
          backgroundColor={tint.background}
          iconSize={config.iconSize === 'lg' ? theme.iconSize.lg : theme.iconSize.md}
          tone={config.iconTint === 'info' ? 'cyan' : 'lilac'}
        />
      ),
    };
  };

  const localLlmToggleItems = [
    {
      key: 'enable-local-llm',
      label: t('settings.aiSettings.enableLocalLlm'),
      value: debouncedEnableLocalLlm,
      onValueChange: (value: boolean) => {
        if (value) {
          inBackground(
            consent.request('local', () => handleEnableLocalLlmWithThinking(true)),
            'AISettingsModal.consent.request'
          );
        } else {
          handleEnableLocalLlmWithThinking(false);
        }
      },
      icon: (
        <IconBadge
          icon={Bot}
          color={theme.colors.status.success}
          backgroundColor={theme.colors.tint.success20}
        />
      ),
    },
  ];

  const ownKeyModelMenuItems = (provider: OwnKeyProvider): BottomPopUpMenuItem[] => {
    const config = OWN_KEY_PROVIDERS[provider];
    return modelList[provider].models.map((model) => ({
      icon: Bot,
      selected: model === savedModels[provider],
      title: model,
      description: `${config.modelDescriptionPrefix} ${model}`,
      onPress: () => {
        void config.selectModel(model);
      },
    }));
  };

  const currentModelMenu = activeModelMenu
    ? {
        title: t(OWN_KEY_PROVIDERS[activeModelMenu].menuTitle),
        subtitle: t(OWN_KEY_PROVIDERS[activeModelMenu].menuSubtitle),
        items: ownKeyModelMenuItems(activeModelMenu),
      }
    : null;

  const ownKeyCard = (provider: OwnKeyProvider) => {
    const config = OWN_KEY_PROVIDERS[provider];

    return (
      <AIIntegrationCard
        key={provider}
        sectionTitle={t(config.sectionTitle)}
        sectionTitleColor={theme.colors.accent.primary}
        toggleItems={[ownKeyToggleItem(provider)]}
        enabled={ownKeyEnabled[provider]}
        apiKeyLabel={t(config.apiKeyLabel)}
        apiKeyValue={localKeys[provider]}
        onApiKeyChange={(value) => setLocalKey(provider, value)}
        apiKeyPlaceholder={t('settings.aiSettings.apiKeyPlaceholder')}
        apiKeyHelper={config.apiKeyHelper ? t(config.apiKeyHelper) : undefined}
        onSaveApiKey={() => saveOwnKey(provider)}
        onTestKey={() => testApiKey(provider, localKeys[provider])}
        hasUnsavedChanges={localKeys[provider] !== savedKeys[provider]}
        modelLabel={t(config.modelLabel)}
        modelValue={savedModels[provider]}
        onModelPress={() => setActiveModelMenu(provider)}
        modelFallbackText={config.modelFallbackText ? t(config.modelFallbackText) : undefined}
      />
    );
  };

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('settings.aiSettings.title')}>
      <View className="gap-6 px-4 py-6" style={{ minHeight: '100%' }}>
        <AiOutputNotice kind="settings" />

        <PremiumCard onPress={() => setPremiumVisible(true)} />

        {musclogGatewayAvailable ? (
          <View className="gap-3">
            <Text
              className="px-5 text-xs font-semibold"
              style={{ color: theme.colors.accent.primary }}
            >
              {t('settings.aiSettings.musclogFreeTier.sectionTitle')}
            </Text>
            <ToggleInput
              items={[
                {
                  key: 'use-musclog-free-tier',
                  label: t('settings.aiSettings.musclogFreeTier.toggle'),
                  subtitle: t('settings.aiSettings.musclogFreeTier.toggleSubtitle'),
                  value: debouncedUseMusclogFreeTier,
                  onValueChange: (value: boolean) => {
                    if (needsFreeTierConsent(debouncedUseMusclogFreeTier, value)) {
                      inBackground(
                        consent.request('gateway', () => handleChange('useMusclogFreeTier', true)),
                        'AISettingsModal.consent.request'
                      );
                    } else {
                      handleChange('useMusclogFreeTier', value);
                    }
                  },
                },
              ]}
            />
            {useMusclogGateway ? (
              <Text className="px-5 text-xs" style={{ color: theme.colors.text.tertiary }}>
                {t('settings.aiSettings.musclogFreeTier.activeNote')}
              </Text>
            ) : null}
          </View>
        ) : null}

        {isMusclogIronActive ? (
          <Text className="px-5 text-xs" style={{ color: theme.colors.text.tertiary }}>
            {t('settings.aiSettings.premium.activeNote')}
          </Text>
        ) : null}

        <AiProviderOrderSection />

        <SmartRoutingSection />

        <View
          style={{ opacity: useMusclogGateway ? 0.4 : 1 }}
          pointerEvents={useMusclogGateway ? 'none' : 'auto'}
        >
          <View className="gap-6">
            {OWN_KEY_PROVIDER_ORDER.map(ownKeyCard)}

            <AIIntegrationCard
              sectionTitle={t('settings.aiSettings.localLlmIntegration')}
              sectionTitleColor={theme.colors.accent.primary}
              toggleItems={localLlmToggleItems}
              enabled={debouncedEnableLocalLlm}
              headerContent={
                <Button
                  label={t('settings.aiSettings.localLlmHelp')}
                  onPress={() => {
                    Linking.openURL('https://ollama.com/blog/openai-compatibility').catch(() => {});
                  }}
                  size="sm"
                  width="full"
                  variant="outline"
                />
              }
              apiKeyLabel={t('settings.aiSettings.localLlmApiKey')}
              apiKeyValue={localStateLlmApiKey}
              onApiKeyChange={setLocalStateLlmApiKey}
              apiKeyPlaceholder={t('settings.aiSettings.apiKeyPlaceholder')}
              apiKeyHelper={t('settings.aiSettings.localLlmApiKeyHelper')}
              afterApiKey={
                <CustomHeadersInput
                  headers={localStateLlmHeaders}
                  onChange={handleCustomHeadersChange}
                  error={
                    customHeaderProblem
                      ? t(CUSTOM_HEADER_ERROR_KEYS[customHeaderProblem])
                      : undefined
                  }
                />
              }
              onSaveApiKey={handleSaveLocalLlmConfig}
              hasUnsavedChanges={hasLocalLlmChanges}
              modelLabel={t('settings.aiSettings.localLlmModel')}
              modelValue={localStateLlmModel}
              extraInputs={
                <View className="mb-4 gap-4">
                  <TextInput
                    label={t('settings.aiSettings.localLlmBaseUrl')}
                    value={localStateLlmBaseUrl}
                    onChangeText={setLocalStateLlmBaseUrl}
                    placeholder="http://localhost:11434/v1"
                  />
                  <TextInput
                    label={t('settings.aiSettings.localLlmModel')}
                    value={localStateLlmModel}
                    onChangeText={setLocalStateLlmModel}
                    placeholder="llama3"
                  />
                </View>
              }
            />

            <OnDeviceAiSection
              hostedProviderActive={isMusclogIronActive || debouncedUseMusclogFreeTier}
            />
          </View>
        </View>

        <ToggleInput
          items={[
            {
              key: 'auto-update-ai-models',
              label: t('settings.aiSettings.modelList.toggle'),
              subtitle: t('settings.aiSettings.modelList.toggleSubtitle'),
              value: debouncedAutoUpdateAiModels,
              onValueChange: (value: boolean) => handleChange('autoUpdateAiModels', value),
            },
          ]}
        />

        <ListRow
          variant="card"
          title={t('settings.aiBehavior.title')}
          subtitle={t('settings.aiBehavior.subtitle')}
          onPress={() => setBehaviorVisible(true)}
          leading={
            <IconBadge
              icon={Settings2}
              color={theme.colors.accent.primary}
              backgroundColor={theme.colors.tint.primary20}
            />
          }
        />

        <LegalLinksCard />

        <BottomPopUpMenu
          visible={currentModelMenu !== null}
          onClose={() => setActiveModelMenu(null)}
          title={currentModelMenu?.title ?? ''}
          subtitle={currentModelMenu?.subtitle ?? ''}
          items={currentModelMenu?.items ?? []}
        />

        {/* eslint-disable-next-line local/no-sibling-modals */}
        <AiProviderConsentModal
          provider={consent.provider}
          onClose={consent.cancel}
          onConfirm={consent.confirm}
        />
      </View>

      <AIBehaviorSettingsModal
        visible={behaviorVisible}
        onClose={() => setBehaviorVisible(false)}
      />

      <PremiumModal visible={premiumVisible} onClose={() => setPremiumVisible(false)} />
    </FullScreenModal>
  );
}
