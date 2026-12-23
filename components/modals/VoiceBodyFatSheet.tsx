import { useTranslation } from 'react-i18next';

import { VoiceNumberSheet } from '@/components/modals/VoiceNumberSheet';
import { UserMetricService } from '@/database/services/UserMetricService';
import { bodyRangeText, isPlausibleBodyInput } from '@/utils/bodyLimits';
import type { VoiceAction } from '@/utils/voiceCommand/types';

export type VoiceBodyFat = Extract<VoiceAction, { kind: 'logBodyFat' }>;

type VoiceBodyFatSheetProps = {
  bodyFat: VoiceBodyFat;
  onClose: (saved: boolean) => void;
};

export function VoiceBodyFatSheet({ bodyFat, onClose }: VoiceBodyFatSheetProps) {
  const { t } = useTranslation();

  return (
    <VoiceNumberSheet
      kind="logBodyFat"
      day={bodyFat.day}
      initial={bodyFat.percentage}
      fractionDigits={20}
      isAllowed={(value) => isPlausibleBodyInput('bodyFat', value, 'metric')}
      problemText={bodyRangeText(t, 'bodyFat', 'metric')}
      fieldLabel={t('bodyMetrics.metrics.bodyFat')}
      unitLabel="%"
      savedMessage={t('voiceInput.command.bodyFat.saved')}
      saveErrorMessage={t('voiceInput.command.bodyFat.saveError')}
      errorContext="VoiceBodyFatSheet.save"
      save={(value, when) =>
        UserMetricService.createMetric({ type: 'body_fat', value, unit: '%', ...when })
      }
      onClose={onClose}
    />
  );
}
