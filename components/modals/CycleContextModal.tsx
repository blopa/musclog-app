import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ContextFields } from '@/components/cycle/ContextFields';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { getLocalCalendarYear, localCalendarDayDate, localDayStartMs } from '@/utils/calendarDate';
import { addCalendarDays } from '@/utils/cycle/dates';
import type { ContraceptionMethod, CycleContextDto, CycleLifeStage } from '@/utils/cycle/types';
import { handleError } from '@/utils/handleError';

import { CenteredModal } from './CenteredModal';
import { ConfirmationModal } from './ConfirmationModal';
import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';

export const LOSS_QUIET_DAYS = 28;

type CycleContextModalProps = {
  visible: boolean;
  onClose: () => void;
  context?: CycleContextDto | null;
};

export function CycleContextModal({ visible, onClose, context }: CycleContextModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const { t } = useTranslation();
  const { activeContext, setContext, removeContext, updateConfig } = useMenstrualCycle();
  const [lifeStage, setLifeStage] = useState<CycleLifeStage>('regular');
  const [contraception, setContraception] = useState<ContraceptionMethod>('none');
  const [from, setFrom] = useState<Date>(() => localCalendarDayDate(new Date()));
  const [sub, setSub] = useSubModalState<'date' | 'lossQuiet' | null>(visible, null);
  const [isSaving, setIsSaving] = useState(false);
  const editing = context ?? null;

  useEffect(() => {
    if (!visible) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      const base = editing ?? activeContext;
      setLifeStage(base?.lifeStage ?? 'regular');
      setContraception(base?.contraception ?? 'none');
      setFrom(localCalendarDayDate(new Date(editing?.effectiveFrom ?? Date.now())));
    });

    return () => cancelAnimationFrame(frame);
  }, [visible, editing, activeContext]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await setContext({ effectiveFrom: localDayStartMs(from), lifeStage, contraception });
      if (lifeStage === 'pregnancy_loss' && activeContext?.lifeStage !== 'pregnancy_loss') {
        setSub('lossQuiet');
        return;
      }

      onClose();
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CycleContextModal.save', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!editing) {
      return;
    }

    try {
      await removeContext(editing.id);
      onClose();
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'CycleContextModal.remove', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t('cycle.context.title')}
      scrollable
      footer={
        <View className="flex-row gap-4">
          <Button label={t('common.cancel')} onPress={onClose} variant="outline" width="flex-1" />
          <Button
            label={t('common.save')}
            onPress={handleSave}
            variant="accent"
            width="flex-1"
            loading={isSaving}
          />
        </View>
      }
    >
      <View className="gap-5">
        <Text className="text-sm text-text-secondary">{t('cycle.context.description')}</Text>
        <DatePickerInput
          label={t('cycle.context.effectiveFrom')}
          selectedDate={from}
          onPress={() => setSub('date')}
        />
        <ContextFields
          lifeStage={lifeStage}
          contraception={contraception}
          onLifeStageChange={setLifeStage}
          onContraceptionChange={setContraception}
        />
        {contraception === 'iud_unspecified' || contraception === 'pill_unspecified' ? (
          <Text className="text-xs text-text-tertiary">{t('cycle.context.chooseSpecific')}</Text>
        ) : null}
        <Text className="text-xs text-text-tertiary">{t('cycle.context.effects')}</Text>
        {editing ? (
          <TextButton
            label={t('cycle.context.remove')}
            tone="danger"
            onPress={() => void handleRemove()}
          />
        ) : null}
      </View>

      {sub === 'lossQuiet' ? (
        <NestedModalScope closer={nested}>
          <ConfirmationModal
            visible
            onClose={() => {
              setSub(null);
              nested.closeAfterNested();
            }}
            onConfirm={async () => {
              try {
                await updateConfig({
                  reminders: { pause: { until: addCalendarDays(Date.now(), LOSS_QUIET_DAYS) } },
                });
              } catch (error) {
                // eslint-disable-next-line @typescript-eslint/no-floating-promises
                handleError(error, 'CycleContextModal.lossQuiet', {
                  snackbarMessage: t('errors.somethingWentWrong'),
                });
              }

              setSub(null);
              nested.closeAfterNested();
            }}
            title={t('cycle.context.lossQuietTitle')}
            message={t('cycle.context.lossQuietMessage')}
            confirmLabel={t('cycle.context.lossQuietConfirm')}
            cancelLabel={t('cycle.context.lossQuietKeep')}
            variant="primary"
          />
        </NestedModalScope>
      ) : (
        <DatePickerModal
          visible={sub === 'date'}
          onClose={() => setSub(null)}
          selectedDate={from}
          onDateSelect={(date) => {
            setFrom(localCalendarDayDate(date));
            setSub(null);
          }}
          maxDate={localCalendarDayDate(new Date())}
          maxYear={getLocalCalendarYear(new Date())}
        />
      )}
    </CenteredModal>
  );
}
