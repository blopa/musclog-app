import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { VoiceDayField } from '@/components/modals/VoiceDayField';
import { Button } from '@/components/theme/Button';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { UserMetricService } from '@/database/services/UserMetricService';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { getDecimalSeparator, parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import { showSnackbar } from '@/utils/snackbarService';
import { getCurrentTimezone } from '@/utils/timezone';
import type { VoiceAction } from '@/utils/voiceCommand/types';

export type VoiceBodyFat = Extract<VoiceAction, { kind: 'logBodyFat' }>;

type VoiceBodyFatSheetProps = {
  bodyFat: VoiceBodyFat;
  onClose: (saved: boolean) => void;
};

export function VoiceBodyFatSheet({ bodyFat, onClose }: VoiceBodyFatSheetProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const separator = getDecimalSeparator(locale);
  const [draft, setDraft] = useState(() =>
    bodyFat.percentage === null
      ? ''
      : new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }).format(
          bodyFat.percentage
        )
  );
  const [day, setDay] = useState(bodyFat.day);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const value = parseStrictLocalizedNumber(draft, separator);
  const isValid = value !== null && value > 0 && value <= 100;
  const isInvalid = draft !== '' && !isValid;

  const save = async () => {
    if (!isValid || savingRef.current) {
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      await UserMetricService.createMetric({
        type: 'body_fat',
        value,
        unit: '%',
        date: localDayStartMs(day),
        timezone: getCurrentTimezone(),
      });
      showSnackbar('success', t('voiceInput.command.bodyFat.saved'));
      onClose(true);
    } catch (error) {
      await handleError(error, 'VoiceBodyFatSheet.save', {
        snackbarMessage: t('voiceInput.command.bodyFat.saveError'),
      });
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible
      onClose={() => onClose(false)}
      title={t('voiceInput.command.bodyFat.title')}
      footer={
        <Button
          label={t('common.save')}
          variant="gradientCta"
          size="md"
          width="full"
          disabled={!isValid || isSaving}
          loading={isSaving}
          onPress={() => void save()}
        />
      }
    >
      <View className="gap-4">
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <NumericTextField
              size="hero"
              value={draft}
              onChangeText={setDraft}
              accessibilityLabel={t('bodyMetrics.metrics.bodyFat')}
              placeholder={t('bodyMetrics.metrics.bodyFat')}
              invalid={isInvalid}
              surface
            />
          </View>
          <Text className="shrink-0 text-xl font-semibold text-text-secondary">%</Text>
        </View>
        <VoiceDayField day={day} onChange={setDay} />
      </View>
    </BottomPopUp>
  );
}
