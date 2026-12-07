import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';
import { showUndoSnackbar } from '@/utils/undoSnackbar';

import { DIARY_SCOPE_COPY, type DiaryActionTarget } from './diaryActions';

type UseDiaryDeleteParams = {
  onDeleted: () => void;
  refresh: () => Promise<unknown>;
};

export function useDiaryDelete({ onDeleted, refresh }: UseDiaryDeleteParams) {
  const { t } = useTranslation();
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
      showUndoSnackbar({
        message: t(successKey, { count: target.selection.itemCount, ...params(target) }),
        undo: async () => {
          await NutritionService.restoreNutritionLogsBatch(logs);
          await reload();
        },
        context: 'food.diary.undoDelete',
      });
      await reload();
    } finally {
      isDeleting.current = false;
    }
  };
}
