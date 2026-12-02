import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

type Market = { store: string; country: string; language: string; extra?: boolean };
type Locale = { play: string; apple: string; language: string; country: string; lang: string };
type Storefront = { country: string; language: string };
type AsoConfig = {
  appStoreId: string | null;
  playProfile: string;
  ascProfile: string;
  rankDepth: Record<string, number>;
  extraMarkets: Storefront[];
  markets: Market[];
  asc: { adsProfile: string | null; adAccount: string | null; genre: string | null };
};

const config = require('../aso/config') as {
  APPLE_STOREFRONTS: Record<string, number>;
  DEFAULTS: { rankDepth: Record<string, number>; topResultsStored: number };
  DEFAULT_EXTRA_MARKETS: Storefront[];
  LISTING_LOCALES: Locale[];
  STORES: string[];
  buildMarkets: (options: { extraMarkets?: Storefront[] }) => Market[];
  deepMerge: (base: unknown, override: unknown) => unknown;
  loadAsoConfig: (options?: {
    env?: Record<string, string | undefined>;
    configPath?: string;
    easPath?: string;
  }) => AsoConfig;
  localeForMarket: (market: Storefront) => Locale;
  marketKey: (market: Market) => string;
  readAppStoreIdFromEas: (easPath?: string) => string | null;
  selectMarkets: (
    options: { markets: Market[] },
    filter?: { store?: string; country?: string; language?: string }
  ) => Market[];
};

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'aso-config-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function missing(name = 'missing.json'): string {
  return path.join(dir, name);
}

async function writeFixture(name: string, content: unknown): Promise<string> {
  const file = path.join(dir, name);

  await writeFile(file, typeof content === 'string' ? content : JSON.stringify(content));

  return file;
}

async function writeConfig(aso: unknown): Promise<string> {
  return writeFixture('config.json', { aso });
}

describe('loadAsoConfig precedence', () => {
  it('uses the defaults when neither the environment nor a config file is given', () => {
    const loaded = config.loadAsoConfig({
      env: {},
      configPath: missing(),
      easPath: missing('eas.json'),
    });

    expect(loaded.appStoreId).toBeNull();
    expect(loaded.playProfile).toBe('musclog');
    expect(loaded.ascProfile).toBe('musclog');
    expect(loaded.rankDepth).toEqual({ 'app-store': 100, 'google-play': 30 });
    expect(loaded.asc).toEqual({ adsProfile: null, adAccount: null, genre: null });
    expect(loaded.markets).toHaveLength(28);
  });

  it('lets the config file override a default while keeping the sibling defaults', async () => {
    const configPath = await writeConfig({ rankDepth: { 'google-play': 50 }, trackTop: 5 });
    const loaded = config.loadAsoConfig({
      env: {},
      configPath,
      easPath: missing('eas.json'),
    });

    expect(loaded.rankDepth).toEqual({ 'app-store': 100, 'google-play': 50 });
    expect(loaded).toMatchObject({ trackTop: 5 });
  });

  it('replaces the default extra markets with an array from the config file', async () => {
    const configPath = await writeConfig({ extraMarkets: [{ country: 'in', language: 'en' }] });
    const loaded = config.loadAsoConfig({ env: {}, configPath, easPath: missing('eas.json') });

    expect(loaded.extraMarkets).toEqual([{ country: 'in', language: 'en' }]);
    expect(loaded.markets).toHaveLength(22);
  });

  it('uses the markets from the config file as they are', async () => {
    const markets = [{ store: 'app-store', country: 'us', language: 'en' }];
    const configPath = await writeConfig({ markets });
    const loaded = config.loadAsoConfig({ env: {}, configPath, easPath: missing('eas.json') });

    expect(loaded.markets).toEqual(markets);
  });

  it('ignores a config file that is not valid JSON and uses the defaults', async () => {
    const configPath = await writeFixture('broken.json', '{ not json');
    const loaded = config.loadAsoConfig({ env: {}, configPath, easPath: missing('eas.json') });

    expect(loaded.rankDepth).toEqual(config.DEFAULTS.rankDepth);
    expect(loaded.playProfile).toBe('musclog');
  });

  it('reads the app store id from eas.json when neither env nor the config file set it', async () => {
    const easPath = await writeFixture('eas.json', {
      submit: { production: { ios: { ascAppId: '6761234567' } } },
    });
    const loaded = config.loadAsoConfig({ env: {}, configPath: missing(), easPath });

    expect(loaded.appStoreId).toBe('6761234567');
  });

  it('prefers the config file app store id over eas.json', async () => {
    const easPath = await writeFixture('eas.json', {
      submit: { production: { ios: { ascAppId: '333' } } },
    });
    const configPath = await writeConfig({ appStoreId: '111' });
    const loaded = config.loadAsoConfig({ env: {}, configPath, easPath });

    expect(loaded.appStoreId).toBe('111');
  });

  it('prefers the environment app store id over the config file and eas.json', async () => {
    const easPath = await writeFixture('eas.json', {
      submit: { production: { ios: { ascAppId: '333' } } },
    });
    const configPath = await writeConfig({ appStoreId: '111' });
    const loaded = config.loadAsoConfig({
      env: { MUSCLOG_ASO_APP_STORE_ID: '222' },
      configPath,
      easPath,
    });

    expect(loaded.appStoreId).toBe('222');
  });

  it('prefers the environment profile and ad settings over the config file', async () => {
    const configPath = await writeConfig({
      playProfile: 'file-play',
      ascProfile: 'file-asc',
      asc: { adsProfile: 'file-ads', adAccount: 'file-account', genre: 'Health' },
    });
    const loaded = config.loadAsoConfig({
      env: {
        GPLAY_PROFILE: 'env-play',
        MUSCLOG_ASC_PROFILE: 'env-asc',
        MUSCLOG_ASO_ADS_PROFILE: 'env-ads',
        MUSCLOG_ASO_AD_ACCOUNT: 'env-account',
        MUSCLOG_ASO_GENRE: 'Sports',
      },
      configPath,
      easPath: missing('eas.json'),
    });

    expect(loaded.playProfile).toBe('env-play');
    expect(loaded.ascProfile).toBe('env-asc');
    expect(loaded.asc).toEqual({
      adsProfile: 'env-ads',
      adAccount: 'env-account',
      genre: 'Sports',
    });
  });

  it('uses the config file ad settings when the environment does not set them', async () => {
    const configPath = await writeConfig({
      asc: { adsProfile: 'file-ads', adAccount: 'file-account', genre: 'Health' },
    });
    const loaded = config.loadAsoConfig({ env: {}, configPath, easPath: missing('eas.json') });

    expect(loaded.asc).toEqual({
      adsProfile: 'file-ads',
      adAccount: 'file-account',
      genre: 'Health',
    });
  });
});

