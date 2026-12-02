/**
 * Apple's public storefront data, read-only and unauthenticated:
 *
 *   - iTunes Search and Lookup API (official, documented; Apple says roughly 20 calls a minute, which the
 *     scheduler's default interval respects). Its result ORDER is a proxy for the App Store's own search,
 *     not the in-app ranking (no personalisation, no ads).
 *   - The customer-reviews RSS feed (public, minimal fields; reviewer names are dropped here).
 *   - The public product page, for the subtitle the API does not carry (best effort: Apple changes that
 *     page's markup, and the subtitle then reads null).
 *   - The search-hint (autocomplete) endpoint: NOT documented by Apple. It is used only for keyword
 *     discovery, is cached and throttled, and a failure there never stops anything else.
 */
const { APPLE_STOREFRONTS } = require('../config');
const { fetchJson, fetchText, queryString } = require('../http');

const SEARCH_HOST = 'itunes.apple.com';
const HINTS_HOST = 'search.itunes.apple.com';
const PAGE_HOST = 'apps.apple.com';
const SEARCH_LIMIT_MAX = 200;
const HOUR_MS = 3_600_000;

function unescapeXml(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&');
}

/** One iTunes result as the common app record every store maps to. */
function normalizeItunesApp(raw, { observedAt = null } = {}) {
  return {
    store: 'app-store',
    appId: String(raw.trackId),
    bundleId: raw.bundleId ?? null,
    title: raw.trackName ?? '',
    subtitle: null,
    developer: raw.sellerName ?? raw.artistName ?? null,
    description: raw.description ?? null,
    releaseNotes: raw.releaseNotes ?? null,
    version: raw.version ?? null,
    updatedAt: raw.currentVersionReleaseDate ?? null,
    releasedAt: raw.releaseDate ?? null,
    price: typeof raw.price === 'number' ? raw.price : null,
    priceLabel: raw.formattedPrice ?? null,
    currency: raw.currency ?? null,
    category: raw.primaryGenreName ?? null,
    genres: raw.genres ?? [],
    rating: raw.averageUserRating ?? null,
    ratingCount: raw.userRatingCount ?? null,
    languages: raw.languageCodesISO2A ?? [],
    screenshots: [...(raw.screenshotUrls ?? []), ...(raw.ipadScreenshotUrls ?? [])],
    installs: null,
    contentRating: raw.contentAdvisoryRating ?? null,
    url: raw.trackViewUrl ?? null,
    observedAt,
  };
}

/** Parses the property-list XML the hints endpoint answers with, in the order Apple lists them. */
function parseHints(xml) {
  const terms = [];

  for (const match of String(xml).matchAll(/<key>term<\/key>\s*<string>([\s\S]*?)<\/string>/g)) {
    terms.push(unescapeXml(match[1]).trim());
  }

  return terms.filter(Boolean);
}

/** The subtitle of `appId` from the product page's embedded JSON, or null. */
function parseSubtitle(html, appId) {
  const match = String(html).match(
    /<script type="application\/json" id="serialized-server-data">([\s\S]*?)<\/script>/
  );

  if (!match) {
    return null;
  }

  let data;

  try {
    data = JSON.parse(match[1]);
  } catch {
    return null;
  }

  let found = null;
  const visit = (node) => {
    if (found !== null || node === null || typeof node !== 'object') {
      return;
    }

    if (
      typeof node.subtitle === 'string' &&
      String(node.adamId ?? node.id) === String(appId) &&
      node.title
    ) {
      found = node.subtitle;

      return;
    }

    for (const value of Array.isArray(node) ? node : Object.values(node)) {
      visit(value);
    }
  };

  visit(data);

  return found;
}

