import { X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { IconButton } from '@/components/theme/IconButton';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useSettings } from '@/hooks/useSettings';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { getDecimalSeparator, parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import { showSnackbar } from '@/utils/snackbarService';
import { getCurrentTimezone } from '@/utils/timezone';
import { cmToDisplay, displayToCm } from '@/utils/unitConversion';
import { getHeightUnit } from '@/utils/units';
import {
  VOICE_MEASUREMENT_PARTS,
  type VoiceAction,
  type VoiceMeasurementPart,
} from '@/utils/voiceCommand/types';

export type VoiceMeasurement = Extract<VoiceAction, { kind: 'logMeasurement' }>;

type VoiceMeasurementSheetProps = {
  measurement: VoiceMeasurement;
  onClose: (saved: boolean) => void;
};

const PART_LABEL_KEYS: Record<VoiceMeasurementPart, string> = {
  chest: 'bodyMetrics.metrics.chest',
  waist: 'bodyMetrics.metrics.waist',
  hips: 'bodyMetrics.metrics.hips',
  arms: 'bodyMetrics.metrics.arms',
  thighs: 'bodyMetrics.metrics.thighs',
  calves: 'bodyMetrics.metrics.calves',
  neck: 'bodyMetrics.metrics.neck',
  shoulders: 'bodyMetrics.metrics.shoulders',
};

type Row = {
  type: VoiceMeasurementPart;
  draft: string;
  readDraft: string;
  readCm: number | null;
};

export function VoiceMeasurementSheet({ measurement, onClose }: VoiceMeasurementSheetProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const { units } = useSettings();
  const separator = getDecimalSeparator(locale);
  const [rows, setRows] = useState<Row[]>(() =>
    measurement.entries.map(({ type, cm }) => {
      const draft = new Intl.NumberFormat(locale, {
        useGrouping: false,
        maximumFractionDigits: 2,
      }).format(cmToDisplay(cm, units));

      return { type, draft, readDraft: draft, readCm: cm };
    })
  );
  const [day, setDay] = useState(measurement.day);
  const [isPickingDay, setIsPickingDay] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const parsed = rows.map((row) => parseStrictLocalizedNumber(row.draft, separator));
  const isValid = rows.length > 0 && parsed.every((value) => value !== null && value > 0);
  const missing = VOICE_MEASUREMENT_PARTS.filter((part) => !rows.some((row) => row.type === part));
  const unitLabel = getHeightUnit(units);

  const edit = (type: VoiceMeasurementPart, draft: string) =>
    setRows((current) => current.map((row) => (row.type === type ? { ...row, draft } : row)));

  const remove = (type: VoiceMeasurementPart) =>
    setRows((current) => current.filter((row) => row.type !== type));

  const add = (type: VoiceMeasurementPart) =>
    setRows((current) => [...current, { type, draft: '', readDraft: '', readCm: null }]);

  const save = async () => {
    if (!isValid) {
      return;
    }

    setIsSaving(true);
    const date = localDayStartMs(day);
    const timezone = getCurrentTimezone();
    try {
      const metrics = rows.map((row, index) => ({
        type: row.type,
        value:
          row.readCm !== null && row.draft === row.readDraft
            ? row.readCm
            : displayToCm(parsed[index] ?? 0, units),
        unit: 'cm',
        date,
        timezone,
      }));
      await UserMetricService.createMetrics(metrics);

      showSnackbar('success', t('voiceInput.command.measurement.saved', { count: metrics.length }));
      onClose(true);
    } catch (error) {
      await handleError(error, 'VoiceMeasurementSheet.save', {
        snackbarMessage: t('voiceInput.command.measurement.saveError'),
      });
      setIsSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible
      onClose={() => onClose(false)}
      title={t('voiceInput.command.measurement.title')}
      footer={
        <Button
          label={t('common.save')}
          variant="accent"
          size="md"
          width="full"
          disabled={!isValid || isSaving}
          loading={isSaving}
          onPress={() => void save()}
        />
      }
    >
      <View className="gap-4">
        <Text className="text-sm text-text-secondary">
          {t(
            rows.length === 0
              ? 'voiceInput.command.measurement.empty'
              : 'voiceInput.command.measurement.hint'
          )}
        </Text>
        {rows.map((row, index) => {
          const label = t(PART_LABEL_KEYS[row.type]);

          return (
            <View key={row.type} className="flex-row flex-wrap items-center gap-3">
              <Text className="shrink-0 basis-[96px] text-base font-semibold text-text-primary">
                {label}
              </Text>
              <View className="min-w-[96px] flex-1">
                <NumericTextField
                  value={row.draft}
                  onChangeText={(draft) => edit(row.type, draft)}
                  accessibilityLabel={label}
                  placeholder={label}
                  invalid={row.draft === '' ? false : parsed[index] === null}
                  surface
                />
              </View>
              <Text className="shrink-0 text-base font-semibold text-text-secondary">
                {unitLabel}
              </Text>
              <IconButton
                icon={X}
                size="sm"
                variant="ghost"
                accessibilityLabel={t('voiceInput.command.measurement.remove', { part: label })}
                onPress={() => remove(row.type)}
              />
            </View>
          );
        })}
        {missing.length > 0 ? (
          <View className="gap-2">
            <Text className="text-sm text-text-secondary">
              {t('voiceInput.command.measurement.add')}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {missing.map((part) => (
                <Chip
                  key={part}
                  label={t(PART_LABEL_KEYS[part])}
                  role="button"
                  onPress={() => add(part)}
                />
              ))}
            </View>
          </View>
        ) : null}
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
