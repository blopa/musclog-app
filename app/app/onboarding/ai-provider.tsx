import { useLocalSearchParams } from 'expo-router';
import { Cloud, KeyRound, Server, Smartphone, Star } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PROVIDER_NAME_KEYS } from '@/components/aiOnboarding/providerNames';
import { MasterLayout } from '@/components/MasterLayout';
import { AiProviderConsentModal } from '@/components/modals/AiProviderConsentModal';
import { PremiumModal } from '@/components/modals/PremiumModal';
import { Button } from '@/components/theme/Button';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SecretInput } from '@/components/theme/SecretInput';
import { TextButton } from '@/components/theme/TextButton';
import { DEFAULT_CLAUDE_MODEL, DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL } from '@/constants/ai';
import { useAiConsentGate } from '@/hooks/useAiConsentGate';
import { useAiSetupSession } from '@/hooks/useAiSetupSession';
import { usePremium } from '@/hooks/usePremium';
import { useTheme } from '@/hooks/useTheme';
import { enableFreeTier, testAndSaveApiKey } from '@/services/aiProviderSetup';
import { AiService } from '@/services/AiService';
import type { AiKeyTestResult } from '@/utils/aiKeyTest';
import type { CoachAIProvider } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { isMusclogGatewayAvailable } from '@/utils/musclogGatewayAvailability';

type KeyProvider = 'gemini' | 'openai' | 'claude';

const KEY_PAGES: Record<KeyProvider, string> = {
  gemini: 'https://aistudio.google.com/apikey',
  openai: 'https://platform.openai.com/api-keys',
  claude: 'https://platform.claude.com/settings/keys',
};
const DEFAULT_MODELS: Record<KeyProvider, string> = {
  gemini: DEFAULT_GEMINI_MODEL,
  openai: DEFAULT_OPENAI_MODEL,
  claude: DEFAULT_CLAUDE_MODEL,
};
const KEY_STEP_KEYS: Record<KeyProvider, readonly string[]> = {
  gemini: [
    'aiOnboarding.provider.steps.gemini.one',
    'aiOnboarding.provider.steps.gemini.two',
    'aiOnboarding.provider.steps.gemini.three',
  ],
  openai: [
    'aiOnboarding.provider.steps.openai.one',
    'aiOnboarding.provider.steps.openai.two',
    'aiOnboarding.provider.steps.openai.three',
  ],
  claude: [
    'aiOnboarding.provider.steps.claude.one',
    'aiOnboarding.provider.steps.claude.two',
    'aiOnboarding.provider.steps.claude.three',
  ],
};
const KEY_PAGE_LABEL_KEYS: Record<KeyProvider, string> = {
  gemini: 'aiOnboarding.provider.openGemini',
  openai: 'aiOnboarding.provider.openOpenAi',
  claude: 'aiOnboarding.provider.openClaude',
};

