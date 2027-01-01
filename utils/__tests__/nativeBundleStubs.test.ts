const fs = require('node:fs') as typeof import('node:fs');
const path = require('node:path') as typeof import('node:path');

const metroConfig = require('../../metro.config.js') as {
  resolver: {
    resolveRequest: (
      context: { dev: boolean; resolveRequest: (...args: unknown[]) => unknown },
      moduleName: string,
      platform: string | null
    ) => { filePath: string; type: string };
  };
};

const ROOT = path.resolve(__dirname, '../..');
const EMPTY_STUB = path.resolve(ROOT, 'native-empty-stub.js');
const ROUTE_STUB = path.resolve(ROOT, 'empty-route-stub.js');
const CNF_STUB = path.resolve(ROOT, 'cnf-food-table-stub.js');

function resolve(moduleName: string, platform: string | null, { dev = false } = {}) {
  const context = { dev, resolveRequest: () => ({ filePath: moduleName, type: 'sourceFile' }) };
  return metroConfig.resolver.resolveRequest(context as never, moduleName, platform).filePath;
}

const APP_ROUTE = path.join(ROOT, 'app', '(website)', '[locale]', 'faq.web.tsx');
const ROOT_ROUTE = path.join(ROOT, 'app', 'index.web.tsx');
const NATIVE_SIBLING = path.join(ROOT, 'app', '(website)', '[locale]', 'faq.tsx');
const COMPONENT_WEB = path.join(ROOT, 'components', 'Thing.web.tsx');

describe('website-only modules on native', () => {
  it('empties a website locale file on android and ios', () => {
    for (const platform of ['android', 'ios']) {
      expect(resolve('./locales/de-de/websitePremium.json', platform)).toBe(EMPTY_STUB);
      expect(resolve('../locales/en-us/website.json', platform)).toBe(EMPTY_STUB);
    }
  });

  it('leaves website locale files alone on web', () => {
    expect(resolve('./locales/de-de/websitePremium.json', 'web')).toBe(
      './locales/de-de/websitePremium.json'
    );
  });

  it('empties the RevenueCat web SDK mappings on native only', () => {
    expect(resolve('@revenuecat/purchases-js-hybrid-mappings', 'android')).toBe(EMPTY_STUB);
    expect(resolve('@revenuecat/purchases-js-hybrid-mappings/dist/index.js', 'ios')).toBe(
      EMPTY_STUB
    );
    expect(resolve('@revenuecat/purchases-js-hybrid-mappings', 'web')).toBe(
      '@revenuecat/purchases-js-hybrid-mappings'
    );
  });

  it('keeps an ordinary locale file in the bundle', () => {
    expect(resolve('./locales/de-de/settings.json', 'android')).toBe(
      './locales/de-de/settings.json'
    );
    expect(resolve('./locales/de-de/settings.json', 'ios')).toBe('./locales/de-de/settings.json');
  });
});

describe('bundled food table on web', () => {
  const FILES = [
    '@/data/cnfFoodTable.json',
    '../../data/cnfFoodNamesEnUs.json',
    '@/data/cnfFoodNamesFrFr.json',
    '@/data/cnfFoodNamesRuRu.json',
  ];

  it('empties the table and its names on web', () => {
    for (const moduleName of FILES) {
      expect(resolve(moduleName, 'web')).toBe(CNF_STUB);
    }
  });

  it('keeps them in the android and ios bundles', () => {
    for (const platform of ['android', 'ios']) {
      for (const moduleName of FILES) {
        expect(resolve(moduleName, platform)).toBe(moduleName);
      }
    }
  });

  it('leaves the download manifest alone on web', () => {
    expect(resolve('@/data/cnfDataset.json', 'web')).toBe('@/data/cnfDataset.json');
  });

  it('exports an empty table from the stub', () => {
    expect(require('../../cnf-food-table-stub.js')).toEqual({
      nutrients: [],
      foods: {},
      names: {},
    });
  });
});

