import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BalanceCard } from '@/components/progress/balance/BalanceCard';
import { TrainingBalanceDetailModal } from '@/components/progress/TrainingBalanceDetailModal';
import { TrainingSummaryFlat } from '@/components/progress/TrainingBalanceFlat';
import { platedTrainingRows } from '@/components/progress/TrainingBalancePlated';
import { useSettings } from '@/hooks/useSettings';
import { useTrainingBalance } from '@/hooks/useTrainingBalance';
import { isTrainingBalanceShown } from '@/utils/balanceScores';
import { trainingRules } from '@/utils/rules/training';
import type { TrainingBalanceSummary } from '@/utils/trainingBalance/types';

export function TrainingBalanceCard() {
  const { t } = useTranslation();
  const { showTrainingBalance, trackingFocus } = useSettings();
  const enabled = isTrainingBalanceShown({ showTrainingBalance, trackingFocus });
  const { summary, excludedGroups } = useTrainingBalance({ enabled });
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!summary || summary.status === 'hidden') {
    return null;
  }

  const { title, subtitle } = heading(summary, t);
  const detailed = summary.status === 'scored' || summary.status === 'building';

  return (
    <>
      <BalanceCard
        title={title}
        subtitle={subtitle}
        details={
          detailed
            ? {
                label: t('trainingBalance.viewDetails'),
                testID: 'training-balance-details-button',
                onPress: () => setDetailsOpen(true),
              }
            : undefined
        }
        platedRows={platedTrainingRows(summary, 'card')}
      >
        <TrainingSummaryFlat summary={summary} placement="card" />
      </BalanceCard>

      {detailed ? (
        <TrainingBalanceDetailModal
          visible={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          summary={summary}
          excludedGroups={excludedGroups}
        />
      ) : null}
    </>
  );
}

function heading(
  summary: Exclude<TrainingBalanceSummary, { status: 'hidden' }>,
  t: TFunction
): { title: string; subtitle?: string } {
  switch (summary.status) {
    case 'scored':
    case 'building':
      return {
        title: t('trainingBalance.title'),
        subtitle: t('trainingBalance.weeksSubtitle', { count: summary.trainedWeeks }),
      };
    case 'activity':
      return {
        title: t('trainingBalance.activity.title'),
        subtitle: t('trainingBalance.activity.subtitle', {
          count: Math.round(trainingRules.trainingBalance.recentDays / 7),
        }),
      };
    case 'easing':
      return { title: t('trainingBalance.title') };
  }
}