export default function AiProviderScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ entry?: string }>();
  const { draftApi, go } = useAiSetupSession();

  const [ready, setReady] = useState<Partial<Record<CoachAIProvider, boolean>>>({});
  const [entry, setEntry] = useState<KeyProvider | null>(
    params.entry === 'gemini' || params.entry === 'openai' || params.entry === 'claude'
      ? params.entry
      : null
  );
  const [keyText, setKeyText] = useState('');
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState<Exclude<AiKeyTestResult, 'ok'> | null>(null);
  const [problem, setProblem] = useState(false);
  const consent = useAiConsentGate();
  const premium = usePremium();
  const [premiumVisible, setPremiumVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const providers: CoachAIProvider[] = ['gemini', 'openai', 'claude', 'on-device', 'local'];
    void Promise.all(providers.map((provider) => AiService.getAiConfigForProvider(provider)))
      .then((configs) => {
        if (!cancelled) {
          setReady(Object.fromEntries(providers.map((p, i) => [p, configs[i] !== null])));
        }
      })
      .catch((error) => {
        console.error('Background task failed in app/app/onboarding/ai-provider.tsx:', error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const choose = useCallback(
    async (provider: CoachAIProvider) => {
      await draftApi.update({ provider, skipMusclogApi: true, path: 'chat' });
      go('chat');
    },
    [draftApi, go]
  );

  const attempt = useCallback(async (work: () => Promise<void>) => {
    setProblem(false);
    try {
      await work();
    } catch (error) {
      void handleError(error, 'AiProviderScreen');
      setProblem(true);
    }
  }, []);

  const testAndUseKey = () =>
    attempt(async () => {
      if (!entry) {
        return;
      }

      setChecking(true);
      setFailure(null);
      try {
        const result = await testAndSaveApiKey(entry, keyText);
        if (result === 'ok') {
          setKeyText('');
          await choose(entry);
        } else {
          setFailure(result);
        }
      } finally {
        setChecking(false);
      }
    });

  const checkKey = () => {
    if (entry) {
      void consent
        .request(entry, () => {
          void testAndUseKey().catch((error) => {
            console.error('Background task failed in app/app/onboarding/ai-provider.tsx:', error);
          });
        })
        .catch((error) => {
          console.error('Background task failed in app/app/onboarding/ai-provider.tsx:', error);
        });
    }
  };

  const openKeyPage = (provider: KeyProvider) => {
    Linking.openURL(KEY_PAGES[provider]).catch(() => {});
  };

  const providerReady = (provider: CoachAIProvider) => ready[provider] === true;

  return (
    <MasterLayout showNavigationMenu={false}>
      <ScreenHeader title={t('aiOnboarding.provider.title')} />
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
        bottomOffset={16}
      >
        <View className="gap-6 px-4 pt-4">
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.base }}
          >
            {t('aiOnboarding.provider.intro')}
          </Text>

          <AiOutputNotice kind="settings" />

          <ListGroup>
            {isMusclogGatewayAvailable() ? (
              <ListRow
                variant="grouped"
                icon={Cloud}
                title={t(PROVIDER_NAME_KEYS.gateway)}
                subtitle={t('aiOnboarding.provider.gatewayHint')}
                onPress={() =>
                  consent.request('gateway', () => {
                    void attempt(async () => {
                      await enableFreeTier();
                      await choose('gateway');
                    }).catch((error) => {
                      console.error(
                        'Background task failed in app/app/onboarding/ai-provider.tsx:',
                        error
                      );
                    });
                  })
                }
              />
            ) : null}
            {premium.enabled ? (
              <ListRow
                variant="grouped"
                icon={Star}
                title={t('aiOnboarding.provider.premiumTitle')}
                subtitle={t('aiOnboarding.provider.premiumHint')}
                onPress={() => setPremiumVisible(true)}
              />
            ) : null}
            {(['gemini', 'openai', 'claude'] as const).map((provider) => (
              <ListRow
                key={provider}
                variant="grouped"
                icon={KeyRound}
                title={t(PROVIDER_NAME_KEYS[provider])}
                subtitle={t(
                  providerReady(provider)
                    ? 'aiOnboarding.provider.keySaved'
                    : 'aiOnboarding.provider.ownKey'
                )}
                selected={entry === provider}
                onPress={() => {
                  setFailure(null);
                  setEntry(provider);
                }}
              />
            ))}
            {providerReady('on-device') ? (
              <ListRow
                variant="grouped"
                icon={Smartphone}
                title={t(PROVIDER_NAME_KEYS['on-device'])}
                subtitle={t('aiOnboarding.provider.simpleHint')}
                onPress={() => attempt(() => choose('on-device'))}
              />
            ) : null}
            {providerReady('local') ? (
              <ListRow
                variant="grouped"
                icon={Server}
                title={t(PROVIDER_NAME_KEYS.local)}
                subtitle={t('aiOnboarding.provider.simpleHint')}
                onPress={() =>
                  // eslint-disable-next-line @typescript-eslint/no-misused-promises
                  consent.request('local', () => attempt(() => choose('local')))
                }
              />
            ) : null}
          </ListGroup>

          {entry ? (
            <View className="gap-4">
              <Text
                className="font-semibold"
                style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.lg }}
              >
                {t('aiOnboarding.provider.keyTitle', { provider: t(PROVIDER_NAME_KEYS[entry]) })}
              </Text>

              {providerReady(entry) ? (
                <Button
                  label={t('aiOnboarding.provider.useSaved')}
                  variant="accent"
                  width="full"
                  onPress={() =>
                    // eslint-disable-next-line @typescript-eslint/no-misused-promises
                    consent.request(entry, () => attempt(() => choose(entry)))
                  }
                />
              ) : null}

              <View className="gap-1">
                {KEY_STEP_KEYS[entry].map((stepKey, index) => (
                  <Text
                    key={stepKey}
                    style={{
                      color: theme.colors.text.secondary,
                      fontSize: theme.typography.fontSize.sm,
                    }}
                  >
                    {`${index + 1}. ${t(stepKey)}`}
                  </Text>
                ))}
              </View>
              <TextButton
                label={t(KEY_PAGE_LABEL_KEYS[entry])}
                onPress={() => openKeyPage(entry)}
              />

              <SecretInput
                label={t('aiOnboarding.provider.keyLabel')}
                value={keyText}
                onChangeText={(value) => {
                  setKeyText(value);
                  setFailure(null);
                }}
                placeholder={t('aiOnboarding.provider.keyPlaceholder')}
              />
              {failure ? (
                <Text
                  style={{
                    color: theme.colors.status.error,
                    fontSize: theme.typography.fontSize.sm,
                  }}
                >
                  {t(
                    failure === 'rejected'
                      ? 'aiOnboarding.provider.keyRejected'
                      : 'aiOnboarding.provider.keyNetwork',
                    { provider: t(PROVIDER_NAME_KEYS[entry]) }
                  )}
                </Text>
              ) : null}
              <Button
                label={t('aiOnboarding.provider.checkKey')}
                variant="accent"
                width="full"
                loading={checking}
                disabled={checking || !keyText.trim()}
                onPress={checkKey}
              />
              <Text
                style={{
                  color: theme.colors.text.tertiary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {t('aiOnboarding.provider.keyStorage', { model: DEFAULT_MODELS[entry] })}
              </Text>
            </View>
          ) : null}

          {problem ? (
            <Text
              style={{ color: theme.colors.status.error, fontSize: theme.typography.fontSize.sm }}
            >
              {t('aiOnboarding.provider.problem')}
            </Text>
          ) : null}

          <TextButton
            label={t('aiOnboarding.provider.useExternal')}
            tone="muted"
            align="center"
            onPress={() => go('external')}
          />
        </View>
      </KeyboardAwareScrollView>

      <PremiumModal visible={premiumVisible} onClose={() => setPremiumVisible(false)} />
      {/* eslint-disable-next-line local/no-sibling-modals */}
      <AiProviderConsentModal
        provider={consent.provider}
        onClose={consent.cancel}
        onConfirm={consent.confirm}
      />
    </MasterLayout>
  );
}
