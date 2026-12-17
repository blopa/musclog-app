import { existsSync } from 'node:fs';
import path from 'node:path';

const repositoryRoot = path.resolve(__dirname, '../..');

const { DEFAULT_THEME_BY_MODE, defaultPlatedFor, THEME_IDS } = require('../../theme.registry') as {
  DEFAULT_THEME_BY_MODE: { dark: string; light: string };
  defaultPlatedFor: (themeId: string) => boolean;
  THEME_IDS: string[];
};
const {
  ALTERNATE_APP_ICON_THEME_IDS,
  DEFAULT_APP_ICON_THEME,
  appIconName,
  appIconNameForPreference,
  APP_ICON_VARIANTS,
  themeIconBackgroundColor,
  themeIconOpaqueSourcePath,
  themeIconSourcePath,
} = require('../themeAppIcons') as {
  APP_ICON_VARIANTS: readonly { themeId: string; plated: boolean; badged: boolean }[];
  ALTERNATE_APP_ICON_THEME_IDS: readonly string[];
  DEFAULT_APP_ICON_THEME: string;
  appIconName: (themeId: string, options?: { badged?: boolean; plated?: boolean }) => string;
  appIconNameForPreference: (
    preference: string,
    options?: { badged?: boolean; plated?: boolean | null }
  ) => string | null;
  themeIconBackgroundColor: (themeId: string) => string;
  themeIconOpaqueSourcePath: (
    themeId: string,
    options?: { badged?: boolean; plated?: boolean }
  ) => string;
  themeIconSourcePath: (
    themeId: string,
    options?: { badged?: boolean; plated?: boolean }
  ) => string;
};
const appJson = require('../../app.json') as {
  expo: {
    icon: string;
    ios: { icon: string; backgroundColor: string };
    android: { adaptiveIcon: { foregroundImage: string; backgroundColor: string } };
    plugins: unknown[];
  };
};

