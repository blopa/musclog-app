/**
 * Configuration of the ASO research tooling (docs/ONLINE_PRESENCE.md → App store optimization).
 * Reuses the online-presence paths and config file: `.presence/config.json` may hold an `aso` block, and
 * environment variables beat the file, which beats these defaults. Nothing here is secret.
 */
const fs = require('node:fs');
const path = require('node:path');

const {
  CONFIG_PATH,
  PLAY_PACKAGE,
  PRESENCE_DIR,
  REPO_ROOT,
  addDays,
  isoDay,
} = require('../presence/config');

const ASO_DIR = path.join(PRESENCE_DIR, 'aso');
const BUNDLE_ID = 'com.werules.logger';
const STORES = ['app-store', 'google-play'];

/** One row per listing locale: the Play folder, the App Store folder, and the storefront that locale targets. */
const LISTING_LOCALES = [
  { play: 'en-US', apple: 'en-US', language: 'en', country: 'us', lang: 'en_us' },
  { play: 'es-ES', apple: 'es-ES', language: 'es', country: 'es', lang: 'es_es' },
  { play: 'nl-NL', apple: 'nl-NL', language: 'nl', country: 'nl', lang: 'nl_nl' },
  { play: 'pt-BR', apple: 'pt-BR', language: 'pt', country: 'br', lang: 'pt_br' },
  { play: 'ru-RU', apple: 'ru', language: 'ru', country: 'ru', lang: 'ru_ru' },
  { play: 'de-DE', apple: 'de-DE', language: 'de', country: 'de', lang: 'de_de' },
  { play: 'fr-FR', apple: 'fr-FR', language: 'fr', country: 'fr', lang: 'fr_fr' },
  { play: 'it-IT', apple: 'it', language: 'it', country: 'it', lang: 'it_it' },
  { play: 'pl-PL', apple: 'pl', language: 'pl', country: 'pl', lang: 'pl_pl' },
  { play: 'tr-TR', apple: 'tr', language: 'tr', country: 'tr', lang: 'tr_tr' },
];

/** Storefronts beyond the ten listing locales: same language, another country. */
const DEFAULT_EXTRA_MARKETS = [
  { country: 'gb', language: 'en' },
  { country: 'ca', language: 'en' },
  { country: 'au', language: 'en' },
  { country: 'mx', language: 'es' },
];

/** Apple's storefront ids, used by the autocomplete endpoint (X-Apple-Store-Front). */
const APPLE_STOREFRONTS = {
  us: 143441,
  fr: 143442,
  de: 143443,
  gb: 143444,
  it: 143450,
  nl: 143452,
  es: 143454,
  ca: 143455,
  au: 143460,
  mx: 143468,
  ru: 143469,
  pl: 143478,
  tr: 143480,
  br: 143503,
};

const DEFAULTS = {
  bundleId: BUNDLE_ID,
  playPackage: PLAY_PACKAGE,
  appStoreId: null,
  extraMarkets: DEFAULT_EXTRA_MARKETS,
  markets: null,
  rankDepth: { 'app-store': 100, 'google-play': 30 },
  topResultsStored: 20,
  difficultyTopN: 10,
  trackTop: 15,
  collection: {
    timeoutMs: 20_000,
    retries: 3,
    baseDelayMs: 1_000,
    maxDelayMs: 30_000,
    requestBudget: 1_500,
    blockAfter: 3,
    minObservationHours: 20,
    hosts: {
      'itunes.apple.com': { concurrency: 1, minIntervalMs: 3_100 },
      'search.itunes.apple.com': { concurrency: 1, minIntervalMs: 1_000 },
      'apps.apple.com': { concurrency: 1, minIntervalMs: 1_500 },
      'play.google.com': { concurrency: 1, minIntervalMs: 1_500 },
      default: { concurrency: 1, minIntervalMs: 1_000 },
    },
    cacheTtlHours: { search: 12, hints: 72, app: 24, reviews: 24, lookup: 24, page: 48 },
  },
  staleAfterDays: { rankings: 3, competitors: 10, reviews: 10, keywords: 14, firstParty: 10 },
  retentionDays: { rankings: 730, competitors: 730, reviews: 365, keywords: 730, cache: 14 },
  weights: {
    opportunity: { relevance: 0.3, popularity: 0.25, ease: 0.2, headroom: 0.15, intent: 0.1 },
    difficulty: {
      titleMatch: 0.25,
      authority: 0.3,
      incumbency: 0.2,
      installTier: 0.1,
      competitors: 0.15,
      stability: 0.1,
    },
    popularity: { position: 0.4, prefix: 0.4, persistence: 0.2 },
  },
  incumbency: { appStoreRatings: 100_000, googlePlayInstalls: 1_000_000 },
  minRelevance: 0.2,
  asc: { adsProfile: null, adAccount: null, genre: null },
};