describe('web route files on native', () => {
  it('replaces a website .web.tsx route with the route stub on native only', () => {
    for (const platform of ['android', 'ios']) {
      expect(resolve(APP_ROUTE, platform)).toBe(ROUTE_STUB);
      expect(resolve(ROOT_ROUTE, platform)).toBe(ROUTE_STUB);
    }
    expect(resolve(APP_ROUTE, 'web')).toBe(APP_ROUTE);
    expect(resolve(ROOT_ROUTE, 'web')).toBe(ROOT_ROUTE);
  });

  it('keeps the native sibling route and a .web component outside app/ untouched', () => {
    expect(resolve(NATIVE_SIBLING, 'android')).toBe(NATIVE_SIBLING);
    expect(resolve(COMPONENT_WEB, 'android')).toBe(COMPONENT_WEB);
  });
});

describe('developer test screens', () => {
  const testRoute = (name: string) => path.join(ROOT, 'app', 'app', 'test', name);
  const SCREENS = [
    'debug.tsx',
    'modals.tsx',
    'ai-choice.tsx',
    'premium-harness.tsx',
    'components/TestSection.tsx',
  ].map(testRoute);
  const PLATFORMS = ['android', 'ios', 'web'];
  const FLAGS = ['EXPO_PUBLIC_SCREENSHOT_MODE', 'EXPO_PUBLIC_PREMIUM_HARNESS'] as const;
  const originalEnv = FLAGS.map((flag) => [flag, process.env[flag]] as const);

  beforeEach(() => {
    for (const flag of FLAGS) {
      delete process.env[flag];
    }
  });

  afterAll(() => {
    for (const [flag, value] of originalEnv) {
      if (value === undefined) {
        delete process.env[flag];
      } else {
        process.env[flag] = value;
      }
    }
  });

  it('stubs every test screen out of a release build', () => {
    for (const platform of PLATFORMS) {
      for (const screen of SCREENS) {
        expect(resolve(screen, platform)).toBe(ROUTE_STUB);
      }
    }
  });

  it('keeps them under the development server', () => {
    for (const platform of PLATFORMS) {
      for (const screen of SCREENS) {
        expect(resolve(screen, platform, { dev: true })).toBe(screen);
      }
    }
  });

  it('always keeps the layout that redirects them', () => {
    for (const platform of PLATFORMS) {
      expect(resolve(testRoute('_layout.tsx'), platform)).toBe(testRoute('_layout.tsx'));
    }
  });

  it('keeps them in the web screenshot build, whose fixtures open them', () => {
    process.env.EXPO_PUBLIC_SCREENSHOT_MODE = '1';

    for (const screen of SCREENS) {
      expect(resolve(screen, 'web')).toBe(screen);
      expect(resolve(screen, 'android')).toBe(ROUTE_STUB);
    }
  });

  it('keeps only the harness screen in a native premium harness build', () => {
    process.env.EXPO_PUBLIC_PREMIUM_HARNESS = '1';
    const harness = testRoute('premium-harness.tsx');

    expect(resolve(harness, 'android')).toBe(harness);
    expect(resolve(harness, 'ios')).toBe(harness);
    expect(resolve(harness, 'web')).toBe(ROUTE_STUB);
    expect(resolve(testRoute('debug.tsx'), 'android')).toBe(ROUTE_STUB);
  });

  it('stubs the website test page on native only', () => {
    const page = path.join(ROOT, 'app', '(website)', 'test.tsx');

    expect(resolve(page, 'android')).toBe(ROUTE_STUB);
    expect(resolve(page, 'ios')).toBe(ROUTE_STUB);
    expect(resolve(page, 'web')).toBe(page);
  });
});

describe('library code nothing runs', () => {
  const resolveType = (moduleName: string, platform: string, filePath = moduleName) => {
    const context = { dev: false, resolveRequest: () => ({ filePath, type: 'sourceFile' }) };
    return metroConfig.resolver.resolveRequest(context as never, moduleName, platform).type;
  };

  it("leaves out Sentry's web Replay and feedback widget", () => {
    for (const moduleName of ['@sentry/replay', '@sentry-internal/feedback']) {
      expect(resolveType(moduleName, 'android')).toBe('empty');
      expect(resolveType(moduleName, 'ios')).toBe('empty');
    }
    expect(resolveType('@sentry/react', 'android')).toBe('sourceFile');
  });

  it("leaves out zod's locale barrel but keeps English", () => {
    const locales = path.join(ROOT, 'node_modules', 'zod', 'v4', 'locales');

    for (const file of ['index.js', 'index.cjs']) {
      expect(resolveType('../locales/index.js', 'android', path.join(locales, file))).toBe('empty');
    }
    expect(resolveType('../locales/en.js', 'android', path.join(locales, 'en.js'))).toBe(
      'sourceFile'
    );
  });
});

