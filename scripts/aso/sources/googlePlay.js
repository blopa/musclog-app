/**
 * Google Play's public storefront through the `google-play-scraper` library (MIT, a dev dependency only:
 * nothing here reaches the app bundle). The library reads the same public pages a browser does; Play's
 * markup changes now and then, which is why every call goes through this one adapter, the scheduler and
 * a cache, and why a failure degrades to "source unavailable" instead of stopping the run.
 *
 * Search order is a proxy for Play's own ranking (it varies by device, account and region). Search results
 * carry no rating count or install range, so competitor strength comes from `app()` details (cached).
 */
const HOST = 'play.google.com';
const HOUR_MS = 3_600_000;

function loadLibrary() {
  const library = require('google-play-scraper');

  return library.default ?? library;
}

/** Play's language parameter for a market ("pt" in Brazil is "pt-BR"). */
function playLanguage({ language, country }) {
  return language === 'pt' && country === 'br' ? 'pt-BR' : language;
}

function normalizePlayApp(raw, { observedAt = null, detailed = false } = {}) {
  return {
    store: 'google-play',
    appId: raw.appId,
    bundleId: raw.appId,
    title: raw.title ?? '',
    subtitle: raw.summary ?? null,
    developer: raw.developer ?? null,
    description: raw.description ?? null,
    releaseNotes: raw.recentChanges ?? null,
    version: raw.version ?? null,
    updatedAt: raw.updated ? new Date(raw.updated).toISOString() : null,
    releasedAt: raw.released ?? null,
    price: typeof raw.price === 'number' ? raw.price : null,
    priceLabel: raw.free === true ? 'Free' : (raw.priceText ?? null),
    currency: raw.currency ?? null,
    offersIap: typeof raw.offersIAP === 'boolean' ? raw.offersIAP : null,
    iapRange: raw.IAPRange ?? null,
    category: raw.genre ?? null,
    genres: raw.genre ? [raw.genre] : [],
    rating: typeof raw.score === 'number' ? raw.score : null,
    ratingCount: detailed && typeof raw.ratings === 'number' ? raw.ratings : null,
    languages: [],
    screenshots: raw.screenshots ?? [],
    installs: raw.installs ?? null,
    installsMin: typeof raw.minInstalls === 'number' ? raw.minInstalls : null,
    contentRating: raw.contentRating ?? null,
    url: raw.url ?? null,
    detailed,
    observedAt,
  };
}

/** Turns the library's message-only errors into the status the scheduler understands. */
function withStatus(error) {
  const status = String(error?.message ?? '').match(/\b(403|404|429|5\d\d)\b/)?.[1];

  if (status && !error.status) {
    error.status = Number(status);
  }

  return error;
}

function normalizePlayReview(raw, { appId, country, language }) {
  return {
    id: `google-play:${appId}:${raw.id}`,
    store: 'google-play',
    appId,
    country,
    rating: raw.score,
    title: raw.title ?? '',
    text: raw.text ?? '',
    version: raw.version ?? null,
    date: raw.date ? new Date(raw.date).toISOString().slice(0, 10) : null,
    language,
  };
}

function createGooglePlaySource({ scheduler, config, library = null, now = () => new Date() }) {
  const lib = () => library ?? loadLibrary();
  const hours = config.collection.cacheTtlHours;
  const call = (label, ttlHours, cacheKey, task) =>
    scheduler.run(
      HOST,
      async () => {
        try {
          return await task();
        } catch (error) {
          throw withStatus(error);
        }
      },
      { cacheKey, ttlMs: ttlHours * HOUR_MS, label }
    );

  async function search({ term, country, language, num = 30 }) {
    const lang = playLanguage({ language, country });
    const results = await call(
      `search "${term}" ${country}`,
      hours.search,
      JSON.stringify(['search', term, country, lang, num]),
      () => lib().search({ term, country, lang, num })
    );
    const observedAt = now().toISOString();

    return results.map((raw, index) => ({
      ...normalizePlayApp(raw, { observedAt }),
      rank: index + 1,
    }));
  }

  async function suggest({ term, country, language }) {
    const lang = playLanguage({ language, country });

    return call(
      `suggest "${term}" ${country}`,
      hours.hints,
      JSON.stringify(['suggest', term, country, lang]),
      () => lib().suggest({ term, country, lang })
    );
  }

  async function app({ appId, country, language }) {
    const lang = playLanguage({ language, country });
    const raw = await call(
      `app ${appId} ${country}`,
      hours.app,
      JSON.stringify(['app', appId, country, lang]),
      () => lib().app({ appId, country, lang })
    );

    return normalizePlayApp(raw, { observedAt: now().toISOString(), detailed: true });
  }

  async function reviews({ appId, country, language, num = 100 }) {
    const lang = playLanguage({ language, country });
    const raw = await call(
      `reviews ${appId} ${country}`,
      hours.reviews,
      JSON.stringify(['reviews', appId, country, lang, num]),
      () => lib().reviews({ appId, country, lang, num, sort: lib().sort.NEWEST })
    );

    return (raw.data ?? raw ?? []).map((item) =>
      normalizePlayReview(item, { appId, country, language })
    );
  }

  return { app, reviews, search, suggest };
}

module.exports = {
  createGooglePlaySource,
  normalizePlayApp,
  normalizePlayReview,
  playLanguage,
  withStatus,
};
