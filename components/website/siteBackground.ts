import type { SkinBackground } from 'platework/src/theme/skin';

import type { ThemeId } from '@/constants/settings';
import { THEMES } from '@/theme';
import { defaultBackgroundFor, THEME_IDS } from '@/theme.registry';

export const SITE_BACKGROUND_CLASS = 'site-background';

const STROKES = ['grainInk', 'grainTint', 'line', 'outline', 'curve', 'dots'] as const;

export type SiteBackgroundStroke = (typeof STROKES)[number];

export function siteBackgroundStroke(stroke: SiteBackgroundStroke) {
  return {
    stroke: `var(--site-bg-${stroke})`,
    strokeOpacity: `var(--site-bg-${stroke}-opacity)`,
  };
}

function themeVariables(background: SkinBackground, strength: number): string {
  return [
    `--site-bg-strength:${strength}`,
    ...STROKES.flatMap((stroke) => [
      `--site-bg-${stroke}:${background[stroke]}`,
      `--site-bg-${stroke}-opacity:${background[`${stroke}Opacity`]}`,
    ]),
  ].join(';');
}

export function siteBackgroundCss(): string {
  return [
    `.${SITE_BACKGROUND_CLASS}{display:none;opacity:var(--site-bg-strength)}`,
    `html[data-background="on"] .${SITE_BACKGROUND_CLASS}{display:block}`,
    ...(THEME_IDS as readonly ThemeId[]).map((themeId) => {
      const { background, backgroundStrength } = THEMES[themeId].skin;
      return `html[data-theme-id="${themeId}"]{${themeVariables(background, backgroundStrength)}}`;
    }),
  ].join('\n');
}

export function siteBackgroundDefaults(): Record<string, boolean> {
  return Object.fromEntries(THEME_IDS.map((themeId) => [themeId, defaultBackgroundFor(themeId)]));
}
