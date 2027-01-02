import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, Text, View } from 'react-native';

import {
  PremiumBusyRow,
  PremiumRestoreButton,
  PremiumUnderAge,
} from '@/components/premium/PremiumStatusLines';
import { PremiumUsageBar } from '@/components/premium/PremiumUsageBar';
import { hasHostedAi } from '@/constants/premiumPlans';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { UsePremium } from '@/hooks/usePremium';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';
import { busyLineFor } from '@/utils/premium/premiumActivity';
import { manageSubscriptionUrl } from '@/utils/premium/premiumLinks';
import type { PremiumPlan } from '@/utils/premium/premiumState';

export type PremiumDialog = 'consent' | 'reset' | 'downgrade';

type PremiumAccountProps = {
  premium: UsePremium;
  plan: PremiumPlan;
  underAge: boolean;
  onOpenDialog: (dialog: PremiumDialog) => void;
};

function PremiumUpgrade({ premium }: { premium: UsePremium }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const price = premium.prices.iron;

  return (
    <View className="gap-2">
      <Button
        label={
          price ? t('premium.upgrade.actionWithPrice', { price }) : t('premium.upgrade.action')
        }
        variant="accent"
        width="full"
        disabled={premium.busy}
        loading={premium.busy ? premium.activity?.kind === 'subscribe' : undefined}
        onPress={() => {
          inBackground(premium.subscribe('iron'), 'PremiumModal.premium.upgrade');
        }}
      />
      <Text style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}>
        {t('premium.upgrade.note')}
      </Text>
    </View>
  );
}

function PremiumHostedAi({ premium, underAge, onOpenDialog }: Omit<PremiumAccountProps, 'plan'>) {
  const { t } = useTranslation();
  const { view, busy, useHostedAi, consentNeeded } = premium;

  const handleToggle = async (on: boolean) => {
    if (consentNeeded(on)) {
      onOpenDialog('consent');

      return;
    }

    await premium.setUseHostedAi(on);
  };

  return (
    <>
      <ToggleInput
        items={[
          {
            key: 'use-premium-ai',
            label: t('premium.useForAi'),
            subtitle: t('premium.useForAiHint'),
            value: useHostedAi,
            disabled: !((view.canUseHosted && !underAge) || useHostedAi) || busy,
            onValueChange: (on: boolean) => {
              inBackground(handleToggle(on), 'PremiumModal.handleToggle');
            },
          },
        ]}
      />
      {underAge ? <PremiumUnderAge /> : null}
      {useHostedAi && consentNeeded(true) ? (
        <Button
          label={t('premium.consent.review')}
          variant="outline"
          width="full"
          disabled={busy}
          onPress={() => onOpenDialog('consent')}
        />
      ) : null}
    </>
  );
}

function PremiumControls({ premium, plan, underAge, onOpenDialog }: PremiumAccountProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { view, busy } = premium;
  const busyLine = busyLineFor(premium.activity);
  const manageUrl = manageSubscriptionUrl(Platform.OS);
  const usesAi = hasHostedAi(plan);
  const canUpgrade = !usesAi && !underAge && view.offers.iron === 'change';

  return (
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
      {busyLine ? <PremiumBusyRow line={busyLine} /> : null}
      {usesAi ? (
        <PremiumHostedAi premium={premium} underAge={underAge} onOpenDialog={onOpenDialog} />
      ) : null}
      {canUpgrade ? <PremiumUpgrade premium={premium} /> : null}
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
      {view.offers.cloud === 'change' ? (
        <TextButton
          label={t('premium.downgrade.action')}
          disabled={busy}
          onPress={() => onOpenDialog('downgrade')}
        />
      ) : null}
      <TextButton
        label={t('premium.reset')}
        tone="danger"
        disabled={busy}
        onPress={() => onOpenDialog('reset')}
      />
    </View>
  );
}

export function PremiumAccount(props: PremiumAccountProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { premium, underAge } = props;
  const { view } = premium;
  const busyLine = busyLineFor(premium.activity);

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
    case 'active':
    case 'exhausted':
      return <PremiumControls {...props} />;
    case 'removed':
      return (
        <View className="gap-4">
          {busyLine ? <PremiumBusyRow line={busyLine} /> : null}
          {view.canRestore && !underAge ? <PremiumRestoreButton premium={premium} /> : null}
          {underAge ? <PremiumUnderAge /> : null}
        </View>
      );
    case 'not_subscribed':
    case 'revoked':
      return null;
  }
}