describe('imports that only warn', () => {
  const resolution = (moduleName: string, platform: string) => {
    const context = {
      dev: false,
      resolveRequest: () => ({ filePath: moduleName, type: 'sourceFile' }),
    };
    return metroConfig.resolver.resolveRequest(context as never, moduleName, platform);
  };

  it("empties the expo-router store Sentry asks for, which expo-router doesn't have", () => {
    for (const platform of ['android', 'ios', 'web']) {
      expect(resolution('expo-router/build/global-state/router-store', platform).type).toBe(
        'empty'
      );
    }
    expect(() => require.resolve('expo-router/build/global-state/router-store')).toThrow();
  });

  it('skips push token registration on web only', () => {
    const moduleName = './DevicePushTokenAutoRegistration.fx';

    expect(resolution(moduleName, 'web').filePath).toBe(
      path.join(ROOT, 'push-token-registration-stub.js')
    );
    expect(resolution(moduleName, 'android').filePath).toBe(moduleName);
    expect(resolution(moduleName, 'ios').filePath).toBe(moduleName);
  });

  it('covers every name expo-notifications imports from the registration module', () => {
    const build = path.join(ROOT, 'node_modules', 'expo-notifications', 'build');
    const imported = fs
      .readdirSync(build)
      .filter((file) => file.endsWith('.js'))
      .flatMap((file) =>
        [
          ...fs
            .readFileSync(path.join(build, file), 'utf8')
            .matchAll(/\{([^}]*)\} from '\.\/DevicePushTokenAutoRegistration\.fx'/g),
        ].flatMap((match) => match[1].split(',').map((name) => name.trim()))
      );

    expect(imported.length).toBeGreaterThan(0);
    expect(Object.keys(require('../../push-token-registration-stub.js'))).toEqual(
      expect.arrayContaining([...new Set(imported)])
    );
  });
});

describe('native-empty-stub and empty-route-stub surface', () => {
  it('exports an empty object for the empty stub', () => {
    expect(require('../../native-empty-stub.js')).toEqual({});
  });

  it('exports a default route component that renders nothing', () => {
    const stub = require('../../empty-route-stub.js') as { default: () => unknown };
    expect(typeof stub.default).toBe('function');
    expect(stub.default()).toBeNull();
  });
});

describe('website locale copy is never imported by native code', () => {
  const SCANNED_ROOTS = ['app', 'components', 'hooks', 'utils', 'services', 'database', 'context'];
  const ALLOWED_DIRS = [
    path.join('app', '(website)'),
    path.join('components', 'website'),
    path.join('scripts'),
  ];
  const ALLOWED_FILES = [path.join('app', '+html.tsx'), path.join('lang', 'lang.ts')];
  const IMPORT_OF_WEBSITE_COPY = /locales\/[a-z-]+\/website[A-Za-z]*\.json/;

  function walk(dir: string, out: string[]) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'node_modules') walk(full, out);
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        out.push(full);
      }
    }
    return out;
  }

  it('finds no native-reachable file that imports a website locale file', () => {
    const offenders: string[] = [];

    for (const scanRoot of SCANNED_ROOTS) {
      for (const file of walk(path.join(ROOT, scanRoot), [])) {
        const rel = path.relative(ROOT, file);
        const allowed =
          ALLOWED_FILES.includes(rel) ||
          ALLOWED_DIRS.some((dir) => rel === dir || rel.startsWith(dir + path.sep));
        if (allowed) continue;
        if (IMPORT_OF_WEBSITE_COPY.test(fs.readFileSync(file, 'utf8'))) offenders.push(rel);
      }
    }

    expect(offenders).toEqual([]);
  });
});
