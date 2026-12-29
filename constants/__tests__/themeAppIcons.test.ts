import { existsSync } from 'node:fs';
import path from 'node:path';

const repositoryRoot = path.resolve(__dirname, '../..');

const { defaultPlatedFor, NEW_INSTALL_LOOK, THEME_IDS } = require('../../theme.registry') as {
  defaultPlatedFor: (themeId: string) => boolean;
  NEW_INSTALL_LOOK: { themeId: string; isPlated: boolean };
  THEME_IDS: string[];
};
const {
  DEFAULT_APP_ICON_PLATED,
  DEFAULT_APP_ICON_THEME,
  appIconName,
  appIconNameForPreference,
  APP_ICON_VARIANTS,
  themeIconBackgroundColor,
  themeIconOpaqueSourcePath,
  themeIconSourcePath,
} = require('../themeAppIcons') as {
  APP_ICON_VARIANTS: readonly { themeId: string; plated: boolean; badged: boolean }[];
  DEFAULT_APP_ICON_PLATED: boolean;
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
  it('ships the new-install look as the default icon', () => {
    expect(DEFAULT_APP_ICON_THEME).toBe(NEW_INSTALL_LOOK.themeId);
    expect(DEFAULT_APP_ICON_PLATED).toBe(NEW_INSTALL_LOOK.isPlated);
  });

  it('keeps an alternate for every variant, the default included, so an update never removes the launcher entry a phone has enabled', () => {
    expect(APP_ICON_VARIANTS).toHaveLength(THEME_IDS.length * 4);
    expect(APP_ICON_VARIANTS).toContainEqual({
      themeId: DEFAULT_APP_ICON_THEME,
      plated: DEFAULT_APP_ICON_PLATED,
      badged: false,
    });
  });

  it('names an icon after its theme in PascalCase', () => {
    expect(appIconName('kinetic-light')).toBe('KineticLight');
  });

  it('keeps the default icon for the system preference, the default look and unknown values', () => {
    for (const plated of [null, true, false]) {
      expect(appIconNameForPreference('system', { plated })).toBeNull();
      expect(appIconNameForPreference('kinetic-from-the-future', { plated })).toBeNull();
    }
    expect(
      appIconNameForPreference(DEFAULT_APP_ICON_THEME, { plated: DEFAULT_APP_ICON_PLATED })
    ).toBeNull();
    for (const themeId of THEME_IDS.filter((id) => id !== DEFAULT_APP_ICON_THEME)) {
      expect(appIconNameForPreference(themeId)).toBe(appIconName(themeId));
    }
    expect(appIconNameForPreference(DEFAULT_APP_ICON_THEME, { plated: false })).toBe(
      'KineticScope'
    );
  });

  it('has both the transparent and the opaque artwork on disk for every theme', () => {
    for (const themeId of THEME_IDS) {
      expect(existsSync(path.join(repositoryRoot, themeIconSourcePath(themeId)))).toBe(true);
      expect(existsSync(path.join(repositoryRoot, themeIconOpaqueSourcePath(themeId)))).toBe(true);
    }
  });

  it('configures app.json with the same default icon the runtime treats as "no alternate"', () => {
    const { expo } = appJson;
    const options = { plated: DEFAULT_APP_ICON_PLATED };
    expect(expo.icon).toBe(themeIconSourcePath(DEFAULT_APP_ICON_THEME, options));
    expect(expo.ios.icon).toBe(themeIconOpaqueSourcePath(DEFAULT_APP_ICON_THEME, options));
    expect(expo.android.adaptiveIcon.foregroundImage).toBe(
      themeIconSourcePath(DEFAULT_APP_ICON_THEME, options)
    );
    expect(expo.android.adaptiveIcon.backgroundColor).toBe('#00000000');
    expect(expo.plugins).toContain('./plugins/withThemeAppIcons');
  });

  it('names the badged icon of every theme, and the default look for system and unknown preferences', () => {
    for (const themeId of THEME_IDS) {
      expect(appIconNameForPreference(themeId, { badged: true })).toBe(
        `${appIconName(themeId)}Supporter`
      );
    }
    for (const preference of ['system', 'kinetic-from-the-future']) {
      expect(appIconNameForPreference(preference, { badged: true })).toBe(
        'KineticScopePlatedSupporter'
      );
    }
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
  });

  it('adds a Plated suffix when plated is enabled on non-retro themes', () => {
    expect(appIconName('kinetic-depth', { plated: true })).toBe('KineticDepthPlated');
    expect(appIconName('kinetic-light', { plated: true })).toBe('KineticLightPlated');
    expect(appIconName('kinetic-depth', { plated: true, badged: true })).toBe(
      'KineticDepthPlatedSupporter'
    );
    expect(appIconNameForPreference('kinetic-depth', { plated: true })).toBe('KineticDepthPlated');
    expect(appIconNameForPreference('kinetic-light', { plated: true })).toBe('KineticLightPlated');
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
