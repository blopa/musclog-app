import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { Button } from '@/components/theme/Button';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useSettings } from '@/hooks/useSettings';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { getDecimalSeparator, parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import { showSnackbar } from '@/utils/snackbarService';
import { getCurrentTimezone } from '@/utils/timezone';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import type { VoiceAction } from '@/utils/voiceCommand/types';

export type VoiceWeighIn = Extract<VoiceAction, { kind: 'logWeight' }>;

type VoiceWeightSheetProps = {
  weighIn: VoiceWeighIn;
  onClose: (saved: boolean) => void;
};

export function VoiceWeightSheet({ weighIn, onClose }: VoiceWeightSheetProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const { units } = useSettings();
  const separator = getDecimalSeparator(locale);
  const [draft, setDraft] = useState(() =>
    weighIn.weightKg === null
      ? ''
      : new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 2 }).format(
          kgToDisplay(weighIn.weightKg, units)
        )
  );
  const [day, setDay] = useState(weighIn.day);
  const [isPickingDay, setIsPickingDay] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const value = parseStrictLocalizedNumber(draft, separator);
  const isValid = value !== null && value > 0;
  const isInvalid = draft !== '' && !isValid;

  const save = async () => {
    if (!isValid) {
      return;
    }

    setIsSaving(true);
    try {
      await UserMetricService.createMetric({
        type: 'weight',
        value: displayToKg(value, units),
        unit: 'kg',
        date: localDayStartMs(day),
        timezone: getCurrentTimezone(),
      });
      showSnackbar('success', t('voiceInput.command.weight.saved'));
      onClose(true);
    } catch (error) {
      await handleError(error, 'VoiceWeightSheet.save', {
        snackbarMessage: t('voiceInput.command.weight.saveError'),
      });
      setIsSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible
      onClose={() => onClose(false)}
      title={t('voiceInput.command.weight.title')}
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
              accessibilityLabel={t('voiceInput.command.weight.field')}
              placeholder={t('voiceInput.command.weight.field')}
              invalid={isInvalid}
              surface
            />
          </View>
          <Text className="shrink-0 text-xl font-semibold text-text-secondary">
            {t(getWeightUnitI18nKey(units))}
          </Text>
        </View>
        <DatePickerInput
          selectedDate={day}
          onPress={() => setIsPickingDay(true)}
          variant="default"
        />
      </View>
      <DatePickerModal
        visible={isPickingDay}
        onClose={() => setIsPickingDay(false)}
        selectedDate={day}
        maxDate={new Date()}
        onDateSelect={(date) => {
          setDay(date);
          setIsPickingDay(false);
        }}
      />
    </BottomPopUp>
  );
}
