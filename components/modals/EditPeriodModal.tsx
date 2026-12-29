import { Button } from 'platework/src/components/Button';
import { FieldError } from 'platework/src/components/FieldError';
import { TextButton } from 'platework/src/components/TextButton';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PeriodEndChoice } from '@/components/cycle/PeriodEndChoice';
import { useSnackbar } from '@/context/SnackbarContext';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { getLocalCalendarYear, localCalendarDayDate, localDayStartMs } from '@/utils/calendarDate';
import { type EndChoice, endChoiceOf, resolveEnd } from '@/utils/cycle/periodEnd';
import { periodErrorKey } from '@/utils/cycle/periodErrors';
import { PeriodRuleViolation } from '@/utils/cycle/periodRules';
import type { CyclePeriodDto } from '@/utils/cycle/types';
import { handleError } from '@/utils/handleError';

import { CenteredModal } from './CenteredModal';
import { ConfirmationModal } from './ConfirmationModal';
import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';

type EditPeriodModalProps = {
  visible: boolean;
  onClose: () => void;
  period: CyclePeriodDto | null;
  isLatest: boolean;
};

export function EditPeriodModal({ visible, onClose, period, isLatest }: EditPeriodModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { updatePeriod, removePeriod, restorePeriod, config } = useMenstrualCycle();
  const periodKey = [visible, period?.id, period?.startDate, period?.endDate, period?.endKind];
  // Seed the editable dates together with the selected period, not on the
  // next frame: the user can already save or edit as soon as the sheet opens.
  const [startDate, setStartDate] = useKeyedState<Date>(
    () => localCalendarDayDate(period ? new Date(period.startDate) : new Date()),
    periodKey
  );
  const [endChoice, setEndChoice] = useKeyedState<EndChoice>(
    () => (period ? endChoiceOf(period) : { kind: 'unknown', date: null }),
    periodKey
  );
  const [picker, setPicker] = useSubModalState<'start' | 'end' | null>(visible, null);
  const [confirmDelete, setConfirmDelete] = useSubModalVisibility(visible);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useKeyedState<string | null>(
    () => null,
    [visible, period?.id, startDate.getTime(), endChoice.kind, endChoice.date]
  );

  if (!period) {
    return null;
  }

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const start = localDayStartMs(startDate);
      await updatePeriod(period.id, {
        startDate: start,
        ...resolveEnd(endChoice, start, config.fallbackPeriodDuration),
      });
      onClose();
    } catch (error) {
      if (error instanceof PeriodRuleViolation) {
        setSaveError(t(periodErrorKey(error)));
      } else {
        handleError(error, 'EditPeriodModal.save', {
          snackbarMessage: t(periodErrorKey(error)),
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await removePeriod(period.id);
      setConfirmDelete(false);
      nested.closeAfterNested();
      showSnackbar('success', t('cycle.edit.deleted'), {
        action: t('cycle.edit.undo'),
        duration: 8000,
        onAction: () => {
          void restorePeriod(period.id).catch((error) =>
            handleError(error, 'EditPeriodModal.undo', {
              snackbarMessage: t(periodErrorKey(error)),
            })
          );
        },
      });
    } catch (error) {
      handleError(error, 'EditPeriodModal.delete', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const pickerDate =
    picker === 'end'
      ? localCalendarDayDate(new Date(endChoice.date ?? startDate.getTime()))
      : startDate;

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t('cycle.edit.title')}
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
      <View className="gap-5">
        <DatePickerInput
          label={t('cycle.periodLog.startDateLabel')}
          selectedDate={startDate}
          onPress={() => setPicker('start')}
        />
        <PeriodEndChoice
          value={endChoice}
          onChange={setEndChoice}
          usualDuration={config.fallbackPeriodDuration}
          startDate={localDayStartMs(startDate)}
          allowOpen={isLatest}
          onPickDate={() => setPicker('end')}
        />
        <Text className="text-xs text-text-tertiary">{t('cycle.edit.recalculates')}</Text>
        <TextButton
          label={t('cycle.edit.delete')}
          tone="danger"
          onPress={() => setConfirmDelete(true)}
        />
      </View>

      <DatePickerModal
        visible={picker != null}
        onClose={() => setPicker(null)}
        selectedDate={pickerDate}
        onDateSelect={(date) => {
          if (picker === 'end') {
            setEndChoice({ kind: 'logged', date: localDayStartMs(date) });
          } else {
            setStartDate(localCalendarDayDate(date));
          }

          setPicker(null);
        }}
        minDate={picker === 'end' ? startDate : undefined}
        maxDate={localCalendarDayDate(new Date())}
        maxYear={getLocalCalendarYear(new Date())}
      />

      <NestedModalScope closer={nested}>
        <ConfirmationModal
          visible={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={handleDelete}
          title={t('cycle.edit.deleteTitle')}
          message={t('cycle.edit.deleteMessage')}
          confirmLabel={t('cycle.edit.delete')}
          variant="destructive"
        />
      </NestedModalScope>
    </CenteredModal>
  );
}
