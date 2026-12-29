import { SKINS } from 'platework/theme/skin';

import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

export const WEB_DISPLAY_FONT_PATHS: Record<string, string> = {
  Rubik_800ExtraBold_Italic: '/fonts/rubik/Rubik-ExtraBoldItalic.ttf',
};

function displayFontsBySkin(): [string, string][] {
  return Object.entries(SKINS).flatMap(([skinId, skin]) =>
    skin.displayFont ? [[skinId, skin.displayFont.family] as [string, string]] : []
  );
}

export function webDisplayFontCss(base?: string): string {
  const families = new Set(displayFontsBySkin().map(([, family]) => family));
  return [...families]
    .map(
      (family) =>
        `@font-face{font-family:${JSON.stringify(family)};` +
        `src:url(${JSON.stringify(withExpoBaseUrl(WEB_DISPLAY_FONT_PATHS[family], base))}) format("truetype");` +
        'font-display:fallback}'
    )
    .join('\n');
}

export function webDisplayFontPreloads(base?: string): Record<string, string[]> {
  return Object.fromEntries(
    displayFontsBySkin().map(([skinId, family]) => [
      skinId,
      [withExpoBaseUrl(WEB_DISPLAY_FONT_PATHS[family], base)],
    ])
  );
}
