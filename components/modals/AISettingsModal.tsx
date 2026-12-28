import { Bot, Settings2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { AiProviderOrderSection } from '@/components/settings/AiProviderOrderSection';
import { LocalLlmSettingsSection } from '@/components/settings/LocalLlmSettingsSection';
import { OnDeviceAiSection } from '@/components/settings/OnDeviceAiSection';
import {
  OWN_KEY_PROVIDERS,
  type OwnKeyProvider,
  OwnKeyProviderSection,
} from '@/components/settings/OwnKeyProviderSection';
import { PremiumCard } from '@/components/settings/PremiumCard';
import { SmartRoutingSection } from '@/components/settings/SmartRoutingSection';
import { IconBadge } from '@/components/theme/IconBadge';
import { ListRow } from '@/components/theme/ListRow';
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
import { inBackground } from '@/utils/inBackground';
import {
  effectiveUseMusclogGateway,
  isMusclogGatewayAvailable,
} from '@/utils/musclogGatewayAvailability';

import { AIBehaviorSettingsModal } from './AIBehaviorSettingsModal';
import { AiProviderConsentModal } from './AiProviderConsentModal';
import { FullScreenModal } from './FullScreenModal';
import { PremiumModal } from './PremiumModal';

type AISettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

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
  const [autoUpdateAiModels, setAutoUpdateAiModels] = useKeyedState(
    () => settings.autoUpdateAiModels,
    [settings.autoUpdateAiModels]
  );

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
              <OwnKeyProviderSection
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
                setAutoUpdateAiModels(value);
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
