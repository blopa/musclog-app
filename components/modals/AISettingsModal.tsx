import { Bot, ChevronDown, Settings2 } from 'lucide-react-native';
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { AiProviderOrderSection } from '@/components/settings/AiProviderOrderSection';
import { LocalLlmSettingsSection } from '@/components/settings/LocalLlmSettingsSection';
import { OnDeviceAiSection } from '@/components/settings/OnDeviceAiSection';
import { PremiumCard } from '@/components/settings/PremiumCard';
import { SmartRoutingSection } from '@/components/settings/SmartRoutingSection';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { IconBadge } from '@/components/theme/IconBadge';
import { ListRow } from '@/components/theme/ListRow';
import { SecretInput } from '@/components/theme/SecretInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useAiConsentGate } from '@/hooks/useAiConsentGate';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { usePremium } from '@/hooks/usePremium';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { refreshAiModelList, useAiModelList } from '@/services/aiModelList';
import { needsFreeTierConsent } from '@/utils/aiConsent';
import { type AiKeyTestResult, testApiKey } from '@/utils/aiKeyTest';
import { resolveAiModel } from '@/utils/aiModelList';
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
}: AIIntegrationCardProps) {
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
          <View
            style={{
              padding: theme.spacing.padding.base,
              borderBottomWidth: theme.borderWidth.thin,
              borderBottomColor: theme.colors.border.light,
            }}
          >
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

function OwnKeyProviderCard({
  provider,
  enabled,
  savedKey,
  savedModel,
  onToggle,
  onSaveKey,
  onOpenModelMenu,
}: {
  provider: OwnKeyProvider;
  enabled: boolean;
  savedKey: string;
  savedModel: string;
  onToggle: (value: boolean) => void;
  onSaveKey: (provider: OwnKeyProvider, key: string) => void;
  onOpenModelMenu: (provider: OwnKeyProvider) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [localKey, setLocalKey] = useKeyedState<string>(() => savedKey, [savedKey]);
  const config = OWN_KEY_PROVIDERS[provider];
  const tint =
    config.iconTint === 'info'
      ? { background: theme.colors.tint.info10, foreground: theme.colors.status.info }
      : { background: theme.colors.tint.indigo10, foreground: theme.colors.status.indigo };

  return (
    <AIIntegrationCard
      sectionTitle={t(config.sectionTitle)}
      sectionTitleColor={theme.colors.accent.primary}
      toggleItems={[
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
      enabled={enabled}
      apiKeyLabel={t(config.apiKeyLabel)}
      apiKeyValue={localKey}
      onApiKeyChange={setLocalKey}
      apiKeyPlaceholder={t('settings.aiSettings.apiKeyPlaceholder')}
      apiKeyHelper={config.apiKeyHelper ? t(config.apiKeyHelper) : undefined}
      onSaveApiKey={() => onSaveKey(provider, localKey)}
      onTestKey={() => testApiKey(provider, localKey)}
      hasUnsavedChanges={localKey !== savedKey}
      modelLabel={t(config.modelLabel)}
      modelValue={savedModel}
      onModelPress={() => onOpenModelMenu(provider)}
      modelFallbackText={config.modelFallbackText ? t(config.modelFallbackText) : undefined}
    />
  );
}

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
  const [optimisticAutoUpdate, setOptimisticAutoUpdate] = useState<{
    base: boolean;
    value: boolean;
  } | null>(null);
  const autoUpdateAiModels =
    optimisticAutoUpdate && optimisticAutoUpdate.base === settings.autoUpdateAiModels
      ? optimisticAutoUpdate.value
      : settings.autoUpdateAiModels;

  const savedKeys: Record<OwnKeyProvider, string> = {
    gemini: settings.googleGeminiApiKey ?? '',
    openai: settings.openAiApiKey ?? '',
    claude: settings.claudeApiKey ?? '',
  };
  const savedModels: Record<OwnKeyProvider, string> = {
    gemini: resolveAiModel('gemini', settings.googleGeminiModel, modelList),
    openai: resolveAiModel('openai', settings.openAiModel, modelList),
    claude: resolveAiModel('claude', settings.claudeModel, modelList),
  };

  const {
    enableGoogleGemini: debouncedEnableGoogleGemini,
    enableOpenAi: debouncedEnableOpenAi,
    enableClaude: debouncedEnableClaude,
    enableLocalLlm: debouncedEnableLocalLlm,
    useMusclogFreeTier: debouncedUseMusclogFreeTier,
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

  const saveOwnKey = (provider: OwnKeyProvider, key: string) => {
    const save = () => {
      inBackground(
        OWN_KEY_PROVIDERS[provider].saveKey(key).then(() => refreshAiModelList({ force: true })),
        'AISettingsModal.saveOwnKey'
      );
    };

    if (key.trim()) {
      inBackground(consent.request(provider, save), 'AISettingsModal.consent.request');
    } else {
      save();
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

  const handleOwnKeyToggle = (provider: OwnKeyProvider, value: boolean) => {
    if (value) {
      inBackground(
        consent.request(provider, () => ownKeyEnableHandlers[provider](true)),
        'AISettingsModal.consent.request'
      );
    } else {
      ownKeyEnableHandlers[provider](false);
    }
  };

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
            {OWN_KEY_PROVIDER_ORDER.map((provider) => (
              <OwnKeyProviderCard
                key={provider}
                provider={provider}
                enabled={ownKeyEnabled[provider]}
                savedKey={savedKeys[provider]}
                savedModel={savedModels[provider]}
                onToggle={(value) => handleOwnKeyToggle(provider, value)}
                onSaveKey={saveOwnKey}
                onOpenModelMenu={setActiveModelMenu}
              />
            ))}

            <LocalLlmSettingsSection
              enabled={debouncedEnableLocalLlm}
              onToggle={handleEnableLocalLlmWithThinking}
              requestConsent={consent.request}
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
              value: autoUpdateAiModels,
              onValueChange: (value: boolean) => {
                setOptimisticAutoUpdate({ base: settings.autoUpdateAiModels, value });
                inBackground(
                  SettingsService.set(SETTINGS.autoUpdateAiModels, value).then(() =>
                    value ? refreshAiModelList({ force: true }) : undefined
                  ),
                  'AISettingsModal.autoUpdateAiModels'
                );
              },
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
