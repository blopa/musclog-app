import * as Clipboard from 'expo-clipboard';
import { useCallback } from 'react';

import { useSnackbar } from '@/context/SnackbarContext';
import { systemConfirmsCopy } from '@/utils/clipboardFeedback';

export function useCopyText() {
  const { showSnackbar } = useSnackbar();

  return useCallback(
    async (text: string, confirmation: string) => {
      await Clipboard.setStringAsync(text);
      if (!systemConfirmsCopy()) {
        showSnackbar('success', confirmation);
      }
    },
    [showSnackbar]
  );
}
