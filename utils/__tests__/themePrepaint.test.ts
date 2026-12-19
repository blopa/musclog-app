/**
 * @jest-environment jsdom
 */

import { DEFAULT_THEME_BY_MODE, skinIdOf, THEME_IDS } from '@/theme.registry';
import { themeCssVariables } from '@/theme.tokens';
import {
  NEW_VISITOR_MIRROR,
  THEME_MIRROR_STORAGE_KEY,
  type ThemeMirror,
} from '@/utils/themeMirror';
import { siteBackgroundDefaults } from '@/components/website/siteBackground';
import { faviconHrefsByTheme } from '@/utils/favicon';
import { themePrepainter } from '@/utils/themePrepaint';

const fallbacks = {
  dark: themeCssVariables[DEFAULT_THEME_BY_MODE.dark] as Record<string, string>,
  light: themeCssVariables[DEFAULT_THEME_BY_MODE.light] as Record<string, string>,
};
const fallbackIds = { dark: DEFAULT_THEME_BY_MODE.dark, light: DEFAULT_THEME_BY_MODE.light };
const skins = Object.fromEntries(THEME_IDS.map((id) => [id, skinIdOf(id)]));

const backgrounds = siteBackgroundDefaults();
const fontPreloads = { memphis: ['/fonts/x.ttf'] };

let prefersLight = false;

function prepaint() {
  themePrepainter(
    THEME_MIRROR_STORAGE_KEY,
    fallbacks,
    fallbackIds,
    skins,
    backgrounds,
    fontPreloads,
    NEW_VISITOR_MIRROR,
    faviconHrefsByTheme('')
  );
}

function painted() {
  return {
    background: document.documentElement.style.getPropertyValue('--c-bg-primary'),
    themeId: document.documentElement.getAttribute('data-theme-id'),
  };
}

function paintedSkin() {
  return document.documentElement.getAttribute('data-skin');
}

function storeMirror(mirror: ThemeMirror) {
  localStorage.setItem(THEME_MIRROR_STORAGE_KEY, JSON.stringify(mirror));
}

