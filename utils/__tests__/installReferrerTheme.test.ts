import { themeForInstallReferrer } from '@/utils/installReferrerTheme';

const RETRO = 'utm_source=musclog&utm_medium=experiment&utm_campaign=retro_theme&utm_content=retro';

describe('themeForInstallReferrer', () => {
  it('picks the retro theme for the tagged retro listing', () => {
    expect(themeForInstallReferrer(RETRO)).toBe('kinetic-retro');
  });

  it('reads a referrer that arrives percent-encoded', () => {
    expect(themeForInstallReferrer(encodeURIComponent(RETRO))).toBe('kinetic-retro');
  });

  it.each([
    ['the control listing', RETRO.replace('utm_content=retro', 'utm_content=classic')],
    ['organic installs', 'utm_source=google-play&utm_medium=organic'],
    ['another campaign with the same content', RETRO.replace('retro_theme', 'launch')],
    ['an unknown variant', RETRO.replace('utm_content=retro', 'utm_content=toString')],
    ['a damaged encoding', '%E0%A4%A'],
    ['an empty string', ''],
    ['nothing', null],
    ['an unread referrer', undefined],
  ])('keeps the default for %s', (_name, referrer) => {
    expect(themeForInstallReferrer(referrer)).toBeNull();
  });
});
