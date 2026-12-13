import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { ComebackService } from '@/database/services/ComebackService';
import { useComebackState } from '@/hooks/useComebackState';
import { handleError } from '@/utils/handleError';

export function ComebackSummaryLine() {
  const { t } = useTranslation();
  const { phase, week, rampWeeks, isLoading } = useComebackState();
  const closedRef = useRef(false);

  useEffect(() => {
    if (isLoading || phase !== 'graduated' || closedRef.current) {
      return;
    }

    closedRef.current = true;
    void ComebackService.end().catch((error) => handleError(error, 'comebackSummaryLine.end'));
  }, [isLoading, phase]);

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
