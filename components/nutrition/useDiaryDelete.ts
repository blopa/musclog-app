import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';

import { DIARY_SCOPE_COPY, type DiaryActionTarget } from './diaryActions';

type UseDiaryDeleteParams = {
  onDeleted: () => void;
  refresh: () => Promise<unknown>;
};

export function useDiaryDelete({ onDeleted, refresh }: UseDiaryDeleteParams) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const isDeleting = useRef(false);

  const reload = async () => {
    try {
      await refresh();
    } catch (error) {
      await handleError(error, 'food.diary.refresh', {
        snackbarMessage: t('food.errors.refreshFailed'),
      });
    }
  };

  const restore = async (
    logs: Parameters<typeof NutritionService.restoreNutritionLogsBatch>[0]
  ) => {
    try {
      await NutritionService.restoreNutritionLogsBatch(logs);
    } catch (error) {
      await handleError(error, 'food.diary.undoDelete', {
        snackbarMessage: t('snackbar.undoFailed'),
      });
      return;
    }

    await reload();
  };

  return async (target: DiaryActionTarget) => {
    if (isDeleting.current) {
      return;
    }

    isDeleting.current = true;
    try {
      const logs = target.selection.entries.map((entry) => entry.log);
      const { successKey, errorKey, params } = DIARY_SCOPE_COPY[target.scope].delete;
      try {
        await NutritionService.deleteNutritionLogsBatch(logs);
      } catch (error) {
        await handleError(error, 'food.diary.delete', { snackbarMessage: t(errorKey) });
        return;
      }

      onDeleted();
      showSnackbar(
        'success',
        t(successKey, { count: target.selection.itemCount, ...params(target) }),
        {
          action: t('snackbar.undo'),
          onAction: () => {
            void restore(logs);
          },
        }
      );
      await reload();
    } finally {
      isDeleting.current = false;
    }
  };
}
