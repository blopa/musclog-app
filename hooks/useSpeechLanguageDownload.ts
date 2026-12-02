import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import { triggerLanguageDownload } from '@/services/voiceRecognition';

export function useSpeechLanguageDownload(): () => Promise<void> {
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  return useCallback(async () => {
    const status = await triggerLanguageDownload(locale, t('voiceInput.downloadFailed'));
    if (status === 'download_success') {
      showSnackbar('success', t('voiceInput.downloadDone'));
    } else if (status === 'download_scheduled') {
      showSnackbar('success', t('voiceInput.downloadScheduled'));
    }
  }, [locale, showSnackbar, t]);
}
