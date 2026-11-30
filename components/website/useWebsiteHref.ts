import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { localeForLanguage, localizedPath } from './localeRoutes';

export function useWebsiteHref(): (path: string) => string {
  const { i18n } = useTranslation();
  const { prefix } = localeForLanguage(i18n.resolvedLanguage ?? i18n.language);

  return useCallback(
    (path: string) => (/^[a-z][a-z0-9+.-]*:/i.test(path) ? path : localizedPath(path, prefix)),
    [prefix]
  );
}
