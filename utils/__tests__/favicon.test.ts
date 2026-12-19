/**
 * @jest-environment jsdom
 */

import fs from 'node:fs';
import path from 'node:path';

import { THEME_IDS } from '@/constants/settings';
import { faviconHref, faviconHrefsByTheme, showFavicon } from '@/utils/favicon';

const publicDirectory = path.join(__dirname, '../../public');

function iconLinks() {
  return [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
}

describe('faviconHref', () => {
  it('points a plated theme at its plated scope icon', () => {
    expect(faviconHref('kinetic-scope', true, '')).toBe(
      '/images/favicons/icon-bg-kinetic-scope-plated.png'
    );
  });

  it('prefixes the icon with the deployment base path', () => {
    expect(faviconHref('kinetic-scope', true, '/musclog-app')).toBe(
      '/musclog-app/images/favicons/icon-bg-kinetic-scope-plated.png'
    );
  });

  it('serves the flat icon without the plated suffix', () => {
    expect(faviconHref('kinetic-scope', false, '')).not.toContain('-plated');
  });
});

describe('faviconHrefsByTheme', () => {
  const hrefs = faviconHrefsByTheme('');

  it.each(
    THEME_IDS.flatMap((themeId) => [
      [themeId, true],
      [themeId, false],
    ])
  )('names an existing file for %s (plated %s)', (themeId, plated) => {
    const href = hrefs[themeId as (typeof THEME_IDS)[number]][plated ? 'plated' : 'flat'];

    expect(fs.existsSync(path.join(publicDirectory, href))).toBe(true);
  });
});

describe('showFavicon', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it('points every existing icon link at the new href as a png', () => {
    document.head.innerHTML =
      '<link rel="icon" href="/favicon.ico"><link rel="icon" href="/other.ico" type="image/x-icon">';

    showFavicon('/images/favicons/icon-bg-kinetic-scope-plated.png');

    const links = iconLinks();
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute('href')).toBe('/images/favicons/icon-bg-kinetic-scope-plated.png');
      expect(link.type).toBe('image/png');
    }
  });

  it('creates exactly one icon link when there is none', () => {
    showFavicon('/images/favicons/icon-bg-kinetic-scope-plated.png');

    const links = iconLinks();
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/images/favicons/icon-bg-kinetic-scope-plated.png');
    expect(links[0].type).toBe('image/png');
  });
});