describe('deepMerge', () => {
  it('merges nested objects key by key and keeps untouched keys', () => {
    expect(config.deepMerge({ a: { b: 1, c: 2 }, z: true }, { a: { b: 3 } })).toEqual({
      a: { b: 3, c: 2 },
      z: true,
    });
  });

  it('replaces arrays instead of merging them', () => {
    expect(config.deepMerge({ list: [1, 2, 3] }, { list: [9] })).toEqual({ list: [9] });
  });

  it('replaces a scalar with an object and an object with a scalar', () => {
    expect(config.deepMerge({ a: 1 }, { a: { b: 2 } })).toEqual({ a: { b: 2 } });
    expect(config.deepMerge({ a: { b: 2 } }, { a: 5 })).toEqual({ a: 5 });
  });

  it('adds keys the base does not have', () => {
    expect(config.deepMerge({ a: 1 }, { b: { c: 1 } })).toEqual({ a: 1, b: { c: 1 } });
  });

  it('keeps the base when the override is undefined', () => {
    expect(config.deepMerge({ a: 1 }, undefined)).toEqual({ a: 1 });
  });

  it('does not mutate the base object', () => {
    const base = { a: { b: 1 } };

    config.deepMerge(base, { a: { b: 2 } });

    expect(base).toEqual({ a: { b: 1 } });
  });
});

describe('buildMarkets', () => {
  it('yields the ten listing locales and the extras for both stores', () => {
    const markets = config.buildMarkets({ extraMarkets: config.DEFAULT_EXTRA_MARKETS });

    expect(config.LISTING_LOCALES).toHaveLength(10);
    expect(config.STORES).toEqual(['app-store', 'google-play']);
    expect(markets).toHaveLength((10 + config.DEFAULT_EXTRA_MARKETS.length) * 2);

    for (const store of config.STORES) {
      for (const locale of config.LISTING_LOCALES) {
        expect(markets).toContainEqual({
          store,
          country: locale.country,
          language: locale.language,
        });
      }
    }
  });

  it('flags only the extra storefronts', () => {
    const markets = config.buildMarkets({ extraMarkets: config.DEFAULT_EXTRA_MARKETS });
    const extras = markets.filter((market) => market.extra);

    expect(extras).toHaveLength(config.DEFAULT_EXTRA_MARKETS.length * 2);
    expect(
      extras.every((market) =>
        config.DEFAULT_EXTRA_MARKETS.some(
          (extra) => extra.country === market.country && extra.language === market.language
        )
      )
    ).toBe(true);
  });

  it('adds nothing for an empty extra list', () => {
    expect(config.buildMarkets({ extraMarkets: [] })).toHaveLength(20);
  });

  it('does not duplicate a storefront that an extra repeats from the listing locales', () => {
    const markets = config.buildMarkets({ extraMarkets: [{ country: 'us', language: 'en' }] });

    expect(markets).toHaveLength(20);
    expect(markets.filter((market) => market.extra)).toHaveLength(0);
  });
});