describe('theme app icons', () => {
  it('ships the default dark theme as the default icon and every other theme as an alternate', () => {
    expect(DEFAULT_APP_ICON_THEME).toBe(DEFAULT_THEME_BY_MODE.dark);
    expect([...ALTERNATE_APP_ICON_THEME_IDS].sort()).toEqual(
      THEME_IDS.filter((id) => id !== DEFAULT_APP_ICON_THEME).sort()
    );
  });

  it('names an icon after its theme in PascalCase', () => {
    expect(appIconName('kinetic-light')).toBe('KineticLight');
  });

  it('keeps the default icon for the system preference, the default theme and unknown values', () => {
    expect(appIconNameForPreference('system')).toBeNull();
    expect(appIconNameForPreference(DEFAULT_APP_ICON_THEME)).toBeNull();
    expect(appIconNameForPreference('kinetic-from-the-future')).toBeNull();
    for (const themeId of ALTERNATE_APP_ICON_THEME_IDS) {
      expect(appIconNameForPreference(themeId)).toBe(appIconName(themeId));
    }
  });

  it('has both the transparent and the opaque artwork on disk for every theme', () => {
    for (const themeId of THEME_IDS) {
      expect(existsSync(path.join(repositoryRoot, themeIconSourcePath(themeId)))).toBe(true);
      expect(existsSync(path.join(repositoryRoot, themeIconOpaqueSourcePath(themeId)))).toBe(true);
    }
  });

  it('configures app.json with the same default icon the runtime treats as "no alternate"', () => {
    const { expo } = appJson;
    expect(expo.icon).toBe(themeIconSourcePath(DEFAULT_APP_ICON_THEME));
    expect(expo.ios.icon).toBe(themeIconOpaqueSourcePath(DEFAULT_APP_ICON_THEME));
    expect(expo.android.adaptiveIcon.foregroundImage).toBe(
      themeIconSourcePath(DEFAULT_APP_ICON_THEME)
    );
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(
      themeIconBackgroundColor(DEFAULT_APP_ICON_THEME)
    );
    expect(expo.plugins).toContain('./plugins/withThemeAppIcons');
  });

  it('names the badged icon of every theme, the default included, for the system and unknown preferences too', () => {
    for (const themeId of THEME_IDS) {
      expect(appIconNameForPreference(themeId, { badged: true })).toBe(
        `${appIconName(themeId)}Supporter`
      );
    }
    expect(appIconNameForPreference('system', { badged: true })).toBe(
      `${appIconName(DEFAULT_APP_ICON_THEME)}Supporter`
    );
    expect(appIconNameForPreference('kinetic-from-the-future', { badged: true })).toBe(
      `${appIconName(DEFAULT_APP_ICON_THEME)}Supporter`
    );
  });

  it('keeps the unbadged names unchanged when the badge option is given as false', () => {
    expect(appIconNameForPreference('system', { badged: false })).toBeNull();
    expect(appIconNameForPreference('kinetic-light', { badged: false })).toBe('KineticLight');
  });

  it('has a transparent and an opaque artwork on disk for every variant', () => {
    for (const { themeId, plated, badged } of APP_ICON_VARIANTS) {
      expect(
        existsSync(path.join(repositoryRoot, themeIconSourcePath(themeId, { plated, badged })))
      ).toBe(true);
      expect(
        existsSync(
          path.join(repositoryRoot, themeIconOpaqueSourcePath(themeId, { plated, badged }))
        )
      ).toBe(true);
    }
  });

  it('gives every variant a unique icon name', () => {
    const names = APP_ICON_VARIANTS.map(({ themeId, plated, badged }) =>
      appIconName(themeId, { plated, badged })
    );
    expect(new Set(names).size).toBe(APP_ICON_VARIANTS.length);
    expect(APP_ICON_VARIANTS).toHaveLength(THEME_IDS.length * 4 - 1);
  });

  it('adds a Plated suffix when plated is enabled on non-retro themes', () => {
    expect(appIconName('kinetic-depth', { plated: true })).toBe('KineticDepthPlated');
    expect(appIconName('kinetic-light', { plated: true })).toBe('KineticLightPlated');
    expect(appIconName('kinetic-depth', { plated: true, badged: true })).toBe(
      'KineticDepthPlatedSupporter'
    );
    expect(appIconNameForPreference('kinetic-depth', { plated: true })).toBe('KineticDepthPlated');
    expect(appIconNameForPreference('kinetic-light', { plated: true })).toBe('KineticLightPlated');
    expect(appIconNameForPreference('system', { plated: true })).toBe('KineticDepthPlated');
    expect(appIconNameForPreference('system', { plated: true, badged: true })).toBe(
      'KineticDepthPlatedSupporter'
    );
  });

  it('adds a Flat suffix when plated is disabled on retro themes', () => {
    expect(appIconName('kinetic-retro', { plated: false })).toBe('KineticRetroFlat');
    expect(appIconName('kinetic-retro-light', { plated: false })).toBe('KineticRetroLightFlat');
    expect(appIconNameForPreference('kinetic-retro', { plated: false })).toBe('KineticRetroFlat');
    expect(appIconNameForPreference('kinetic-retro-light', { plated: false })).toBe(
      'KineticRetroLightFlat'
    );
    expect(appIconNameForPreference('kinetic-retro', { plated: false, badged: true })).toBe(
      'KineticRetroFlatSupporter'
    );
  });

  it('falls back to defaultPlatedFor(themeId) when plated is null', () => {
    for (const themeId of THEME_IDS) {
      expect(appIconNameForPreference(themeId, { plated: null })).toBe(
        appIconNameForPreference(themeId, { plated: defaultPlatedFor(themeId) })
      );
      expect(appIconNameForPreference(themeId, { plated: null, badged: true })).toBe(
        appIconNameForPreference(themeId, { plated: defaultPlatedFor(themeId), badged: true })
      );
    }
    expect(appIconNameForPreference('system', { plated: null })).toBeNull();
    expect(appIconNameForPreference('kinetic-retro', { plated: null })).toBe('KineticRetro');
  });
});
