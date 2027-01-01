import fs from 'fs';
import os from 'os';
import path from 'path';

type ManifestNode = { $: Record<string, string>; [key: string]: unknown };
type IntentFilter = {
  action?: ManifestNode[];
  category?: ManifestNode[];
  data?: ManifestNode[];
};
type Application = {
  activity?: (ManifestNode & { 'intent-filter'?: IntentFilter[] })[];
  'activity-alias'?: (ManifestNode & { 'intent-filter'?: IntentFilter[] })[];
};

type IconVariantOptions = { badged?: boolean; plated?: boolean };

const { APP_ICON_VARIANTS, appIconName } = require('../../constants/themeAppIcons') as {
  APP_ICON_VARIANTS: readonly { themeId: string; plated: boolean; badged: boolean }[];
  appIconName: (themeId: string, options?: IconVariantOptions) => string;
};
const { THEME_IDS } = require('../../theme.registry') as { THEME_IDS: string[] };
const {
  adaptiveIconXml,
  androidIconResourceName,
  applyLauncherAliases,
  iosIconSetName,
  launcherAliasName,
  writeAndroidForeground,
} = require('../withThemeAppIcons') as {
  adaptiveIconXml: (themeId: string, options?: IconVariantOptions) => string;
  androidIconResourceName: (themeId: string, options?: IconVariantOptions) => string;
  applyLauncherAliases: (application: Application) => Application;
  iosIconSetName: (themeId: string, options?: IconVariantOptions) => string;
  launcherAliasName: (iconName: string | null) => string;
  writeAndroidForeground: (
    source: string,
    directory: string,
    resource: string,
    size: number
  ) => Promise<void>;
};

const node = (name: string): ManifestNode => ({ $: { 'android:name': name } });

/** The parts of the generated AndroidManifest.xml the transform touches. */
function manifestApplication(): Application {
  return {
    activity: [
      {
        $: { 'android:name': '.MainActivity', 'android:exported': 'true' },
        'intent-filter': [
          {
            action: [node('android.intent.action.MAIN')],
            category: [node('android.intent.category.LAUNCHER')],
          },
          {
            action: [node('android.intent.action.VIEW')],
            category: [
              node('android.intent.category.DEFAULT'),
              node('android.intent.category.BROWSABLE'),
            ],
            data: [{ $: { 'android:scheme': 'com.werules.logger' } }],
          },
          { action: [node('androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE')] },
        ],
      },
    ],
    'activity-alias': [
      {
        $: {
          'android:name': 'ViewPermissionUsageActivity',
          'android:targetActivity': '.MainActivity',
        },
      },
    ],
  };
}

const isLauncher = (filter: IntentFilter) =>
  filter.category?.some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER');

