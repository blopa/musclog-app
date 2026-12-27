import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import { REFUSED_PICKS } from '@/services/pickedFoodIngredient';
import type { PickedResolution } from '@/services/pickedRow';
import { handleError } from '@/utils/handleError';

export function useGuardedPick() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();

  return useCallback(
    async <T>(scope: string, resolve: () => Promise<PickedResolution<T>>): Promise<T | null> => {
      try {
        const result = await resolve();
        if (!result.ok) {
          showSnackbar('error', t(REFUSED_PICKS[result.reason]));

          return null;
        }

        return result.value;
      } catch (error) {
        handleError(error, scope, { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));

        return null;
      }
    },
    [showSnackbar, t]
  );
}
