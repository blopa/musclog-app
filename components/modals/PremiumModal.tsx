import { Button } from 'platework/src/components/Button';
import { ChoiceList } from 'platework/src/components/ChoiceList';
import { TextButton } from 'platework/src/components/TextButton';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, Text, View } from 'react-native';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import {
  PREMIUM_NOTICES,
  premiumNoticeCopy,
  type PremiumNoticeTone,
} from '@/components/premium/premiumNotices';
import {
  PremiumBenefitList,
  PremiumComparison,
  PremiumPaywallHero,
} from '@/components/premium/PremiumPaywall';
import { formatRenewalDate, PremiumUsageBar } from '@/components/premium/PremiumUsageBar';
import { AI_GATEWAY_LINKS } from '@/constants/aiGatewayLinks';
import { useSnackbar } from '@/context/SnackbarContext';
import { useCloudAiBlockedForAge } from '@/hooks/useCloudAiAge';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { usePremium } from '@/hooks/usePremium';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { MINIMUM_CLOUD_AI_AGE } from '@/utils/ageGate';
import { AI_ACCURACY_CONSENT_KEY, withAiAccuracyConsent } from '@/utils/aiConsent';
import { inBackground } from '@/utils/inBackground';
import {
  busyLineFor,
  dismissPremiumActionFailure,
  getPremiumConsentPending,
  type PremiumBusyLine,
  subscribePremiumActivity,
  takePremiumConsentPending,
} from '@/utils/premium/premiumActivity';
import {
  manageSubscriptionUrl,
  PREMIUM_PRIVACY_PATH,
  PREMIUM_TERMS_PATH,
} from '@/utils/premium/premiumLinks';
import type { PremiumPlan } from '@/utils/premium/premiumState';
import { websitePageUrl } from '@/utils/websiteUrl';

export const PREMIUM_BUSY_KEYS: Record<PremiumBusyLine, string> = {
  store: 'premium.progress.store',
  confirming: 'premium.progress.confirming',
  slow: 'premium.progress.slow',
  reset: 'premium.progress.reset',
  toggle: 'premium.progress.toggle',
};

function toneColor(tone: PremiumNoticeTone | null, theme: Theme): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (tone) {
    case 'error':
      return theme.colors.status.error;
    case 'warning':
      return theme.colors.status.warning;
    default:
      return theme.colors.text.secondary;
  }
}

type PremiumDialog = 'consent' | 'reset' | 'downgrade';

const PLAN_NAME_KEYS: Record<PremiumPlan, string> = {
  iron: 'premium.title',
  cloud: 'cloud.title',
};

const PLAN_DESCRIPTION_KEYS: Record<PremiumPlan, string> = {
  iron: 'premium.plans.ironDesc',
  cloud: 'premium.plans.cloudDesc',
};

const PLANS_BY_PRICE: readonly PremiumPlan[] = ['cloud', 'iron'];

type PremiumModalProps = {
  visible: boolean;
  onClose: () => void;
  /** Also sell Musclog Cloud on its own, where the screen is about Musclog Cloud. */
  offerCloud?: boolean;
  initialPlan?: PremiumPlan;
};