describe('marketKey and localeForMarket', () => {
  it('builds a key from store, country and language', () => {
    expect(marketKeyOf({ store: 'app-store', country: 'us', language: 'en' })).toBe(
      'app-store:us-en'
    );
  });

  it('gives every market its own key', () => {
    const markets = config.buildMarkets({ extraMarkets: config.DEFAULT_EXTRA_MARKETS });
    const keys = new Set(markets.map((market) => config.marketKey(market)));

    expect(keys.size).toBe(markets.length);
  });

  it('maps each listing locale back to itself through its country', () => {
    for (const locale of config.LISTING_LOCALES) {
      const found = config.localeForMarket({ country: locale.country, language: locale.language });

      expect(found.play).toBe(locale.play);
      expect(found.apple).toBe(locale.apple);
    }
  });

  it('falls back to the language when the country is not a listing country', () => {
    expect(config.localeForMarket({ country: 'xx', language: 'pl' }).play).toBe('pl-PL');
  });

  it('falls back to en-US when neither country nor language is a listing locale', () => {
    expect(config.localeForMarket({ country: 'xx', language: 'zz' }).play).toBe('en-US');
  });

  it('maps an English extra storefront to en-US', () => {
    expect(config.localeForMarket({ country: 'gb', language: 'en' }).play).toBe('en-US');
  });
});

describe('selectMarkets', () => {
  const markets = config.buildMarkets({ extraMarkets: config.DEFAULT_EXTRA_MARKETS });
  const options = { markets };

  it('returns every market when no filter is given', () => {
    expect(config.selectMarkets(options)).toHaveLength(markets.length);
  });

  it('filters by store', () => {
    const selected = config.selectMarkets(options, { store: 'google-play' });

    expect(selected).toHaveLength(markets.length / 2);
    expect(selected.every((market) => market.store === 'google-play')).toBe(true);
  });

  it('lowercases the country filter before matching', () => {
    const selected = config.selectMarkets(options, { country: 'GB' });

    expect(selected.map((market) => market.store).sort()).toEqual(['app-store', 'google-play']);
    expect(selected.every((market) => market.country === 'gb')).toBe(true);
  });

  it('filters by language', () => {
    const selected = config.selectMarkets(options, { language: 'de' });

    expect(selected).toHaveLength(2);
    expect(selected.every((market) => market.language === 'de')).toBe(true);
  });

  it('combines store, country and language filters', () => {
    expect(
      config.selectMarkets(options, { store: 'app-store', country: 'de', language: 'de' })
    ).toEqual([{ store: 'app-store', country: 'de', language: 'de' }]);
  });

  it('returns a synthetic extra storefront for an unknown country in each store', () => {
    expect(config.selectMarkets(options, { country: 'in' })).toEqual([
      { store: 'app-store', country: 'in', language: 'en', extra: true },
      { store: 'google-play', country: 'in', language: 'en', extra: true },
    ]);
  });

  it('keeps the requested language for an unknown country', () => {
    expect(config.selectMarkets(options, { country: 'in', language: 'hi' })).toEqual([
      { store: 'app-store', country: 'in', language: 'hi', extra: true },
      { store: 'google-play', country: 'in', language: 'hi', extra: true },
    ]);
  });

  it('returns one synthetic storefront when the store is also given', () => {
    expect(config.selectMarkets(options, { store: 'google-play', country: 'in' })).toEqual([
      { store: 'google-play', country: 'in', language: 'en', extra: true },
    ]);
  });
});

describe('readAppStoreIdFromEas', () => {
  it('reads the numeric ascAppId from the production iOS submit profile', async () => {
    const easPath = await writeFixture('eas.json', {
      submit: { production: { ios: { ascAppId: '6761234567' } } },
    });

    expect(config.readAppStoreIdFromEas(easPath)).toBe('6761234567');
  });

  it('returns null for a non-numeric ascAppId', async () => {
    const easPath = await writeFixture('eas.json', {
      submit: { production: { ios: { ascAppId: 'abc' } } },
    });

    expect(config.readAppStoreIdFromEas(easPath)).toBeNull();
  });

  it('returns null when the submit profile is absent', async () => {
    const easPath = await writeFixture('eas.json', { build: {} });

    expect(config.readAppStoreIdFromEas(easPath)).toBeNull();
  });

  it('returns null when the file does not exist', () => {
    expect(config.readAppStoreIdFromEas(missing('eas.json'))).toBeNull();
  });
});

function marketKeyOf(market: Market): string {
  return config.marketKey(market);
}
