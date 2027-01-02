import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PremiumRestoreButton, PremiumUnderAge } from '@/components/premium/PremiumStatusLines';
import type { UsePremium } from '@/hooks/usePremium';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';
import type { PremiumPlan } from '@/utils/premium/premiumState';

type PremiumPaywallFooterProps = {
  premium: UsePremium;
  plan: PremiumPlan;
  canBuy: boolean;
  underAge: boolean;
};

export function PremiumPaywallFooter({
  premium,
  plan,
  canBuy,
  underAge,
}: PremiumPaywallFooterProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { view, busy } = premium;
  const price = premium.prices[plan];

  if (underAge) {
    return <PremiumUnderAge />;
  }

  if (!canBuy) {
    return <PremiumRestoreButton premium={premium} />;
  }

  // App Store guideline 3.1.2(c): what a tap costs is on the button, not only in the small print.
  return (
    <View className="gap-2">
      <Button
        label={price ? t('premium.paywall.cta', { price }) : t('premium.subscribe')}
        variant="accent"
        size="lg"
        width="full"
        disabled={busy}
        loading={busy ? premium.activity?.kind === 'subscribe' : undefined}
        onPress={() => {
          inBackground(premium.subscribe(plan), 'PremiumModal.premium.subscribe');
        }}
      />
      <Text
        className="text-center"
        style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
      >
        {t('premium.paywall.reassurance')}
      </Text>
      {view.canRestore ? (
        <TextButton
          label={t('premium.restore')}
          align="center"
          disabled={busy}
          onPress={() => {
            inBackground(premium.restore(), 'PremiumModal.premium.restore');
          }}
        />
      ) : null}
    </View>
  );
}