export function PremiumModal({
  visible,
  onClose,
  offerCloud = false,
  initialPlan = 'iron',
}: PremiumModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { showSnackbar } = useSnackbar();
  const premium = usePremium({ load: visible });
  const underAge = useCloudAiBlockedForAge(visible);
  const { view, busy, activity, consentNeeded } = premium;
  const busyLine = busyLineFor(activity);
  const consentPending = useSyncExternalStore(
    subscribePremiumActivity,
    getPremiumConsentPending,
    getPremiumConsentPending
  );
  const locale = i18n.resolvedLanguage ?? i18n.language;
  // One ConfirmationModal serves both questions: two siblings would hit the iOS presenter bug.
  const [dialogOpen, setDialogOpen] = useSubModalVisibility(visible);
  const [dialog, setDialog] = useState<PremiumDialog>('consent');
  const [selectedPlan, setSelectedPlan] = useSubModalState<PremiumPlan>(visible, initialPlan);
  const renewal = formatRenewalDate(view.resetsAt, locale);
  const manageUrl = manageSubscriptionUrl(Platform.OS);
  const isPaywall = view.phase === 'not_subscribed' || view.phase === 'revoked';
  const offersCloud = offerCloud && view.canSubscribeCloud;
  const offersBoth = offersCloud && view.canSubscribe;
  const paywallPlan: PremiumPlan =
    offersCloud && (selectedPlan === 'cloud' || !view.canSubscribe) ? 'cloud' : 'iron';
  const shownPlan: PremiumPlan = isPaywall ? paywallPlan : (view.plan ?? 'iron');
  const prices: Record<PremiumPlan, string | null> = {
    iron: premium.priceString,
    cloud: premium.cloudPriceString,
  };

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    return dismissPremiumActionFailure;
  }, [visible]);

  const openDialog = (next: PremiumDialog) => {
    setDialog(next);
    setDialogOpen(true);
  };

  useEffect(() => {
    if (!visible || !consentPending || busy) {
      return;
    }

    let cancelled = false;

    inBackground(
      Promise.resolve().then(() => {
        if (cancelled || !takePremiumConsentPending()) {
          return;
        }

        if (!underAge && view.plan !== 'cloud' && consentNeeded(true)) {
          setDialog('consent');
          setDialogOpen(true);
        }
      }),
      'PremiumModal.openPendingConsent'
    );

    return () => {
      cancelled = true;
    };
  }, [visible, consentPending, busy, underAge, view.plan, consentNeeded, setDialogOpen]);

  const isActing = (kind: 'subscribe' | 'restore') => activity?.kind === kind;

  const handleToggle = async (on: boolean) => {
    if (consentNeeded(on)) {
      openDialog('consent');

      return;
    }

    await premium.setUseHostedAi(on);
  };

  const confirmConsent = async () => {
    await premium.recordConsent();
    await premium.setUseHostedAi(true);
  };

  const confirmReset = async () => {
    await premium.reset();
  };

  // Not awaited: the question closes before the store's own sheet opens.
  const confirmDowngrade = () => {
    inBackground(
      premium.subscribe('cloud').then((done) => {
        if (done) {
          showSnackbar('success', t('premium.downgrade.done'));
        }
      }),
      'PremiumModal.downgrade'
    );
  };

  const notice = paywallPlan === 'cloud' && view.isIronOnlyNotice ? null : view.notice;
  const noticeTone = notice ? PREMIUM_NOTICES[notice].tone : null;
  const noticeColor = toneColor(noticeTone, theme);

  const renderNotice = () => {
    if (!notice) {
      return null;
    }

    const { key, params } = premiumNoticeCopy(notice, renewal);
    const text = params ? t(key, params) : t(key);

    return (
      <SkinBox
        nested
        className="rounded-control border-l-4 p-3"
        style={{
          borderColor: noticeColor,
          borderLeftWidth: 4,
          backgroundColor: theme.colors.background.ink10,
        }}
      >
        <Text style={{ color: noticeColor, fontSize: theme.typography.fontSize.sm }}>{text}</Text>
      </SkinBox>
    );
  };

  const renderBusyLine = () => {
    if (!busyLine) {
      return null;
    }

    return (
      <View
        className="flex-row items-center gap-3"
        role="status"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <ActivityIndicator color={theme.colors.accent.primary} />
        <Text
          className="min-w-0 flex-1"
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
        >
          {t(PREMIUM_BUSY_KEYS[busyLine])}
        </Text>
      </View>
    );
  };

  const renderBusyOverlay = () => {
    if (!busyLine) {
      return null;
    }

    return (
      <SkinBox
        className="items-center gap-3 rounded-card px-6 py-5"
        role="status"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{ backgroundColor: theme.colors.background.card }}
      >
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        <Text
          className="text-center"
          style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.sm }}
        >
          {t(PREMIUM_BUSY_KEYS[busyLine])}
        </Text>
      </SkinBox>
    );
  };

  const renderRestore = (variant: 'outline' | 'accent') => (
    <Button
      label={t('premium.restore')}
      variant={variant}
      width="full"
      disabled={busy}
      loading={busy ? isActing('restore') : undefined}
      onPress={() => {
        inBackground(premium.restore(), 'PremiumModal.premium.restore');
      }}
    />
  );

  const renderUnderAge = () => (
    <Text
      accessibilityRole="alert"
      className="text-center"
      style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
    >
      {t('common.ageGate.cloudAi', { age: MINIMUM_CLOUD_AI_AGE })}
    </Text>
  );

  /**
   * The paywall's pinned footer: the store's price, the one filled button and a quiet Restore.
   * The button names the price, so what a tap costs is never only in the small print (3.1.2(c)).
   */
  const renderPaywallFooter = () => {
    const canBuy = paywallPlan === 'cloud' ? offersCloud : view.canSubscribe;
    const price = prices[paywallPlan];

    if (!canBuy && !view.canRestore) {
      return null;
    }

    if (underAge) {
      return renderUnderAge();
    }

    let restoreAction: ReactNode = null;

    if (view.canRestore && canBuy) {
      restoreAction = (
        <TextButton
          label={t('premium.restore')}
          align="center"
          disabled={busy}
          onPress={() => {
            inBackground(premium.restore(), 'PremiumModal.premium.restore');
          }}
        />
      );
    } else if (view.canRestore) {
      restoreAction = renderRestore('accent');
    }

    return (
      <View className="gap-2">
        {canBuy ? (
          <>
            <Button
              label={price ? t('premium.paywall.cta', { price }) : t('premium.subscribe')}
              variant="accent"
              size="lg"
              width="full"
              disabled={busy}
              loading={busy ? isActing('subscribe') : undefined}
              onPress={() => {
                inBackground(premium.subscribe(paywallPlan), 'PremiumModal.premium.subscribe');
              }}
            />
            <Text
              className="text-center"
              style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
            >
              {t('premium.paywall.reassurance')}
            </Text>
          </>
        ) : null}
        {restoreAction}
      </View>
    );
  };

  const renderPlanPicker = () =>
    offersBoth ? (
      <View
        className="gap-3"
        accessibilityRole="radiogroup"
        accessibilityLabel={t('premium.plans.title')}
      >
        <ChoiceList
          choices={PLANS_BY_PRICE.map((plan) => {
            const price = prices[plan];
            const description = t(PLAN_DESCRIPTION_KEYS[plan]);

            return {
              key: plan,
              testID: `premium-plan-${plan}`,
              title: t(PLAN_NAME_KEYS[plan]),
              subtitle: price ? `${t('premium.price', { price })} · ${description}` : description,
              selected: paywallPlan === plan,
              disabled: busy,
              onPress: () => setSelectedPlan(plan),
            };
          })}
        />
      </View>
    ) : null;

  const renderUpgrade = () => {
    if (!view.canUpgrade || underAge) {
      return null;
    }

    return (
      <View className="gap-2">
        <Button
          label={
            prices.iron
              ? t('premium.upgrade.actionWithPrice', { price: prices.iron })
              : t('premium.upgrade.action')
          }
          variant="accent"
          width="full"
          disabled={busy}
          loading={busy ? isActing('subscribe') : undefined}
          onPress={() => {
            inBackground(premium.subscribe('iron'), 'PremiumModal.premium.upgrade');
          }}
        />
        <Text
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
        >
          {t('premium.upgrade.note')}
        </Text>
      </View>
    );
  };

  const renderHostedAiControls = () => (
    <>
      <ToggleInput
        items={[
          {
            key: 'use-premium-ai',
            label: t('premium.useForAi'),
            subtitle: t('premium.useForAiHint'),
            value: premium.useHostedAi,
            disabled: !((view.canUseHosted && !underAge) || premium.useHostedAi) || busy,
            onValueChange: (on: boolean) => {
              inBackground(handleToggle(on), 'PremiumModal.handleToggle');
            },
          },
        ]}
      />
      {underAge ? renderUnderAge() : null}
      {premium.useHostedAi && consentNeeded(true) ? (
        <Button
          label={t('premium.consent.review')}
          variant="outline"
          width="full"
          disabled={busy}
          onPress={() => openDialog('consent')}
        />
      ) : null}
    </>
  );

  const renderUsable = () => (
    <View className="gap-4">
      {view.showUsage && view.usedPct !== null ? (
        <PremiumUsageBar usedPct={view.usedPct} resetsAt={view.resetsAt} />
      ) : null}
      {view.devices ? (
        <Text
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
        >
          {t('premium.devices', {
            count: formatInteger(view.devices.count),
            max: formatInteger(view.devices.max),
          })}
        </Text>
      ) : null}
      {renderBusyLine()}
      {shownPlan === 'cloud' ? renderUpgrade() : renderHostedAiControls()}
      {manageUrl ? (
        <Button
          label={t('premium.manage')}
          variant="outline"
          width="full"
          onPress={() => {
            Linking.openURL(manageUrl).catch(() => undefined);
          }}
        />
      ) : null}
      {view.canDowngrade ? (
        <TextButton
          label={t('premium.downgrade.action')}
          disabled={busy}
          onPress={() => openDialog('downgrade')}
        />
      ) : null}
      <TextButton
        label={t('premium.reset')}
        tone="danger"
        disabled={busy}
        onPress={() => openDialog('reset')}
      />
    </View>
  );

  const renderPhase = () => {
    switch (view.phase) {
      case 'loading':
        return (
          <View className="flex-row items-center gap-3">
            <ActivityIndicator color={theme.colors.accent.primary} />
            <Text
              style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
            >
              {t('premium.loading')}
            </Text>
          </View>
        );
      case 'not_subscribed':
      case 'revoked':
        return (
          <View className="gap-8">
            <PremiumBenefitList plan={paywallPlan} />
            {paywallPlan === 'iron' ? (
              <>
                <PremiumComparison priceString={premium.priceString} />
                <Text
                  style={{
                    color: theme.colors.text.secondary,
                    fontSize: theme.typography.fontSize.sm,
                  }}
                >
                  {t('premium.paywall.accuracy')}
                </Text>
              </>
            ) : null}
          </View>
        );
      case 'active':
      case 'exhausted':
        return renderUsable();
      case 'removed':
        return (
          <View className="gap-4">
            {renderBusyLine()}
            {view.canRestore && !underAge ? renderRestore('accent') : null}
            {underAge ? renderUnderAge() : null}
          </View>
        );
      default:
        return null;
    }
  };

  const dialogCopies = {
    consent: () => ({
      title: t('premium.consent.title'),
      message: withAiAccuracyConsent(t('premium.consent.body'), t(AI_ACCURACY_CONSENT_KEY)),
      confirm: t('premium.consent.confirm'),
      cancel: t('premium.consent.cancel'),
      onConfirm: confirmConsent,
      variant: 'primary' as const,
    }),
    reset: () => ({
      title: t('premium.resetTitle'),
      message: t('premium.resetBody'),
      confirm: t('premium.resetConfirm'),
      cancel: t('common.cancel'),
      onConfirm: confirmReset,
      variant: 'destructive' as const,
    }),
    downgrade: () => ({
      title: t('premium.downgrade.title'),
      message: prices.cloud
        ? t('premium.downgrade.body', { price: prices.cloud })
        : t('premium.downgrade.bodyNoPrice'),
      confirm: t('premium.downgrade.confirm'),
      cancel: t('common.cancel'),
      onConfirm: confirmDowngrade,
      variant: 'primary' as const,
    }),
  } satisfies Record<PremiumDialog, () => unknown>;
  const dialogCopy = dialogCopies[dialog]();

  const title = offersBoth && isPaywall ? t('premium.plans.title') : t(PLAN_NAME_KEYS[shownPlan]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={title}
      footer={isPaywall ? renderPaywallFooter() : undefined}
      scrollCue={isPaywall ? 'full' : 'subtle'}
      overlay={isPaywall ? renderBusyOverlay() : undefined}
    >
      <View className="gap-6 px-5 pb-6 pt-3">
        {isPaywall ? (
          <>
            {renderPlanPicker()}
            <PremiumPaywallHero plan={paywallPlan} />
          </>
        ) : (
          <Text
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.base }}
          >
            {t(shownPlan === 'cloud' ? 'premium.cloudPlan.benefit' : 'premium.benefit')}
          </Text>
        )}

        {renderNotice()}

        {renderPhase()}

        <View className="gap-2">
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
          >
            {t('premium.renewalDisclosure', { plan: t(PLAN_NAME_KEYS[shownPlan]) })}
          </Text>
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
          >
            {t(shownPlan === 'cloud' ? 'premium.cloudPaywall.devicesNote' : 'premium.devicesNote')}
          </Text>
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
          >
            {t('premium.platformsNote')}
          </Text>
          <View className="flex-row flex-wrap gap-4">
            <TextButton
              label={t('premium.terms')}
              onPress={() => {
                Linking.openURL(websitePageUrl(PREMIUM_TERMS_PATH, locale)).catch(() => undefined);
              }}
            />
            <TextButton
              label={t('premium.privacy')}
              onPress={() => {
                Linking.openURL(websitePageUrl(PREMIUM_PRIVACY_PATH, locale)).catch(
                  () => undefined
                );
              }}
            />
          </View>
          {shownPlan === 'iron' ? (
            <>
              <Text
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {t('common.aiGateways.intro')}
              </Text>
              <View className="flex-row flex-wrap gap-4">
                {AI_GATEWAY_LINKS.map((link) => (
                  <TextButton
                    key={link.id}
                    label={t(link.labelKey)}
                    onPress={() => {
                      Linking.openURL(link.url).catch(() => undefined);
                    }}
                  />
                ))}
              </View>
            </>
          ) : null}
        </View>

        <ConfirmationModal
          visible={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onConfirm={dialogCopy.onConfirm}
          title={dialogCopy.title}
          message={dialogCopy.message}
          confirmLabel={dialogCopy.confirm}
          cancelLabel={dialogCopy.cancel}
          variant={dialogCopy.variant}
          scrollable
        />
      </View>
    </FullScreenModal>
  );
}
