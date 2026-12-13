import {
  type InstallThemeExperiments,
  themeForInstallReferrer,
} from '@/utils/installReferrerTheme';

const RETRO = 'utm_source=musclog&utm_medium=experiment&utm_campaign=retro_theme&utm_content=retro';

const CUSTOM_EXPERIMENTS: InstallThemeExperiments = {
  spring_launch: {
    shock: 'kinetic-shock',
    adaptive: { dark: 'kinetic-depth', light: 'kinetic-light' },
  },
  summer_push: {
    volt: 'kinetic-volt',
    retro: { dark: 'kinetic-retro', light: 'kinetic-retro-light' },
  },
};

function makeReferrer(campaign: string, content: string): string {
  return `utm_source=musclog&utm_medium=experiment&utm_campaign=${campaign}&utm_content=${content}`;
}

describe('themeForInstallReferrer', () => {
  it.each([
    ['dark mode', 'dark'],
    ['an omitted color scheme', undefined],
    ['a null color scheme', null],
  ])('picks the dark retro theme for the tagged retro listing in %s', (_label, colorScheme) => {
    expect(themeForInstallReferrer(RETRO, colorScheme)).toBe('kinetic-retro');
  });

  it('picks the light retro theme for the tagged retro listing in light mode', () => {
    expect(themeForInstallReferrer(RETRO, 'light')).toBe('kinetic-retro-light');
  });

  it('reads a referrer that arrives percent-encoded', () => {
    expect(themeForInstallReferrer(encodeURIComponent(RETRO))).toBe('kinetic-retro');
    expect(themeForInstallReferrer(encodeURIComponent(RETRO), 'light')).toBe('kinetic-retro-light');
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
    expect(themeForInstallReferrer(referrer, 'light')).toBeNull();
  });

  describe('with custom experiments config', () => {
    it.each([
      ['dark', 'dark'],
      ['light', 'light'],
      ['null', null],
      ['undefined', undefined],
    ])('returns a fixed theme regardless of system color scheme (%s)', (_label, colorScheme) => {
      expect(
        themeForInstallReferrer(
          makeReferrer('spring_launch', 'shock'),
          colorScheme,
          CUSTOM_EXPERIMENTS
        )
      ).toBe('kinetic-shock');
    });

    it('resolves a system-aware pair to light in light mode and dark otherwise', () => {
      const ref = makeReferrer('spring_launch', 'adaptive');
      expect(themeForInstallReferrer(ref, 'light', CUSTOM_EXPERIMENTS)).toBe('kinetic-light');
      expect(themeForInstallReferrer(ref, 'dark', CUSTOM_EXPERIMENTS)).toBe('kinetic-depth');
      expect(themeForInstallReferrer(ref, null, CUSTOM_EXPERIMENTS)).toBe('kinetic-depth');
      expect(themeForInstallReferrer(ref, undefined, CUSTOM_EXPERIMENTS)).toBe('kinetic-depth');
    });

    it('resolves multiple campaigns and variants independently without cross-matching', () => {
      expect(
        themeForInstallReferrer(makeReferrer('summer_push', 'volt'), 'light', CUSTOM_EXPERIMENTS)
      ).toBe('kinetic-volt');
      expect(
        themeForInstallReferrer(makeReferrer('summer_push', 'retro'), 'light', CUSTOM_EXPERIMENTS)
      ).toBe('kinetic-retro-light');
      expect(
        themeForInstallReferrer(makeReferrer('summer_push', 'retro'), 'dark', CUSTOM_EXPERIMENTS)
      ).toBe('kinetic-retro');

      // Variants do not leak across campaigns
      expect(
        themeForInstallReferrer(makeReferrer('spring_launch', 'volt'), 'dark', CUSTOM_EXPERIMENTS)
      ).toBeNull();
      expect(
        themeForInstallReferrer(makeReferrer('summer_push', 'shock'), 'dark', CUSTOM_EXPERIMENTS)
      ).toBeNull();
    });

    it.each(['toString', 'constructor', '__proto__'])(
      'returns null for prototype key %s in utm_campaign or utm_content',
      (protoKey) => {
        expect(
          themeForInstallReferrer(makeReferrer(protoKey, 'shock'), 'dark', CUSTOM_EXPERIMENTS)
        ).toBeNull();
        expect(
          themeForInstallReferrer(
            makeReferrer('spring_launch', protoKey),
            'dark',
            CUSTOM_EXPERIMENTS
          )
        ).toBeNull();
      }
    );
  });
});
