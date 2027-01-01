import { ChoiceList } from 'platework/src/components/ChoiceList';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { PremiumAccount, type PremiumDialog } from '@/components/premium/PremiumAccount';
import { PremiumLegal } from '@/components/premium/PremiumLegal';
import {
  PremiumBenefitList,
  PremiumComparison,
  PremiumPaywallHero,
} from '@/components/premium/PremiumPaywall';
import { PremiumPaywallFooter } from '@/components/premium/PremiumPaywallFooter';
import { PremiumBusyOverlay, PremiumNoticeBox } from '@/components/premium/PremiumStatusLines';
import { formatRenewalDate } from '@/components/premium/PremiumUsageBar';
import { hasHostedAi, PLAN_TRAITS } from '@/constants/premiumPlans';
import { useSnackbar } from '@/context/SnackbarContext';
import { useCloudAiBlockedForAge } from '@/hooks/useCloudAiAge';
import { usePremium } from '@/hooks/usePremium';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { AI_ACCURACY_CONSENT_KEY, withAiAccuracyConsent } from '@/utils/aiConsent';
import { inBackground } from '@/utils/inBackground';
import {
  busyLineFor,
  dismissPremiumActionFailure,
  getPremiumConsentPending,
  subscribePremiumActivity,
  takePremiumConsentPending,
} from '@/utils/premium/premiumActivity';
import { DEFAULT_PLAN, type PremiumPlan } from '@/utils/premium/premiumState';

const PLANS_BY_PRICE: readonly PremiumPlan[] = ['cloud', 'iron'];

type PremiumModalProps = {
  visible: boolean;
  onClose: () => void;
  offerCloud?: boolean;
  initialPlan?: PremiumPlan;
};

export function PremiumModal({
  visible,
  onClose,
  offerCloud = false,
  initialPlan = DEFAULT_PLAN,
}: PremiumModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const premium = usePremium({ load: visible });
  const underAge = useCloudAiBlockedForAge(visible);
  const { view, busy, activity, consentNeeded, prices } = premium;
  const busyLine = busyLineFor(activity);
  const consentPending = useSyncExternalStore(
    subscribePremiumActivity,
    getPremiumConsentPending,
    getPremiumConsentPending
  );
  // One ConfirmationModal serves both questions: two siblings would hit the iOS presenter bug.
  const [dialogOpen, setDialogOpen] = useSubModalVisibility(visible);
  const [dialog, setDialog] = useState<PremiumDialog>('consent');
  const [selectedPlan, setSelectedPlan] = useSubModalState<PremiumPlan>(visible, initialPlan);
  const renewal = formatRenewalDate(view.resetsAt, i18n.resolvedLanguage ?? i18n.language);
  const isPaywall = view.phase === 'not_subscribed' || view.phase === 'revoked';
  const offered = PLANS_BY_PRICE.filter(
    (plan) => view.offers[plan] === 'subscribe' && (plan !== 'cloud' || offerCloud)
  );
  const paywallPlan = offered.includes(selectedPlan) ? selectedPlan : (offered[0] ?? DEFAULT_PLAN);
  const shownPlan = isPaywall ? paywallPlan : (view.plan ?? DEFAULT_PLAN);
  const canBuy = offered.includes(shownPlan);
  const offersBoth = offered.length > 1;
  const notice = offered.includes('cloud') && view.isIronOnlyNotice ? null : view.notice;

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

        if (!underAge && consentNeeded(true)) {
          setDialog('consent');
          setDialogOpen(true);
        }
      }),
      'PremiumModal.openPendingConsent'
    );

    return () => {
      cancelled = true;
    };
  }, [visible, consentPending, busy, underAge, consentNeeded, setDialogOpen]);

  const confirmConsent = async () => {
    await premium.recordConsent();
    await premium.setUseHostedAi(true);
  };

  const confirmReset = async () => {
    await premium.reset();
  };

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

  const title =
    offersBoth && isPaywall ? t('premium.plans.title') : t(PLAN_TRAITS[shownPlan].nameKey);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        isPaywall && (canBuy || view.canRestore) ? (
          <PremiumPaywallFooter
            premium={premium}
            plan={shownPlan}
            canBuy={canBuy}
            underAge={underAge}
          />
        ) : undefined
      }
      scrollCue={isPaywall ? 'full' : 'subtle'}
      overlay={isPaywall && busyLine ? <PremiumBusyOverlay line={busyLine} /> : undefined}
    >
      <View className="gap-6 px-5 pb-6 pt-3">
        {isPaywall && offersBoth ? (
          <View
            className="gap-3"
            accessibilityRole="radiogroup"
            accessibilityLabel={t('premium.plans.title')}
          >
            <ChoiceList
              choices={offered.map((plan) => {
                const price = prices[plan];
                const description = t(PLAN_TRAITS[plan].descriptionKey);

                return {
                  key: plan,
                  testID: `premium-plan-${plan}`,
                  title: t(PLAN_TRAITS[plan].nameKey),
                  subtitle: price
                    ? `${t('premium.price', { price })} · ${description}`
                    : description,
                  selected: shownPlan === plan,
                  disabled: busy,
                  onPress: () => setSelectedPlan(plan),
                };
              })}
            />
          </View>
        ) : null}

        {isPaywall ? (
          <PremiumPaywallHero plan={shownPlan} />
        ) : (
          <Text
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.base }}
          >
            {t(PLAN_TRAITS[shownPlan].benefitKey)}
          </Text>
        )}

        {notice ? <PremiumNoticeBox notice={notice} renewal={renewal} /> : null}

        {isPaywall ? (
          <View className="gap-8">
            <PremiumBenefitList plan={shownPlan} />
            {hasHostedAi(shownPlan) ? (
              <>
                <PremiumComparison priceString={prices.iron} />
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
        ) : (
          <PremiumAccount
            premium={premium}
            plan={shownPlan}
            underAge={underAge}
            onOpenDialog={openDialog}
          />
        )}

        <PremiumLegal plan={shownPlan} />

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
