import fs from 'fs';
import path from 'path';
import { SKINS } from 'platework/theme/skin';

import {
  siteBackgroundCss,
  siteBackgroundDefaults,
  siteBackgroundStroke,
} from '@/components/website/siteBackground';
import { THEMES } from '@/theme';
import { defaultBackgroundFor, THEME_IDS } from '@/theme.registry';
import {
  WEB_DISPLAY_FONT_PATHS,
  webDisplayFontCss,
  webDisplayFontPreloads,
} from '@/utils/webDisplayFont';

const STROKES = ['grainInk', 'grainTint', 'line', 'outline', 'curve', 'dots'] as const;
const root = path.resolve(__dirname, '../../..');
const LIBRARY_FONT = require.resolve('platework/assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf');

describe('siteBackgroundCss', () => {
  const css = siteBackgroundCss();

  it.each([...THEME_IDS])('declares every variable of %s with the theme skin values', (themeId) => {
    const rule = css
      .split('\n')
      .find((line) => line.startsWith(`html[data-theme-id="${themeId}"]{`));
    const { background, backgroundStrength } = THEMES[themeId].skin;

    expect(rule).toBeDefined();
    expect(rule).toContain(`--site-bg-strength:${backgroundStrength};`);
    for (const stroke of STROKES) {
      expect(rule).toContain(`--site-bg-${stroke}:${background[stroke]};`);
      expect(rule).toContain(`--site-bg-${stroke}-opacity:${background[`${stroke}Opacity`]}`);
    }
  });

  it('hides the layer until the page is marked as having a background', () => {
    expect(css).toContain('.site-background{display:none');
    expect(css).toContain('html[data-background="on"] .site-background{display:block}');
  });

  it('points a stroke at its variables', () => {
    expect(siteBackgroundStroke('dots')).toEqual({
      stroke: 'var(--site-bg-dots)',
      strokeOpacity: 'var(--site-bg-dots-opacity)',
    });
  });
});

describe('siteBackgroundDefaults', () => {
  it('matches the registry default of every theme', () => {
    const defaults = siteBackgroundDefaults();

    expect(Object.keys(defaults).sort()).toEqual([...THEME_IDS].sort());
    for (const themeId of THEME_IDS) {
      expect(defaults[themeId]).toBe(defaultBackgroundFor(themeId));
    }
  });
});

describe('web display fonts', () => {
  it('declares the Rubik display face under the app base', () => {
    const css = webDisplayFontCss('/base');

    expect(css).toContain('@font-face{font-family:"Rubik_800ExtraBold_Italic"');
    expect(css).toContain('url("/base/fonts/');
  });

  it('serves a byte-identical public copy of every display font', () => {
    const families = Object.values(SKINS).flatMap((skin) =>
      skin.displayFont ? [skin.displayFont.family] : []
    );

    expect(families.length).toBeGreaterThan(0);
    for (const family of families) {
      const served = WEB_DISPLAY_FONT_PATHS[family];
      expect(served).toBeDefined();
      const publicFile = path.join(root, 'public', served);
      expect(fs.existsSync(publicFile)).toBe(true);
      expect(fs.readFileSync(publicFile).equals(fs.readFileSync(LIBRARY_FONT))).toBe(true);
    }
  });

  it('preloads the font for exactly the skins that draw a display font', () => {
    const preloads = webDisplayFontPreloads();

    expect(Object.keys(preloads).sort()).toEqual(
      Object.entries(SKINS)
        .filter(([, skin]) => skin.displayFont)
        .map(([skinId]) => skinId)
        .sort()
    );
    expect(preloads.flat).toBeUndefined();
    expect(preloads.memphis).toHaveLength(1);
  });
});
