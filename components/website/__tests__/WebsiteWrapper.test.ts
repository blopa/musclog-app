import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(join(__dirname, '..', 'WebsiteWrapper.web.tsx'), 'utf8');

function sliceBetween(startMarker: string, endMarker: string) {
  const start = source.indexOf(startMarker);

  expect(start).toBeGreaterThan(-1);

  const end = source.indexOf(endMarker, start);

  expect(end).toBeGreaterThan(start);

  return source.slice(start, end);
}

describe('website header navigation', () => {
  it('uses one combined preferences control in each responsive header layout', () => {
    const header = sliceBetween('export function Header()', 'export function Footer()');
    const mobileMenu = sliceBetween('export function MobileMenu()', 'export function Header()');

    expect(header.match(/<WebsitePreferences\b/g)).toHaveLength(1);
    expect(mobileMenu).toMatch(/<WebsitePreferences\s+externalTrigger=/);
    expect(source).not.toMatch(/LanguagePicker|ThemePicker|ThemeOptions/);
  });

  it('uses the full navigation only when its contents have enough room', () => {
    expect(source).toContain('<nav className="hidden items-center gap-6 lg:flex">');
    expect(source).toContain('<div className="flex items-center gap-2 lg:hidden">');
  });

  it('keeps the brand and desktop download action from wrapping', () => {
    expect(source).toContain('className="flex shrink-0 items-center gap-2"');
    expect(source).toContain(
      'className="site-key site-tone-yellow shrink-0 whitespace-nowrap px-5 py-2.5 text-sm font-bold"'
    );
  });

  it('shows the download button on phones, and the name beside it where it fits', () => {
    const mobileCluster = sliceBetween(
      '<div className="flex items-center gap-2 lg:hidden">',
      '</DownloadModal>'
    );

    expect(mobileCluster).not.toMatch(/className="(?:[^"]* )?hidden [^"]*min-h-11/);
    expect(mobileCluster).toContain('className="site-key site-tone-yellow min-h-11 shrink-0');
    expect(source).toContain(
      'className="hidden flex-col leading-tight [@media(min-width:360px)]:flex"'
    );
    expect(source).toContain("aria-label={t('appName')}");
  });

  it('keeps the primary links in the intended order', () => {
    const headerNavigation = sliceBetween(
      '<nav className="hidden items-center gap-6 lg:flex">',
      '</nav>'
    );
    const links = [...headerNavigation.matchAll(/href=\{href\('([^']+)'\)\}/g)].map(
      (match) => match[1]
    );

    expect(links).toEqual(['/blog', '/tools', '/exercises', '/progress']);
  });

  it('offers the burger menu in the header cluster that replaces the desktop nav', () => {
    const mobileCluster = sliceBetween(
      '<div className="flex items-center gap-2 lg:hidden">',
      '</div>'
    );

    expect(mobileCluster).toContain('<MobileMenu />');
  });
});

import { GITHUB_LICENSE_URL, GITHUB_REPO_URL } from '@/constants/misc';

const PROJECT_URLS: Record<string, string> = {
  GITHUB_REPO_URL,
  GITHUB_LICENSE_URL,
};
const linkOf = (token: string) => PROJECT_URLS[token] ?? token.replace(/^'|'$/g, '');

describe('website mobile menu', () => {
  const mobileMenu = sliceBetween('export function MobileMenu()', 'export function Header()');

  it('carries every important destination, so they need not live in the footer', () => {
    const links = [...mobileMenu.matchAll(/href: ('[^']+'|[A-Z_]+)/g)].map((match) =>
      linkOf(match[1])
    );

    expect(links).toEqual([
      '/#features',
      '/blog',
      '/tools',
      '/calculator',
      '/exercises',
      '/progress',
      '/guide',
      '/faq',
      '/gameboy',
      '/alternatives',
      GITHUB_REPO_URL,
    ]);
  });

  it('hides the trigger and the portalled panel above the desktop breakpoint', () => {
    expect(mobileMenu).toContain(
      'className="site-key inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border transition-colors hover:border-ink/20 hover:bg-ink/10 lg:hidden"'
    );
    expect(mobileMenu).toContain('<div className="fixed inset-0 top-16 z-[140] lg:hidden">');
  });

  it('does not use inline link styling for mobile rows', () => {
    expect(mobileMenu).toContain('flex min-h-12 w-full items-center');
    expect(mobileMenu).not.toContain('site-link rounded-control');
    expect(mobileMenu).toContain('overflow-y-auto overscroll-contain');
  });

  it('announces its state and the panel it controls', () => {
    expect(mobileMenu).toContain('aria-expanded={isOpen}');
    expect(mobileMenu).toContain('aria-controls={MOBILE_MENU_ID}');
    expect(mobileMenu).toContain("aria-label={isOpen ? t('closeMenu') : t('openMenu')}");
  });

  it('restores the previous body overflow rather than clearing it outright', () => {
    expect(mobileMenu).toContain('const previousBodyOverflow = document.body.style.overflow;');
    expect(mobileMenu).toContain('document.body.style.overflow = previousBodyOverflow;');
  });

  it('closes on escape, on a backdrop press, and when a destination is chosen', () => {
    expect(mobileMenu).toContain("if (event.key === 'Escape')");
    expect(mobileMenu).toContain('onClick={() => setIsOpen(false)}');
    expect(
      mobileMenu.match(/onClick=\{\(\) => setIsOpen\(false\)\}/g)?.length
    ).toBeGreaterThanOrEqual(2);
  });

  it('closes when the viewport grows past the desktop breakpoint', () => {
    expect(mobileMenu).toContain("window.matchMedia('(min-width: 1024px)')");
  });
});

describe('website footer', () => {
  const footer = sliceBetween('export function Footer()', 'export function WebsiteWrapper(');

  it('no longer duplicates the navigation as a mobile-only link cluster', () => {
    expect(footer).not.toContain('md:hidden');
  });

  it('still lists the secondary and legal links for every viewport', () => {
    const links = [...footer.matchAll(/href: ('[^']+'|[A-Z_]+)/g)].map((match) => linkOf(match[1]));

    expect(links).toEqual([
      '/privacy',
      '/terms',
      '/contact',
      '/tools',
      '/exercises',
      '/gameboy',
      '/guide',
      '/faq',
      '/alternatives',
      '/blog',
      GITHUB_LICENSE_URL,
      GITHUB_REPO_URL,
    ]);
  });
});

describe('links between website pages', () => {
  // expo-router's `Link` navigates on the client. Every route is a lazy chunk plus a loader fetch
  // inside a Suspense boundary whose production fallback is `null`, so the content area stayed
  // blank (header and footer only) until both arrived. A plain anchor is a full load, which paints
  // the statically exported HTML straight away (docs/FIXES.md).
  const FILES = [
    'components/website/WebsiteWrapper.web.tsx',
    'components/website/AnalyticsConsent.web.tsx',
    'app/(website)/en/blog/[...slug].web.tsx',
  ];

  it.each(FILES)('%s links with plain anchors, not expo-router Link', (file) => {
    const text = readFileSync(join(__dirname, '..', '..', '..', file), 'utf8');

    expect(text).not.toMatch(/import\s*\{[^}]*\bLink\b[^}]*\}\s*from 'expo-router'/);
    expect(text).not.toMatch(/<Link[\s>]/);
  });
});

describe('website background', () => {
  it('repeats the app Retro pattern behind every page', () => {
    const wrapper = source.slice(source.indexOf('export function WebsiteWrapper'));

    expect(wrapper).toContain('relative isolate');
    expect(wrapper).toMatch(/fixed inset-0 -z-10">\s*<SiteBackground \/>/);
  });
});
