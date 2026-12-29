import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { useComebackState } from '@/hooks/useComebackState';

export function ComebackSummaryLine() {
  const { t } = useTranslation();
  const { phase, week, rampWeeks, isLoading } = useComebackState();
  if (isLoading || (phase !== 'ramp' && phase !== 'graduated')) {
    return null;
  }

  return (
    <SkinBox
      className="rounded-control border border-border-light bg-bg-card p-3"
      testID="comeback-summary-line"
    >
      <Text className="text-sm font-semibold text-text-primary">
        {phase === 'graduated'
          ? t('comeback.summary.graduated')
          : t('comeback.summary.week', { week, total: rampWeeks })}
      </Text>
    </SkinBox>
  );
}