describe('withThemeAppIcons', () => {
  it('writes a launcher foreground as WebP and removes the PNG it replaces', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-icon-'));
    const source = path.join(__dirname, '../../assets/theme-icons/icon-bg-kinetic-light.png');
    fs.writeFileSync(path.join(directory, 'ic_test_foreground.png'), 'stale');

    await writeAndroidForeground(source, directory, 'ic_test', 108);

    expect(fs.readdirSync(directory)).toEqual(['ic_test_foreground.webp']);
    const header = fs.readFileSync(path.join(directory, 'ic_test_foreground.webp'));
    expect(header.toString('ascii', 8, 12)).toBe('WEBP');
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('moves the launcher entry off MainActivity but keeps its deep-link and Health Connect filters', () => {
    const application = applyLauncherAliases(manifestApplication());
    const filters = application.activity![0]['intent-filter']!;

    expect(filters.some(isLauncher)).toBe(false);
    expect(filters.map((filter) => filter.action![0].$['android:name'])).toEqual([
      'android.intent.action.VIEW',
      'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE',
    ]);
    // MainActivity itself is never disabled.
    expect(application.activity![0].$['android:enabled']).toBeUndefined();
  });

  it('declares exactly one enabled launcher alias, for the default icon', () => {
    const aliases = applyLauncherAliases(manifestApplication())['activity-alias']!;
    const launchers = aliases.filter((alias) => alias['intent-filter']?.some(isLauncher));

    expect(launchers.map((alias) => alias.$['android:name'])).toEqual([
      launcherAliasName(null),
      ...APP_ICON_VARIANTS.map(({ themeId, plated, badged }) =>
        launcherAliasName(appIconName(themeId, { badged, plated }))
      ),
    ]);
    expect(launchers.filter((alias) => alias.$['android:enabled'] === 'true')).toEqual([
      expect.objectContaining({
        $: expect.objectContaining({
          'android:name': '.LauncherIconDefault',
          'android:icon': '@mipmap/ic_launcher',
        }),
      }),
    ]);
    for (const alias of launchers) {
      expect(alias.$['android:targetActivity']).toBe('.MainActivity');
      expect(alias.$['android:exported']).toBe('true');
    }
    const light = launchers.find(
      (alias) => alias.$['android:name'] === '.LauncherIconKineticLight'
    );
    expect(light?.$['android:icon']).toBe('@mipmap/ic_launcher_kinetic_light');
    expect(light?.$['android:roundIcon']).toBe('@mipmap/ic_launcher_kinetic_light_round');
  });

  it('keeps unrelated aliases and is idempotent across prebuilds', () => {
    const once = applyLauncherAliases(manifestApplication());
    const twice = applyLauncherAliases(JSON.parse(JSON.stringify(once)));

    expect(twice).toEqual(once);
    expect(once['activity-alias']![0].$['android:name']).toBe('ViewPermissionUsageActivity');
  });

  it('drops launcher aliases of themes that no longer exist', () => {
    const application = manifestApplication();
    application['activity-alias']!.push({
      $: { 'android:name': '.LauncherIconKineticRetired', 'android:enabled': 'false' },
    });

    const names = applyLauncherAliases(application)['activity-alias']!.map(
      (alias) => alias.$['android:name']
    );
    expect(names).not.toContain('.LauncherIconKineticRetired');
  });

  it('builds the adaptive icon from the theme foreground over its own background color', () => {
    expect(androidIconResourceName('kinetic-light')).toBe('ic_launcher_kinetic_light');
    const xml = adaptiveIconXml('kinetic-light');
    expect(xml).toContain('@color/iconBackgroundKineticLight');
    expect(xml).toContain('@mipmap/ic_launcher_kinetic_light_foreground');
  });

  it('throws when MainActivity is missing rather than shipping an app with no launcher', () => {
    expect(() => applyLauncherAliases({ activity: [] })).toThrow('.MainActivity');
  });

  it('declares one launcher alias per variant beside the default one', () => {
    const aliases = applyLauncherAliases(manifestApplication())['activity-alias']!;
    const names = aliases.map((alias) => alias.$['android:name']);

    expect(names).toContain('.LauncherIconKineticDepthSupporter');
    expect(names).toContain('.LauncherIconKineticLightSupporter');
    expect(names).toContain('.LauncherIconKineticLight');
    expect(names).toContain('.LauncherIconKineticDepth');
    expect(names).toContain('.LauncherIconKineticScopePlated');
    expect(aliases.filter((alias) => alias.$['android:enabled'] === 'true')).toHaveLength(1);
  });

  it('gives every variant its own icon and alias name, with no two sharing one', () => {
    const iconNames = APP_ICON_VARIANTS.map(({ themeId, plated, badged }) =>
      appIconName(themeId, { badged, plated })
    );
    const resourceNames = APP_ICON_VARIANTS.map(({ themeId, plated, badged }) =>
      androidIconResourceName(themeId, { badged, plated })
    );
    const iosNames = APP_ICON_VARIANTS.map(({ themeId, plated, badged }) =>
      iosIconSetName(themeId, { badged, plated })
    );
    const aliasNames = APP_ICON_VARIANTS.map(({ themeId, plated, badged }) =>
      launcherAliasName(appIconName(themeId, { badged, plated }))
    );

    expect(new Set(iconNames).size).toBe(APP_ICON_VARIANTS.length);
    expect(new Set(resourceNames).size).toBe(APP_ICON_VARIANTS.length);
    expect(new Set(iosNames).size).toBe(APP_ICON_VARIANTS.length);
    expect(new Set(aliasNames).size).toBe(APP_ICON_VARIANTS.length);
  });

  it('names the badged resources with a _supporter suffix and builds the foreground from them', () => {
    expect(androidIconResourceName('kinetic-depth', { badged: true })).toBe(
      'ic_launcher_kinetic_depth_supporter'
    );
    expect(iosIconSetName('kinetic-depth', { badged: true })).toBe('AppIconKineticDepthSupporter');
    const xml = adaptiveIconXml('kinetic-depth', { badged: true });
    expect(xml).toContain('@mipmap/ic_launcher_kinetic_depth_supporter_foreground');
    expect(xml).toContain('@color/iconBackgroundKineticDepth');
  });

  it('names plated and flat variants relative to each theme default for Android, iOS, and launcher aliases', () => {
    expect(androidIconResourceName('kinetic-depth', { plated: true })).toBe(
      'ic_launcher_kinetic_depth_plated'
    );
    expect(androidIconResourceName('kinetic-depth', { plated: true, badged: true })).toBe(
      'ic_launcher_kinetic_depth_plated_supporter'
    );
    expect(androidIconResourceName('kinetic-retro', { plated: false })).toBe(
      'ic_launcher_kinetic_retro_flat'
    );
    expect(androidIconResourceName('kinetic-retro', { plated: true })).toBe(
      'ic_launcher_kinetic_retro'
    );

    expect(iosIconSetName('kinetic-depth', { plated: true })).toBe('AppIconKineticDepthPlated');
    expect(iosIconSetName('kinetic-retro', { plated: false })).toBe('AppIconKineticRetroFlat');

    expect(adaptiveIconXml('kinetic-depth', { plated: true })).toContain(
      '@mipmap/ic_launcher_kinetic_depth_plated_foreground'
    );
    expect(adaptiveIconXml('kinetic-depth', { plated: true })).toContain(
      '@android:color/transparent'
    );
    expect(adaptiveIconXml('kinetic-retro', { plated: false })).toContain(
      '@mipmap/ic_launcher_kinetic_retro_flat_foreground'
    );
    expect(adaptiveIconXml('kinetic-retro', { plated: true })).toContain(
      '@android:color/transparent'
    );

    const aliases = applyLauncherAliases(manifestApplication())['activity-alias']!;
    const names = aliases.map((alias) => alias.$['android:name']);
    expect(names).toContain('.LauncherIconKineticDepthPlated');
    expect(names).toContain('.LauncherIconKineticDepthPlatedSupporter');
    expect(names).toContain('.LauncherIconKineticRetro');
    expect(names).toContain('.LauncherIconKineticRetroFlat');

    const platedDepth = aliases.find(
      (alias) => alias.$['android:name'] === '.LauncherIconKineticDepthPlated'
    );
    expect(platedDepth?.$['android:icon']).toBe('@mipmap/ic_launcher_kinetic_depth_plated');
    expect(platedDepth?.$['android:roundIcon']).toBe(
      '@mipmap/ic_launcher_kinetic_depth_plated_round'
    );

    const flatRetro = aliases.find(
      (alias) => alias.$['android:name'] === '.LauncherIconKineticRetroFlat'
    );
    expect(flatRetro?.$['android:icon']).toBe('@mipmap/ic_launcher_kinetic_retro_flat');
    expect(flatRetro?.$['android:roundIcon']).toBe('@mipmap/ic_launcher_kinetic_retro_flat_round');
  });

  it('uses transparent backgrounds for plated icons and theme colors for flat icons', () => {
    for (const themeId of THEME_IDS) {
      const expectedBackground = `@color/iconBackground${appIconName(themeId)}`;
      if (require('../../theme.registry').defaultPlatedFor(themeId)) {
        expect(adaptiveIconXml(themeId)).toContain('@android:color/transparent');
      } else {
        expect(adaptiveIconXml(themeId)).toContain(expectedBackground);
      }
      expect(adaptiveIconXml(themeId, { plated: true, badged: true })).toContain(
        '@android:color/transparent'
      );
      expect(adaptiveIconXml(themeId, { plated: false, badged: true })).toContain(
        expectedBackground
      );
    }
  });
});
