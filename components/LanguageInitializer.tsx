import { useEffect } from 'react';

import { isStaticExport } from '@/constants/platform';
import { useSettings } from '@/hooks/useSettings';
import i18n from '@/lang/lang';

export function LanguageInitializer() {
  const { isLoading, language } = useSettings();

  useEffect(() => {
    if (isStaticExport || isLoading) {
      return;
    }

    if (language && i18n.language !== language) {
      i18n.changeLanguage(language).catch((err) => {
        console.warn('[LanguageInitializer] Failed to change language:', err);
      });
    }
  }, [isLoading, language]);

  return null;
}
