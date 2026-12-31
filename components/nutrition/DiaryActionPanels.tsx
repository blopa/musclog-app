import { randomUUID } from 'expo-crypto';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { CombineIntoMealModal } from '@/components/modals/CombineIntoMealModal';
import { IncreasePortionSheet } from '@/components/modals/IncreasePortionSheet';
import { MoveCopyMealModal } from '@/components/modals/MoveCopyMealModal';
import { ScaleMealPortionModal } from '@/components/modals/ScaleMealPortionModal';
import { useSnackbar } from '@/context/SnackbarContext';
import { KEEP_MEAL_TYPES } from '@/database/models/mealTypeTarget';
import type { MealType } from '@/database/models/NutritionLog';
import {
  NutritionService,
  scaleMealNutritionLogsToTotalGrams,
} from '@/database/services/NutritionService';
import { useCopyPortionRows } from '@/hooks/useCopyPortionRows';
import { timeOfDayMsInTimezone } from '@/utils/calendarDate';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';
import { getTimezoneAt } from '@/utils/timezone';
import { parseTimezoneOffsetMinutes } from '@/utils/timezoneOffset';

import {
  DIARY_SCOPE_COPY,
  DIARY_TRANSFER_ERROR_KEYS,
  type DiaryActionRequest,
  type DiaryTransferMode,
} from './diaryActions';

type ConfirmTransfer = ComponentProps<typeof MoveCopyMealModal>['onConfirm'];

type DiaryActionPanelsProps = {
  request: DiaryActionRequest | null;
  selectedDate: Date;
  onClose: () => void;
  onDone: () => void;
  refresh: () => Promise<unknown>;
};

function transferPickerTime(timestamp: number, timezone?: string): Date {
  const offset =
    timezone && parseTimezoneOffsetMinutes(timezone) !== null ? timezone : getTimezoneAt(timestamp);
  // A local calendar date without a DST transition lets the picker represent any clock time.
  return new Date(2000, 0, 15, 0, 0, 0, timeOfDayMsInTimezone(timestamp, offset));
}

export function DiaryActionPanels({
  request,
  selectedDate,
  onClose,
  onDone,
  refresh,
}: DiaryActionPanelsProps) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const portionRows = useCopyPortionRows(
    request?.panel === 'copy' ? request.selection.entries : null
  );

  if (!request) {
    return null;
  }

  const { scope, panel, selection } = request;
  const { itemCount: count, totalGrams, totalNutrients } = selection;
  const logs = selection.entries.map((entry) => entry.log);
  const sourceMealType: MealType = selection.commonMealType ?? selection.mealTypes[0] ?? 'other';
  const scopeCopy = DIARY_SCOPE_COPY[scope];

  const attempt = async (context: string, errorMessage: string, write: () => Promise<unknown>) => {
    try {
      await write();
    } catch (error) {
      handleError(error, context, { snackbarMessage: errorMessage });
      throw error;
    }
  };

  const settle = async () => {
    onDone();
    try {
      await refresh();
    } catch (error) {
      handleError(error, 'food.diary.refresh', {
        snackbarMessage: t('food.errors.refreshFailed'),
      });
    }
  };

  const finish = async (message?: string) => {
    if (message) {
      showSnackbar('success', message);
    } else {
      confirmHaptic();
    }

    await settle();
  };

  const confirmTransfer =
    (mode: DiaryTransferMode): ConfirmTransfer =>
    async ({ targetDate, targetMealType: target, splitPercentage, targetTime, amounts }) => {
      await attempt(`food.diary.${mode}`, t(DIARY_TRANSFER_ERROR_KEYS[mode]), () => {
        if (mode !== 'split') {
          return NutritionService.transferNutritionLogs(
            logs,
            mode,
            targetDate,
            target,
            targetTime,
            amounts
          );
        }

        if (target === KEEP_MEAL_TYPES || splitPercentage === undefined) {
          throw new Error('A split needs one concrete meal and a percentage');
        }

        return NutritionService.splitNutritionLogsToDate(logs, targetDate, target, splitPercentage);
      });
      await finish(t(scopeCopy.transfer[mode].successKey, { count }));
    };

  const confirmScale = async (newTotalGrams: number) => {
    if (newTotalGrams < 1) {
      showSnackbar('error', t('food.actions.scaleMealPortionInvalid'));
      return;
    }

    if (totalGrams <= 0) {
      showSnackbar('error', t('food.actions.scaleMealPortionError'));
      onClose();
      return;
    }

    await attempt('food.diary.scale', t('food.actions.scaleMealPortionError'), () =>
      scaleMealNutritionLogsToTotalGrams(
        selection.entries.map((entry) => ({ log: entry.log, gramWeight: entry.gramWeight })),
        newTotalGrams
      )
    );
    await finish();
  };

  const confirmCombine = async (mealName: string, mealType: MealType) => {
    await attempt('food.diary.combine', t('food.selection.combineError'), () =>
      NutritionService.groupNutritionLogs(logs, { groupId: randomUUID(), mealName, mealType })
    );
    await finish();
  };

  switch (panel) {
    case 'copy':
    case 'move':
    case 'split': {
      const { titleKey } = scopeCopy.transfer[panel];
      const sourceTime =
        panel === 'split'
          ? undefined
          : logs
              .map((log) => transferPickerTime(log.date, log.timezone))
              .reduce<Date | undefined>(
                (earliest, time) =>
                  earliest && earliest.getTime() <= time.getTime() ? earliest : time,
                undefined
              );

      const keepEntryTimes = panel !== 'split' && logs.length > 1;

      return (
        <MoveCopyMealModal
          visible
          onClose={onClose}
          onConfirm={confirmTransfer(panel)}
          allowKeepMealTypes={selection.mealTypes.length > 1}
          mode={panel}
          title={titleKey ? t(titleKey, { count }) : undefined}
          sourceMealType={sourceMealType}
          sourceDate={selectedDate}
          sourceTime={sourceTime}
          keepEntryTimes={keepEntryTimes}
          portionRows={portionRows}
        />
      );
    }

    case 'scale':
      return (
        <ScaleMealPortionModal
          visible
          onClose={onClose}
          onConfirm={confirmScale}
          initialTotalGrams={totalGrams}
          mealNutrients={totalNutrients}
        />
      );

    case 'increase':
      return (
        <IncreasePortionSheet
          visible
          entry={selection.entries[0] ?? null}
          onClose={onClose}
          onIncreased={() => void settle()}
        />
      );

    case 'combine':
      return (
        <CombineIntoMealModal
          visible
          onClose={onClose}
          onConfirm={confirmCombine}
          initialMealType={sourceMealType}
          itemCount={count}
        />
      );
  }
}
