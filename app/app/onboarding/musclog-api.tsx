import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { BottomButtonWrapper } from '@/components/BottomButtonWrapper';
import { MasterLayout } from '@/components/MasterLayout';
import { AISettingsModal } from '@/components/modals/AISettingsModal';
import { scrollCueBottom } from '@/components/modals/footerClearance';
import { PremiumModal } from '@/components/modals/PremiumModal';
import { AiChoiceCard } from '@/components/onboarding/AiChoiceCard';
import { AiChoiceFixtureContext } from '@/components/onboarding/aiChoiceFixture';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { usePremium } from '@/hooks/usePremium';
import { useScrollFade } from '@/hooks/useScrollFade';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isCloudAiBlockedForAge } from '@/services/aiAccess';
import { recordAiConsent } from '@/services/aiConsentRecord';
import { MINIMUM_CLOUD_AI_AGE } from '@/utils/ageGate';
import { AI_ACCURACY_CONSENT_KEY } from '@/utils/aiConsent';
import { isMusclogGatewayAvailable } from '@/utils/musclogGatewayAvailability';
import { type AiChoice, availableAiChoices, defaultAiChoice } from '@/utils/onboardingAiChoice';
import { websitePageUrl } from '@/utils/websiteUrl';

type ChoicePoint = { kind: 'plus' | 'minus'; text: string };

type ChoiceCard = {
  testID: string;
  title: string;
  price: string | undefined;
  points: ChoicePoint[];
};

const CTA_KEYS: Record<AiChoice, string> = {
  premium: 'onboarding.musclogApi.cta.premium',
  free: 'onboarding.musclogApi.cta.free',
  none: 'onboarding.musclogApi.cta.none',
};

