import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const PROJECT_ROOT = path.resolve(__dirname, '../..');

describe('EAS archive exclusions', () => {
  it('keeps generated and web-only inputs out of native uploads', () => {
    const patterns = new Set(
      fs
        .readFileSync(path.join(PROJECT_ROOT, '.easignore'), 'utf8')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
    );

    const requiredPatterns = [
      '.git',
      'android/.gradle',
      'android/.kotlin',
      'android/build',
      'android/app/.cxx',
      'android/app/build',
      '**/.gradle',
      '**/.cxx',
      '**/android/build',
      'public',
      'app/(website)/posts',
      'sentry-issues',
      'tiny-decision-model',
      '*.aab',
      '*.apk',
      '*.ipa',
      '*.psd',
      '/.rnstorybook/',
      '/storybook-static/',
      '/playwright.*.config.ts',
      '/patches/@storybook+*.patch',
    ];

    for (const pattern of requiredPatterns) {
      expect(patterns).toContain(pattern);
    }
  });
});

describe('Metro without the development catalogue', () => {
  const source = fs.readFileSync(path.join(PROJECT_ROOT, 'metro.config.js'), 'utf8');
  function loadMetro(storybook: boolean) {
    const nativeConfig = { resolver: {}, transformer: {} };
    const result = { exports: {} };
    const required: string[] = [];
    const redirectModule = { previewModules: {}, fixtures: {} };
    const mockRequire = (name: string) => {
      required.push(name);
      switch (name) {
        case 'path':
          return path;
        case '@sentry/react-native/metro':
          return { getSentryExpoConfig: () => nativeConfig };
        case 'nativewind/metro':
          return { withNativeWind: (config: object) => config };
        case './.rnstorybook/moduleRedirects.js':
          if (!storybook) throw new Error('Catalogue files are absent from EAS archive');
          return redirectModule;
        case '@storybook/react-native/withStorybook':
          if (!storybook) throw new Error('Storybook is disabled');
          return { withStorybook: (config: object) => config };
        default:
          throw new Error(`Unexpected require: ${name}`);
      }
    };
    vm.runInNewContext(source, {
      require: mockRequire,
      __dirname: PROJECT_ROOT,
      module: result,
      process: { env: storybook ? { STORYBOOK_ENABLED: 'true' } : {} },
    });
    return {
      required,
      config: result.exports as {
        resolver: {
          resolveRequest: (context: object, moduleName: string, platform: string) => unknown;
        };
      },
    };
  }

  it('does not read Storybook files or redirect the application entry for a regular build', () => {
    const { required, config } = loadMetro(false);
    const normal = { type: 'sourceFile', filePath: '/production/entry.js' };
    expect(required).not.toContain('./.rnstorybook/moduleRedirects.js');
    expect(required).not.toContain('@storybook/react-native/withStorybook');
    expect(
      config.resolver.resolveRequest({ resolveRequest: () => normal }, 'expo-router/entry', 'ios')
    ).toBe(normal);
  });

  it('still loads and redirects the entry for opt-in local Storybook', () => {
    const { required, config } = loadMetro(true);
    expect(required).toContain('./.rnstorybook/moduleRedirects.js');
    expect(required).toContain('@storybook/react-native/withStorybook');
    expect(config.resolver.resolveRequest({}, 'expo-router/entry', 'ios')).toEqual({
      type: 'sourceFile',
      filePath: path.join(PROJECT_ROOT, '.rnstorybook/index.tsx'),
    });
  });
});
