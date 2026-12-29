import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BalanceCard } from '@/components/progress/balance/BalanceCard';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import { DietSummaryFlat } from '@/components/progress/DietBalanceFlat';
import { platedDietSummaryRows } from '@/components/progress/DietBalancePlated';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { isDietBalanceShown } from '@/utils/balanceScores';

export function DietBalanceCard() {
  const { t } = useTranslation();
  const { showDietBalance, trackingFocus } = useSettings();
  const hidesIntake = useHidesIntake();
  const enabled = isDietBalanceShown({
    showDietBalance,
    trackingFocus,
    isIntakeHidden: hidesIntake,
  });
  const { comparison, isLoading } = useDietQuality({ enabled });
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!enabled || isLoading || !comparison) {
    return null;
  }

  return (
    <>
      <BalanceCard
        title={t('dietBalance.title')}
        subtitle={t('dietBalance.lastSevenDays')}
        details={{
          label: t('dietBalance.viewDetails'),
          testID: 'diet-balance-details-button',
          onPress: () => setDetailsOpen(true),
        }}
        platedRows={platedDietSummaryRows(comparison.current, comparison.trend, 'card')}
      >
        <DietSummaryFlat summary={comparison.current} trend={comparison.trend} placement="card" />
      </BalanceCard>

      <DietBalanceDetailModal
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        comparison={comparison}
      />
    </>
  );
}