export default function MusclogApiScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const router = useRouter();
  const premium = usePremium({ load: true });
  const fixture = useContext(AiChoiceFixtureContext);
  const { scrollProps, FadeIndicator } = useScrollFade();
  const [footerHeight, setFooterHeight] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [premiumRequested, setPremiumRequested] = useState(false);
  const premiumVisible = premiumRequested && !premium.useHostedAi;
  const handedOn = useRef(false);
  const { isAiConfigured } = useSettings();
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiSettingsOpened, setAiSettingsOpened] = useState(false);

  const choices = availableAiChoices({
    premiumEnabled: premium.enabled,
    freeTierAvailable: fixture?.freeTierAvailable ?? isMusclogGatewayAvailable(),
  });
  const [selected, setSelected] = useState<AiChoice>(() => defaultAiChoice(choices));

  const { nextRoute, quickStep, quickTotal } = useLocalSearchParams<{
    nextRoute?: string;
    quickStep?: string;
    quickTotal?: string;
  }>();

  const resolvedNextRoute = nextRoute || '/app';
  const quickStepNum = quickStep ? Number(quickStep) : null;
  const quickTotalNum = quickTotal ? Number(quickTotal) : 6;

  const finish = useCallback(
    async (enableFreeTier: boolean) => {
      setIsSaving(true);
      try {
        if (enableFreeTier) {
          if (await isCloudAiBlockedForAge()) {
            showSnackbar('error', t('common.ageGate.cloudAi', { age: MINIMUM_CLOUD_AI_AGE }));
            return;
          }

          await recordAiConsent('gateway');
        }

        await SettingsService.setUseMusclogFreeTier(enableFreeTier);
        router.navigate(resolvedNextRoute as never);
      } catch (e) {
        console.error('Error saving musclog API preference:', e);
      } finally {
        setIsSaving(false);
      }
    },
    [resolvedNextRoute, router, showSnackbar, t]
  );

  useEffect(() => {
    if (!premiumRequested || !premium.useHostedAi || handedOn.current) {
      return;
    }

    handedOn.current = true;
    void finish(false).catch((error) => {
      console.error('Background task failed in app/app/onboarding/musclog-api.tsx:', error);
    });
  }, [premiumRequested, premium.useHostedAi, finish]);

  useEffect(() => {
    if (!aiSettingsOpened || aiSettingsOpen || !isAiConfigured || handedOn.current) {
      return;
    }

    handedOn.current = true;
    void finish(false).catch((error) => {
      console.error('Background task failed in app/app/onboarding/musclog-api.tsx:', error);
    });
  }, [aiSettingsOpened, aiSettingsOpen, isAiConfigured, finish]);

  const handleContinue = () => {
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (selected) {
      case 'premium':
        if (premium.useHostedAi) {
          void finish(false).catch((error) => {
            console.error('Background task failed in app/app/onboarding/musclog-api.tsx:', error);
          });
        } else {
          setPremiumRequested(true);
        }

        return;
      case 'free':
        void finish(true).catch((error) => {
          console.error('Background task failed in app/app/onboarding/musclog-api.tsx:', error);
        });

        return;
      default:
        void finish(false).catch((error) => {
          console.error('Background task failed in app/app/onboarding/musclog-api.tsx:', error);
        });
    }
  };

  const premiumPrice = premium.priceString
    ? t('onboarding.musclogApi.options.premium.price', { price: premium.priceString })
    : t('onboarding.musclogApi.options.premium.priceUnknown');

  const choiceCards: Record<AiChoice, ChoiceCard> = {
    premium: {
      testID: 'ai-choice-premium',
      title: t('onboarding.musclogApi.options.premium.title'),
      price: premiumPrice,
      points: [
        { kind: 'plus', text: t('onboarding.musclogApi.options.premium.points.private') },
        { kind: 'plus', text: t('onboarding.musclogApi.options.premium.points.allowance') },
        { kind: 'plus', text: t('onboarding.musclogApi.options.premium.points.noSetup') },
      ],
    },
    free: {
      testID: 'ai-choice-free',
      title: t('onboarding.musclogApi.options.free.title'),
      price: t('onboarding.musclogApi.options.free.price'),
      points: [
        { kind: 'plus', text: t('onboarding.musclogApi.options.free.points.noSetup') },
        { kind: 'minus', text: t('onboarding.musclogApi.options.free.points.limit') },
        { kind: 'minus', text: t('onboarding.musclogApi.options.free.points.privacy') },
      ],
    },
    none: {
      testID: 'ai-choice-none',
      title: t('onboarding.musclogApi.options.none.title'),
      price: undefined,
      points: [
        { kind: 'plus', text: t('onboarding.musclogApi.options.none.points.works') },
        { kind: 'plus', text: t('onboarding.musclogApi.options.none.points.later') },
      ],
    },
  };

  return (
    <MasterLayout showNavigationMenu={false}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        {quickStepNum != null ? (
          <QuickSetupProgressBar current={quickStepNum} total={quickTotalNum} />
        ) : null}

        <ScrollView
          {...scrollProps}
          className="flex-1"
          contentContainerStyle={{ paddingBottom: footerHeight + 24 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-6 px-6 pt-6">
            <View className="gap-3">
              <Text
                accessibilityRole="header"
                className="font-bold"
                style={{
                  color: theme.colors.text.primary,
                  fontSize: theme.typography.fontSize['3xl'],
                  lineHeight: theme.typography.fontSize['3xl'] * 1.2,
                }}
              >
                {t('onboarding.musclogApi.heading')}
              </Text>
              <Text
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.base,
                  lineHeight: theme.typography.fontSize.base * 1.45,
                }}
              >
                {t('onboarding.musclogApi.intro')}
              </Text>
              <AiOutputNotice kind="settings" />
            </View>

            <View
              className="gap-3"
              accessibilityRole="radiogroup"
              accessibilityLabel={t('onboarding.musclogApi.choicesLabel')}
            >
              {choices.map((choice) => {
                const card = choiceCards[choice];

                return (
                  <AiChoiceCard
                    key={choice}
                    testID={card.testID}
                    title={card.title}
                    price={card.price}
                    selected={selected === choice}
                    onPress={() => setSelected(choice)}
                    disabled={isSaving}
                    points={card.points}
                  />
                );
              })}
            </View>

            {selected === 'free' ? (
              <View
                className="rounded-card p-4"
                style={{
                  backgroundColor: theme.colors.status.amber10,
                  borderWidth: 1,
                  borderColor: theme.colors.status.amber20,
                }}
              >
                <View className="mb-2 flex-row items-center gap-2">
                  <AlertTriangle size={16} color={theme.colors.status.amber} />
                  <Text
                    className="font-semibold"
                    style={{
                      color: theme.colors.status.amber,
                      fontSize: theme.typography.fontSize.sm,
                    }}
                  >
                    {t('onboarding.musclogApi.dataSharingTitle')}
                  </Text>
                </View>
                <Text
                  style={{
                    color: theme.colors.text.secondary,
                    fontSize: theme.typography.fontSize.xs,
                    lineHeight: 18,
                  }}
                >
                  {t('onboarding.musclogApi.dataSharingBody')}
                </Text>
                <Text
                  className="mt-2"
                  style={{
                    color: theme.colors.text.secondary,
                    fontSize: theme.typography.fontSize.xs,
                    lineHeight: 18,
                  }}
                >
                  {t(AI_ACCURACY_CONSENT_KEY)}
                </Text>
                <Text
                  accessibilityRole="link"
                  className="mt-2 font-semibold"
                  style={{
                    color: theme.colors.status.amber,
                    fontSize: theme.typography.fontSize.xs,
                  }}
                  onPress={() => Linking.openURL(websitePageUrl('/privacy', i18n.language))}
                >
                  {t('onboarding.musclogApi.readPrivacyPolicy')}
                </Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: scrollCueBottom(footerHeight),
          }}
        >
          {FadeIndicator}
        </View>

        <BottomButtonWrapper onHeightChange={setFooterHeight}>
          <Button
            testID="ai-choice-continue"
            label={t(CTA_KEYS[selected])}
            onPress={handleContinue}
            variant={selected === 'none' ? 'outline' : 'accent'}
            size="lg"
            width="full"
            disabled={isSaving}
            loading={isSaving}
          />
          <TextButton
            testID="ai-choice-own-key"
            label={t('onDeviceAi.useOwnKey')}
            onPress={() => {
              setAiSettingsOpened(true);
              setAiSettingsOpen(true);
            }}
          />
        </BottomButtonWrapper>

        <AISettingsModal visible={aiSettingsOpen} onClose={() => setAiSettingsOpen(false)} />
        <PremiumModal visible={premiumVisible} onClose={() => setPremiumRequested(false)} />
      </SafeAreaView>
    </MasterLayout>
  );
}
