import type { ThemeMirror } from '@/utils/themeMirror';

export function themePrepainter(
  storageKey: string,
  fallbacks: { dark: Record<string, string>; light: Record<string, string> },
  fallbackIds: { dark: string; light: string },
  skins: Record<string, string>,
  backgrounds: Record<string, boolean>,
  fontPreloads: Record<string, string[]>,
  firstVisit: ThemeMirror
) {
  let mirrored: ThemeMirror | null = firstVisit;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      mirrored = JSON.parse(raw) as ThemeMirror;
    }
  } catch {}

  try {
    const mode =
      typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark';
    const exact =
      mirrored && mirrored.preference !== 'system' && mirrored.variables && mirrored.themeId
        ? mirrored
        : null;
    const variables = exact ? (exact.variables as Record<string, string>) : fallbacks[mode];
    const themeId = exact ? (exact.themeId as string) : fallbackIds[mode];

    for (const name of Object.keys(variables)) {
      document.documentElement.style.setProperty(name, variables[name]);
    }

    document.documentElement.setAttribute('data-theme-id', themeId);
    const skin = (mirrored && mirrored.skinId) || skins[themeId] || 'flat';
    document.documentElement.setAttribute('data-skin', skin);
    const background =
      mirrored && typeof mirrored.background === 'boolean'
        ? mirrored.background
        : Boolean(backgrounds[themeId]);
    document.documentElement.setAttribute('data-background', background ? 'on' : 'off');

    for (const href of fontPreloads[skin] || []) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'font';
      link.crossOrigin = 'anonymous';
      link.href = href;
      document.head.appendChild(link);
    }
  } catch {}
}
