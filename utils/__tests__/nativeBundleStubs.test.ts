const fs = require('node:fs') as typeof import('node:fs');
const path = require('node:path') as typeof import('node:path');

const metroConfig = require('../../metro.config.js') as {
  resolver: {
    resolveRequest: (
      context: { resolveRequest: (...args: unknown[]) => unknown },
      moduleName: string,
      platform: string | null
    ) => { filePath: string; type: string };
  };
};

const ROOT = path.resolve(__dirname, '../..');
const EMPTY_STUB = path.resolve(ROOT, 'native-empty-stub.js');
const ROUTE_STUB = path.resolve(ROOT, 'web-route-stub.js');
const CNF_STUB = path.resolve(ROOT, 'cnf-food-table-stub.js');

function resolve(moduleName: string, platform: string | null) {
  const context = { resolveRequest: () => ({ filePath: moduleName, type: 'sourceFile' }) };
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

describe('native-empty-stub and web-route-stub surface', () => {
  it('exports an empty object for the empty stub', () => {
    expect(require('../../native-empty-stub.js')).toEqual({});
  });

  it('exports a default route component that renders nothing', () => {
    const stub = require('../../web-route-stub.js') as { default: () => unknown };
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