/** The RSS feed's entries as reviews. Reviewer names and ids are not kept. */
function normalizeAppleReviews(feed, { appId, country }) {
  const entries = [feed?.feed?.entry ?? []].flat();

  return entries
    .filter((entry) => entry['im:rating'])
    .map((entry) => ({
      id: `app-store:${appId}:${entry.id?.label ?? ''}`,
      store: 'app-store',
      appId: String(appId),
      country,
      rating: Number(entry['im:rating'].label),
      title: entry.title?.label ?? '',
      text: entry.content?.label ?? '',
      version: entry['im:version']?.label ?? null,
      date: String(entry.updated?.label ?? '').slice(0, 10) || null,
      language: null,
    }));
}

function createItunesSource({ scheduler, config, now = () => new Date() }) {
  const ttl = (hours) => hours * HOUR_MS;
  const hours = config.collection.cacheTtlHours;

  async function search({ term, country, lang, limit = 100 }) {
    const url = `https://${SEARCH_HOST}/search?${queryString({
      term,
      country,
      entity: 'software',
      limit: Math.min(limit, SEARCH_LIMIT_MAX),
      lang,
    })}`;
    const payload = await scheduler.run(SEARCH_HOST, ({ signal }) => fetchJson(url, { signal }), {
      cacheKey: url,
      ttlMs: ttl(hours.search),
      label: `search "${term}" ${country}`,
    });
    const observedAt = now().toISOString();

    return (payload.results ?? []).map((raw, index) => ({
      ...normalizeItunesApp(raw, { observedAt }),
      rank: index + 1,
    }));
  }

  async function lookup({ id, bundleId, country }) {
    const url = `https://${SEARCH_HOST}/lookup?${queryString({ id, bundleId, country, entity: 'software' })}`;
    const payload = await scheduler.run(SEARCH_HOST, ({ signal }) => fetchJson(url, { signal }), {
      cacheKey: url,
      ttlMs: ttl(hours.lookup),
      label: `lookup ${id ?? bundleId} ${country}`,
    });

    return (payload.results ?? []).map((raw) =>
      normalizeItunesApp(raw, { observedAt: now().toISOString() })
    );
  }

  async function hints({ term, country }) {
    const storefront = APPLE_STOREFRONTS[country];

    if (!storefront) {
      throw new Error(`No known App Store storefront id for country "${country}".`);
    }

    const url = `https://${HINTS_HOST}/WebObjects/MZSearchHints.woa/wa/hints?${queryString({
      clientApplication: 'Software',
      term,
    })}`;
    const xml = await scheduler.run(
      HINTS_HOST,
      ({ signal }) =>
        fetchText(url, { signal, headers: { 'X-Apple-Store-Front': `${storefront}-1,29` } }),
      {
        cacheKey: `${country}|${url}`,
        ttlMs: ttl(hours.hints),
        label: `hints "${term}" ${country}`,
      }
    );

    return parseHints(xml);
  }

  async function subtitle({ appId, country, slug = 'app' }) {
    const url = `https://${PAGE_HOST}/${country}/app/${slug}/id${appId}`;
    const html = await scheduler.run(PAGE_HOST, ({ signal }) => fetchText(url, { signal }), {
      cacheKey: url,
      ttlMs: ttl(hours.page),
      label: `product page ${appId} ${country}`,
    });

    return parseSubtitle(html, appId);
  }

  async function reviews({ appId, country, pages = 2 }) {
    const collected = [];

    for (let page = 1; page <= pages; page += 1) {
      const url = `https://${SEARCH_HOST}/${country}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
      const feed = await scheduler.run(SEARCH_HOST, ({ signal }) => fetchJson(url, { signal }), {
        cacheKey: url,
        ttlMs: ttl(hours.reviews),
        label: `reviews ${appId} ${country} p${page}`,
      });
      const batch = normalizeAppleReviews(feed, { appId, country });

      collected.push(...batch);

      if (batch.length < 50) {
        break;
      }
    }

    return collected;
  }

  return { hints, lookup, reviews, search, subtitle };
}

module.exports = {
  createItunesSource,
  normalizeAppleReviews,
  normalizeItunesApp,
  parseHints,
  parseSubtitle,
};
