import { localeForLanguage, localizedPath } from '@/components/website/localeRoutes';

const SITE_ORIGIN = 'https://musclog.app';

export function websitePageUrl(path: string, language: string | undefined): string {
  return `${SITE_ORIGIN}${localizedPath(path, localeForLanguage(language).prefix)}`;
}
