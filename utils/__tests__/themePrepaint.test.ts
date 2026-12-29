/**
 * @jest-environment jsdom
 */

import { themePrepaintScript } from 'platework/src/web/themePrepaint';
import { themeCssVariables } from 'platework/theme/tokens';

import { THEME_MIRROR_STORAGE_KEY } from '@/utils/themeMirror';
import { themePrepaintOptions } from '@/utils/themePrepaint';

const root = () => document.documentElement;
const icon = () => document.head.querySelector('link[rel="icon"]') as HTMLLinkElement;

function prepaint() {
  new Function(themePrepaintScript(themePrepaintOptions('')))();
}

beforeEach(() => {
  localStorage.clear();
  for (const name of ['style', 'data-theme-id', 'data-skin', 'data-background']) {
    root().removeAttribute(name);
  }

  document.head.innerHTML = '<link rel="icon" href="/favicon.ico">';
  window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia;
});

describe("Musclog's first paint", () => {
  it('draws the new-install look, its icon and its display font on a first visit', () => {
    prepaint();

    expect(root().getAttribute('data-theme-id')).toBe('kinetic-scope');
    expect(root().getAttribute('data-skin')).toBe('plated');
    expect(root().getAttribute('data-background')).toBe('on');
    expect(root().style.getPropertyValue('--c-bg-primary')).toBe(
      themeCssVariables['kinetic-scope']['--c-bg-primary']
    );
    expect(icon().getAttribute('href')).toBe('/images/favicons/icon-bg-kinetic-scope-plated.png');
    expect(document.head.querySelector('link[rel="preload"]')?.getAttribute('href')).toContain(
      '/fonts/rubik/'
    );
  });

  it.each([
    ['kinetic-retro', 'memphis', 'on'],
    ['kinetic-depth', 'flat', 'off'],
  ])('draws a stored %s theme in the %s skin', (themeId, skin, background) => {
    localStorage.setItem(THEME_MIRROR_STORAGE_KEY, JSON.stringify({ preference: themeId }));

    prepaint();

    expect(root().getAttribute('data-skin')).toBe('flat');

    localStorage.setItem(
      THEME_MIRROR_STORAGE_KEY,
      JSON.stringify({
        preference: themeId,
        themeId,
        variables: themeCssVariables[themeId],
      })
    );

    prepaint();

    expect(root().getAttribute('data-skin')).toBe(skin);
    expect(root().getAttribute('data-background')).toBe(background);
  });
});
