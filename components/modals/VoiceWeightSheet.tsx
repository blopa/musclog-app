import { useTranslation } from 'react-i18next';

import { VoiceNumberSheet } from '@/components/modals/VoiceNumberSheet';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useSettings } from '@/hooks/useSettings';
import { bodyRangeText, isPlausibleBodyInput } from '@/utils/bodyLimits';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import type { VoiceAction } from '@/utils/voiceCommand/types';

export type VoiceWeighIn = Extract<VoiceAction, { kind: 'logWeight' }>;

type VoiceWeightSheetProps = {
  weighIn: VoiceWeighIn;
  onClose: (saved: boolean) => void;
};

export function VoiceWeightSheet({ weighIn, onClose }: VoiceWeightSheetProps) {
  const { t } = useTranslation();
  const { units } = useSettings();

  return (
    <VoiceNumberSheet
      kind="logWeight"
      day={weighIn.day}
      initial={weighIn.weightKg === null ? null : kgToDisplay(weighIn.weightKg, units)}
      fractionDigits={2}
      isAllowed={(value) => isPlausibleBodyInput('weight', value, units)}
      problemText={bodyRangeText(t, 'weight', units)}
      fieldLabel={t('voiceInput.command.weight.field')}
      unitLabel={t(getWeightUnitI18nKey(units))}
      savedMessage={t('voiceInput.command.weight.saved')}
      saveErrorMessage={t('voiceInput.command.weight.saveError')}
      errorContext="VoiceWeightSheet.save"
      save={(value, when) =>
        UserMetricService.createMetric({
          type: 'weight',
          value: displayToKg(value, units),
          unit: 'kg',
          ...when,
        })
      }
      onClose={onClose}
    />
  );
}
