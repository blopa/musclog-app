import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { LanguageInitializer } from '@/components/LanguageInitializer';
import i18n from '@/lang/lang';

import { parsePublicPath } from './localeRoutes';

export function useWebsiteLanguage(): boolean {
  const { locale } = parsePublicPath(usePathname());

  if (locale && i18n.language !== locale.language) {
    i18n.changeLanguage(locale.language).catch((error) => {
      console.warn('[useWebsiteLanguage] Failed to change language:', error);
    });
  }

  useEffect(() => {
    if (locale) {
      document.documentElement.lang = locale.hreflang;
    }
  }, [locale]);

  return locale != null;
}

export function WebsiteLanguageInitializer() {
  const { locale } = parsePublicPath(usePathname());

  return locale ? null : <LanguageInitializer />;
}
