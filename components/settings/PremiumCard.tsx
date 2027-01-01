import { Cloud } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useTranslation } from 'react-i18next';

import { hasHostedAi } from '@/constants/premiumPlans';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { usePremium } from '@/hooks/usePremium';
import { DEFAULT_PLAN } from '@/utils/premium/premiumState';
import type { PremiumViewModel } from '@/utils/premium/premiumUiState';

type PremiumCardProps = {
  onPress: () => void;
};

function useCardSubtitle(view: PremiumViewModel): string {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (view.phase) {
    case 'not_subscribed':
      return t('premium.card.notSubscribed');
    case 'active':
      if (!hasHostedAi(view.plan ?? DEFAULT_PLAN)) {
        return t('premium.card.cloudPlan');
      }

      if (view.usedPct !== null && view.devices) {
        return t('premium.card.active', {
          pct: formatInteger(Math.round(view.usedPct)),
          count: formatInteger(view.devices.count),
          max: formatInteger(view.devices.max),
        });
      }

      return t('premium.card.activeNoUsage');
    case 'exhausted':
      return t('premium.card.exhausted');
    case 'removed':
      return t('premium.card.removed');
    case 'revoked':
      return t('premium.card.revoked');
    default:
      return t('premium.card.checking');
  }
}

export function PremiumCard({ onPress }: PremiumCardProps) {
  const { t } = useTranslation();
  const { enabled, view } = usePremium();
  const subtitle = useCardSubtitle(view);

  if (!enabled) {
    return null;
  }

  return (
    <SettingsCard
      icon={<Cloud />}
      title={t('premium.title')}
      subtitle={subtitle}
      subtitleLines={2}
      onPress={onPress}
    />
  );
}
