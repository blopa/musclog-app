import { useCallback } from 'react';
import { action } from 'storybook/actions';

import { useSnackbar } from '@/context/SnackbarContext';

export function useCopyText() {
  const { showSnackbar } = useSnackbar();
  return useCallback(
    async (_text: string, confirmation: string) => {
      action('Copy text (preview only)')();
      showSnackbar('success', confirmation);
    },
    [showSnackbar]
  );
}