function readFileConfig(configPath = CONFIG_PATH) {
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8')).aso ?? {};
  } catch {
    return {};
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Objects merge key by key; arrays and scalars from the override replace the base. */
function deepMerge(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override === undefined ? base : override;
  }

  const merged = { ...base };

  for (const [key, value] of Object.entries(override)) {
    merged[key] = key in base ? deepMerge(base[key], value) : value;
  }

  return merged;
}

function readAppStoreIdFromEas(easPath = path.join(REPO_ROOT, 'eas.json')) {
  try {
    const id = JSON.parse(fs.readFileSync(easPath, 'utf8'))?.submit?.production?.ios?.ascAppId;

    return /^\d+$/.test(String(id)) ? String(id) : null;
  } catch {
    return null;
  }
}

function marketKey(market) {
  return `${market.store}:${market.country}-${market.language}`;
}

/** Every storefront to research: the listing locales plus the extras, once per store. */
function buildMarkets(config) {
  const base = LISTING_LOCALES.map(({ language, country }) => ({ country, language }));
  const extras = (config.extraMarkets ?? []).map((market) => ({ ...market, extra: true }));
  const countries = [...base, ...extras];
  const seen = new Set();
  const markets = [];

  for (const store of STORES) {
    for (const market of countries) {
      const entry = { store, ...market };
      const key = marketKey(entry);

      if (!seen.has(key)) {
        seen.add(key);
        markets.push(entry);
      }
    }
  }

  return markets;
}

function loadAsoConfig({ env = process.env, configPath = CONFIG_PATH, easPath } = {}) {
  const merged = deepMerge(DEFAULTS, readFileConfig(configPath));
  const adsProfile = env.MUSCLOG_ASO_ADS_PROFILE || merged.asc.adsProfile || null;
  const config = {
    ...merged,
    appStoreId: env.MUSCLOG_ASO_APP_STORE_ID || merged.appStoreId || readAppStoreIdFromEas(easPath),
    playProfile: env.GPLAY_PROFILE || merged.playProfile || 'musclog',
    ascProfile: env.MUSCLOG_ASC_PROFILE || merged.ascProfile || 'musclog',
    asc: {
      ...merged.asc,
      adsProfile,
      adAccount: env.MUSCLOG_ASO_AD_ACCOUNT || merged.asc.adAccount || null,
      genre: env.MUSCLOG_ASO_GENRE || merged.asc.genre || null,
    },
  };

  config.markets = merged.markets ?? buildMarkets(config);

  return config;
}

/** Narrows the markets by the CLI's --store, --country and --language. */
function selectMarkets(config, { store, country, language } = {}) {
  const wanted = (value) => (value ? String(value).toLowerCase() : null);
  const [s, c, l] = [wanted(store), wanted(country), wanted(language)];
  const selected = config.markets.filter(
    (market) =>
      (!s || market.store === s) && (!c || market.country === c) && (!l || market.language === l)
  );

  if (selected.length > 0 || !c) {
    return selected;
  }

  // A country outside the defaults is still a valid storefront to research (e.g. `--country in`).
  const stores = s ? [s] : STORES;
  const known = LISTING_LOCALES.find((locale) => locale.country === c);

  return stores.map((storeName) => ({
    store: storeName,
    country: c,
    language: l ?? known?.language ?? 'en',
    extra: true,
  }));
}

function localeForMarket(market) {
  return (
    LISTING_LOCALES.find((locale) => locale.country === market.country) ??
    LISTING_LOCALES.find((locale) => locale.language === market.language) ??
    LISTING_LOCALES[0]
  );
}

module.exports = {
  APPLE_STOREFRONTS,
  ASO_DIR,
  BUNDLE_ID,
  DEFAULTS,
  DEFAULT_EXTRA_MARKETS,
  LISTING_LOCALES,
  STORES,
  addDays,
  buildMarkets,
  deepMerge,
  isoDay,
  loadAsoConfig,
  localeForMarket,
  marketKey,
  readAppStoreIdFromEas,
  selectMarkets,
};
