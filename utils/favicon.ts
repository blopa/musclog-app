import { THEME_IDS, type ThemeId } from '@/constants/settings';
import { themeIconFileName } from '@/constants/themeAppIcons';
import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

export function faviconHref(
  themeId: ThemeId,
  isPlated: boolean,
  base = process.env.EXPO_BASE_URL
): string {
  return withExpoBaseUrl(
    `/images/favicons/${themeIconFileName(themeId, { plated: isPlated })}`,
    base
  );
}

export function faviconHrefsByTheme(base = process.env.EXPO_BASE_URL) {
  return Object.fromEntries(
    THEME_IDS.map((themeId) => [
      themeId,
      { flat: faviconHref(themeId, false, base), plated: faviconHref(themeId, true, base) },
    ])
  ) as Record<ThemeId, { flat: string; plated: string }>;
}

export function showFavicon(href: string): void {
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
  if (links.length === 0) {
    const link = document.createElement('link');
    link.rel = 'icon';
    links.push(document.head.appendChild(link));
  }

  for (const link of links) {
    link.type = 'image/png';
    link.setAttribute('href', href);
  }
}
