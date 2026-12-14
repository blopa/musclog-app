import fs from 'fs';
import path from 'path';
import vm from 'vm';

import { GOOGLE_PLAY_URL } from '@/components/website/storeLinks';
import { themeForInstallReferrer } from '@/utils/installReferrerTheme';

const page = fs.readFileSync(path.join(__dirname, '../../../public/get.html'), 'utf8');
const script = /<script id="play-split">([\s\S]*?)<\/script>/.exec(page)![1];
const activeScript = script.replace('EXPERIMENT_ACTIVE = false', 'EXPERIMENT_ACTIVE = true');
const inactiveScript = script.replace('EXPERIMENT_ACTIVE = true', 'EXPERIMENT_ACTIVE = false');

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) Mobile';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile';

function visit({
  source = activeScript,
  userAgent = ANDROID,
  random = 0,
}: {
  source?: string;
  userAgent?: string;
  random?: number;
} = {}): URL {
  const replace = jest.fn();
  const link = { href: '' };
  const math = Object.create(Math);
  math.random = () => random;

  vm.runInNewContext(source, {
    Math: math,
    encodeURIComponent,
    document: { getElementById: () => link },
    window: { navigator: { userAgent }, location: { replace } },
  });

  expect(replace).toHaveBeenCalledTimes(1);
  expect(link.href).toBe(replace.mock.calls[0][0]);
  return new URL(link.href);
}

const themeOf = (url: URL, colorScheme?: string | null) =>
  themeForInstallReferrer(url.searchParams.get('referrer'), colorScheme);

describe('the Play listing split page', () => {
  it('sends the retro half to the retro listing with a referrer the app reads as retro', () => {
    const url = visit({ random: 0.75 });

    expect(url.searchParams.get('listing')).toBe('theme-retro');
    expect(themeOf(url, 'dark')).toBe('kinetic-retro');
    expect(themeOf(url, 'light')).toBe('kinetic-retro-light');
  });

  it('sends the control half to the control listing with a referrer the app keeps default', () => {
    const url = visit({ random: 0.25 });

    expect(url.searchParams.get('listing')).toBe('theme-classic');
    expect(url.searchParams.get('referrer')).toContain('utm_content=classic');
    expect(themeOf(url, 'dark')).toBeNull();
    expect(themeOf(url, 'light')).toBeNull();
  });

  it('points both halves at the Musclog listing', () => {
    for (const random of [0.25, 0.75]) {
      expect(visit({ random }).searchParams.get('id')).toBe('com.werules.logger');
    }
  });

  it.each([
    ['a visitor who cannot install from this page', { userAgent: IPHONE }],
    ['everyone while the experiment is off', { source: inactiveScript }],
  ])('sends %s to the ordinary listing', (_name, options) => {
    expect(visit({ ...options, random: 0.75 }).href).toBe(GOOGLE_PLAY_URL);
  });

  it('keeps the page out of search results and works without scripts', () => {
    expect(page).toContain('content="noindex, nofollow"');
    expect(
      page.match(/https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.werules\.logger/g)
    ).toHaveLength(3);
  });
});