describe('themePrepainter', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('style');
    document.documentElement.removeAttribute('data-theme-id');
    document.documentElement.removeAttribute('data-skin');
    document.documentElement.removeAttribute('data-background');
    document.head.querySelectorAll('link[rel="preload"]').forEach((link) => link.remove());
    document.head.querySelectorAll('link[rel="icon"]').forEach((link) => link.remove());
    prefersLight = false;
    window.matchMedia = ((query: string) => ({
      matches: query === '(prefers-color-scheme: light)' && prefersLight,
    })) as unknown as typeof window.matchMedia;
  });

  it('paints the exact palette the visitor picked', () => {
    storeMirror({
      preference: 'kinetic-volt',
      themeId: 'kinetic-volt',
      variables: themeCssVariables['kinetic-volt'] as Record<string, string>,
    });

    prepaint();

    expect(painted()).toEqual({
      background: themeCssVariables['kinetic-volt']['--c-bg-primary'],
      themeId: 'kinetic-volt',
    });
  });

  it.each([
    ['kinetic-retro', 'memphis'],
    ['kinetic-scope', 'flat'],
    ['kinetic-depth', 'flat'],
    ['kinetic-volt', 'flat'],
  ] as const)('names the skin of %s before the first paint', (themeId, skin) => {
    storeMirror({
      preference: themeId,
      themeId,
      variables: themeCssVariables[themeId] as Record<string, string>,
    });

    prepaint();

    expect(paintedSkin()).toBe(skin);
  });

  it.each([
    ['kinetic-scope', 'plated'],
    ['kinetic-retro', 'flat'],
  ] as const)(
    'applies mirrored skinId (%s -> %s) before the first paint when present',
    (themeId, skinId) => {
      storeMirror({
        preference: themeId,
        themeId,
        skinId,
        variables: themeCssVariables[themeId] as Record<string, string>,
      });

      prepaint();

      expect(paintedSkin()).toBe(skinId);
    }
  );

  it('paints the new-install look on a first visit, whatever the OS scheme', () => {
    prefersLight = true;

    prepaint();

    expect(painted()).toEqual({
      background: themeCssVariables['kinetic-scope']['--c-bg-primary'],
      themeId: 'kinetic-scope',
    });
    expect(paintedSkin()).toBe('plated');
    expect(paintedBackground()).toBe('on');
  });

  it('follows the OS scheme for a system preference, not the palette recorded under it', () => {
    storeMirror({
      preference: 'system',
      themeId: DEFAULT_THEME_BY_MODE.dark,
      variables: fallbacks.dark,
    });
    prefersLight = true;

    prepaint();

    expect(painted().themeId).toBe(DEFAULT_THEME_BY_MODE.light);
    expect(painted().background).toBe(fallbacks.light['--c-bg-primary']);
  });

  it('falls back to the OS scheme while a picked theme has no recorded palette yet', () => {
    storeMirror({ preference: 'kinetic-blush' });

    prepaint();

    expect(painted().themeId).toBe(DEFAULT_THEME_BY_MODE.dark);
  });

  it('still paints a palette when storage cannot be read', () => {
    const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    try {
      prepaint();
    } finally {
      getItem.mockRestore();
    }

    expect(painted().themeId).toBe('kinetic-scope');
  });

  it('points the icon link at the plated scope icon on a first visit', () => {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.setAttribute('href', '/favicon.ico');
    document.head.appendChild(icon);

    prepaint();

    expect(icon.getAttribute('href')).toBe('/images/favicons/icon-bg-kinetic-scope-plated.png');
    expect(icon.type).toBe('image/png');
  });

  it('points the icon link at the flat icon for a stored flat theme', () => {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.setAttribute('href', '/favicon.ico');
    document.head.appendChild(icon);
    storeMirror({
      preference: 'kinetic-depth',
      themeId: 'kinetic-depth',
      variables: themeCssVariables['kinetic-depth'] as Record<string, string>,
    });

    prepaint();

    expect(paintedSkin()).toBe('flat');
    expect(icon.getAttribute('href')).toBe(faviconHrefsByTheme('')['kinetic-depth'].flat);
  });

  it('survives being serialized into a script, as app/+html.tsx inlines it', () => {
    storeMirror({
      preference: 'kinetic-shock',
      themeId: 'kinetic-shock',
      variables: themeCssVariables['kinetic-shock'] as Record<string, string>,
    });

    new Function(
      `(${themePrepainter.toString()})(${JSON.stringify(THEME_MIRROR_STORAGE_KEY)}, ${JSON.stringify(
        fallbacks
      )}, ${JSON.stringify(fallbackIds)}, ${JSON.stringify(skins)}, ${JSON.stringify(backgrounds)}, ${JSON.stringify(fontPreloads)}, ${JSON.stringify(NEW_VISITOR_MIRROR)}, ${JSON.stringify(faviconHrefsByTheme(''))});`
    )();

    expect(painted().themeId).toBe('kinetic-shock');
    expect(document.head.querySelectorAll('link[rel="preload"]')).toHaveLength(0);
  });

  function storeThemeMirror(themeId: string, extra: Partial<ThemeMirror> = {}) {
    storeMirror({
      preference: themeId,
      themeId,
      variables: themeCssVariables[themeId as 'kinetic-retro'] as Record<string, string>,
      ...extra,
    } as ThemeMirror);
  }

  function paintedBackground() {
    return document.documentElement.getAttribute('data-background');
  }

  it('marks the pattern background on for the retro theme', () => {
    storeThemeMirror('kinetic-retro');

    prepaint();

    expect(paintedBackground()).toBe('on');
  });

  it('marks the pattern background off for a flat theme', () => {
    storeThemeMirror('kinetic-depth');

    prepaint();

    expect(paintedBackground()).toBe('off');
  });

  it('lets a mirrored background choice of false turn the retro pattern off', () => {
    storeThemeMirror('kinetic-retro', { background: false });

    prepaint();

    expect(paintedBackground()).toBe('off');
  });

  it('lets a mirrored background choice of true turn the pattern on for a flat theme', () => {
    storeThemeMirror('kinetic-depth', { background: true });

    prepaint();

    expect(paintedBackground()).toBe('on');
  });

  it('preloads the display font for a memphis skin', () => {
    storeThemeMirror('kinetic-retro');

    prepaint();

    const link = document.head.querySelector('link[rel="preload"]') as HTMLLinkElement;
    expect(link.getAttribute('href')).toBe('/fonts/x.ttf');
    expect(link.crossOrigin).toBe('anonymous');
  });

  it('preloads no font for a flat skin', () => {
    storeThemeMirror('kinetic-depth');

    prepaint();

    expect(document.head.querySelectorAll('link[rel="preload"]')).toHaveLength(0);
  });
});
