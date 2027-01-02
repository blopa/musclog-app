import { subDays, subWeeks } from 'date-fns';
import { Button } from 'platework/src/components/Button';
import { FieldError } from 'platework/src/components/FieldError';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TouchableOpacity, View } from 'react-native';

import { PeriodEndChoice } from '@/components/cycle/PeriodEndChoice';
import { type PeriodLogMode } from '@/constants/cycle';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { useTheme } from '@/hooks/useTheme';
import { getLocalCalendarYear, localCalendarDayDate, localDayStartMs } from '@/utils/calendarDate';
import { type EndChoice, resolveEnd } from '@/utils/cycle/periodEnd';
import { periodErrorKey } from '@/utils/cycle/periodErrors';
import { PeriodRuleViolation } from '@/utils/cycle/periodRules';
import { getPastPeriodQuickDates } from '@/utils/cycleUtils';
import { handleError } from '@/utils/handleError';

import { CenteredModal } from './CenteredModal';
import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';

const TITLE_KEYS: Record<PeriodLogMode, string> = {
  end: 'cycle.periodLog.endTitle',
  past: 'cycle.periodLog.pastTitle',
  start: 'cycle.periodLog.startTitle',
};

const DESCRIPTION_KEYS: Record<PeriodLogMode, string> = {
  end: 'cycle.periodLog.endDescription',
  past: 'cycle.periodLog.pastDescription',
  start: 'cycle.periodLog.startDescription',
};

type PeriodLogModalProps = {
  visible: boolean;
  onClose: () => void;
  mode?: PeriodLogMode;
  initialDate?: Date;
};

export function PeriodLogModal({
  visible,
  onClose,
  mode = 'start',
  initialDate,
}: PeriodLogModalProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { startPeriod, endPeriod, addPastPeriod, activePeriod, config } = useMenstrualCycle();

  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    localCalendarDayDate(initialDate ?? new Date())
  );
  const [picker, setPicker] = useState<'start' | 'end' | null>(null);
  const [endChoice, setEndChoice] = useState<EndChoice>({ kind: 'unknown', date: null });
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useKeyedState<string | null>(
    () => null,
    [visible, selectedDate.getTime(), endChoice.kind, endChoice.date]
  );

  useEffect(() => {
    if (!visible) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      setSelectedDate(localCalendarDayDate(initialDate ?? new Date()));
      setPicker(null);
      setEndChoice({ kind: 'unknown', date: null });
    });

    return () => cancelAnimationFrame(frame);
  }, [visible, initialDate]);

  const titleKey = TITLE_KEYS[mode];
  const descriptionKey = DESCRIPTION_KEYS[mode];
  const today = localCalendarDayDate(new Date());
  const minDate =
    mode === 'end' && activePeriod
      ? localCalendarDayDate(new Date(activePeriod.startDate))
      : undefined;

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const dateMs = localDayStartMs(selectedDate);

      if (mode === 'end') {
        await endPeriod(dateMs);
      } else if (mode === 'past') {
        await addPastPeriod({
          startDate: dateMs,
          ...resolveEnd(endChoice, dateMs, config.fallbackPeriodDuration),
        });
      } else {
        await startPeriod(dateMs);
      }

      onClose();
    } catch (error) {
      if (error instanceof PeriodRuleViolation) {
        setSaveError(t(periodErrorKey(error)));
      } else {
        handleError(error, 'PeriodLogModal.handleSave', {
          snackbarMessage: t(periodErrorKey(error)),
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const quickDates =
    mode === 'past'
      ? getPastPeriodQuickDates(t)
      : [
          { label: t('common.yesterday'), date: localCalendarDayDate(subDays(today, 1)) },
          { label: t('common.oneWeekAgo'), date: localCalendarDayDate(subWeeks(today, 1)) },
          {
            label: t('common.weeksAgo', { count: 2 }),
            date: localCalendarDayDate(subWeeks(today, 2)),
          },
        ];

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t(titleKey)}
      scrollable
      footer={
        <View className="gap-3">
          <FieldError message={saveError} />
          <View className="flex-row gap-4">
            <Button label={t('common.cancel')} onPress={onClose} variant="outline" width="flex-1" />
            <Button
              label={t('cycle.periodLog.save')}
              onPress={handleSave}
              variant="accent"
              width="flex-1"
              loading={isSaving}
            />
          </View>
        </View>
      }
    >
      <View className="gap-4">
        <Text className="text-sm text-text-secondary">{t(descriptionKey)}</Text>

        {mode === 'end' && activePeriod ? (
          <SkinBox
            className="rounded-control px-4 py-3"
            style={{ backgroundColor: theme.colors.background.card }}
          >
            <Text className="text-xs font-semibold text-text-secondary">
              {t('cycle.periodLog.startedOn')}
            </Text>
            <Text className="mt-1 text-base font-semibold text-text-primary">
              {new Date(activePeriod.startDate).toLocaleDateString(
                i18n.resolvedLanguage ?? i18n.language,
                { weekday: 'long', month: 'long', day: 'numeric' }
              )}
            </Text>
          </SkinBox>
        ) : null}

        <DatePickerInput
          label={
            mode === 'end' ? t('cycle.periodLog.endDateLabel') : t('cycle.periodLog.startDateLabel')
          }
          selectedDate={selectedDate}
          onPress={() => setPicker('start')}
        />

        {mode === 'past' ? (
          <PeriodEndChoice
            value={endChoice}
            onChange={setEndChoice}
            usualDuration={config.fallbackPeriodDuration}
            startDate={localDayStartMs(selectedDate)}
            allowOpen={false}
            onPickDate={() => setPicker('end')}
          />
        ) : null}

        {mode !== 'end' ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              setSelectedDate(today);
            }}
            className="self-start"
          >
            <Text style={{ color: theme.colors.accent.primary }} className="text-sm">
              {t('cycle.periodLog.useToday')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <DatePickerModal
        visible={picker != null}
        onClose={() => setPicker(null)}
        selectedDate={
          picker === 'end'
            ? localCalendarDayDate(new Date(endChoice.date ?? selectedDate.getTime()))
            : selectedDate
        }
        onDateSelect={(date) => {
          if (picker === 'end') {
            setEndChoice({ kind: 'logged', date: localDayStartMs(date) });
          } else {
            setSelectedDate(localCalendarDayDate(date));
          }

          setPicker(null);
        }}
        minDate={picker === 'end' ? selectedDate : minDate}
        maxDate={today}
        maxYear={getLocalCalendarYear(new Date())}
        quickDates={quickDates}
      />
    </CenteredModal>
  );
}
