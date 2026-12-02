/**
 * Keyword rank observation and history.
 *
 * An observation is one search for one keyword in one storefront, with the position of Musclog in the
 * result window and the strongest competitors that were there. Its `status` keeps four cases apart:
 *
 *   ranked        the app is at `rank` within the first `depth` results
 *   not_in_depth  the search worked and the app is not in the first `depth` results (does not mean it is
 *                 absent from the store's full results)
 *   not_listed    the app is not available in that storefront, so it cannot rank there
 *   failed        the request failed; nothing is known (never read as "not ranking")
 *
 * `method` says what the number is: a proxy from the public search endpoints, not the in-app ranking.
 */
const { normalizeKeyword } = require('./keywords');

const RANK_METHODS = {
  'app-store': {
    source: 'itunes-search-api',
    kind: 'proxy',
    note: "Order of the iTunes Search API results. Apple's in-app search can differ (personalisation, ads, newer signals).",
  },
  'google-play': {
    source: 'google-play-scraper-search',
    kind: 'proxy',
    note: "Order of Google Play's public web search. Play's own ranking varies by device, account and region.",
  },
};

const DAY_MS = 86_400_000;

function isOwn(result, ownIds) {
  return ownIds.some(
    (id) => String(result.appId) === String(id) || (result.bundleId && result.bundleId === id)
  );
}

function compactResult(result) {
  return {
    rank: result.rank,
    appId: result.appId,
    title: result.title,
    developer: result.developer ?? null,
    rating: result.rating ?? null,
    ratingCount: result.ratingCount ?? null,
    installsMin: result.installsMin ?? null,
  };
}

function seriesKey(observation) {
  return [
    observation.store,
    observation.country,
    observation.language,
    normalizeKeyword(observation.keyword, observation.language).key,
  ].join('|');
}

function observationKey(observation) {
  return `${seriesKey(observation)}|${observation.collectedAt}`;
}

function buildObservation({
  store,
  market,
  keyword,
  results = [],
  ownIds,
  depth,
  runId,
  collectedAt,
  topStored = 20,
  listed = true,
  error = null,
}) {
  const base = {
    schema: 1,
    store,
    country: market.country,
    language: market.language,
    keyword,
    collectedAt,
    depth,
    appId: ownIds[0],
    runId,
    method: RANK_METHODS[store],
  };

  if (error) {
    return {
      ...base,
      status: 'failed',
      rank: null,
      error: String(error).slice(0, 300),
      results: [],
    };
  }

  const window = results.slice(0, depth);
  const own = window.find((result) => isOwn(result, ownIds));
  let status = own ? 'ranked' : 'not_in_depth';

  if (!listed && !own) {
    status = 'not_listed';
  }

  return {
    ...base,
    status,
    rank: own?.rank ?? null,
    resultCount: results.length,
    results: window.slice(0, topStored).map(compactResult),
  };
}

/**
 * Observes every keyword of one market, one at a time, through `search(term)`. A keyword already observed
 * recently (`recentKeys`) or finished in an earlier part of this run (`isDone`) is skipped. A blocked host
 * or an exhausted budget stops the market and says why.
 */
async function observeMarket({
  store,
  market,
  keywords,
  ownIds,
  depth,
  search,
  isListed = async () => true,
  runId,
  now = () => new Date(),
  topStored = 20,
  recentKeys = new Set(),
  isDone = () => false,
  onObservation = () => {},
}) {
  const observations = [];
  let stopped = null;
  let listed = true;

  try {
    listed = await isListed();
  } catch {
    listed = true;
  }

  for (const keyword of keywords) {
    const collectedAt = now().toISOString();
    const key = seriesKey({ store, country: market.country, language: market.language, keyword });

    if (isDone(key) || recentKeys.has(key)) {
      continue;
    }

    let observation;

    try {
      const results = await search(keyword);

      observation = buildObservation({
        store,
        market,
        keyword,
        results,
        ownIds,
        depth,
        runId,
        collectedAt,
        topStored,
        listed,
      });
    } catch (error) {
      if (error.code === 'blocked' || error.code === 'budget') {
        stopped = error.message;
        break;
      }

      observation = buildObservation({
        store,
        market,
        keyword,
        ownIds,
        depth,
        runId,
        collectedAt,
        error: error.message,
      });
    }

    observations.push(observation);
    onObservation(observation, key);
  }

  return { observations, stopped };
}

/** An illustrative position weight (not measured click-through): how much of a result list's attention a rank keeps. */
function positionWeight(rank) {
  if (rank === null || rank === undefined) {
    return 0;
  }

  if (rank <= 1) {
    return 1;
  }

  if (rank === 2) {
    return 0.7;
  }

  if (rank === 3) {
    return 0.5;
  }

  if (rank <= 5) {
    return 0.3;
  }

  if (rank <= 10) {
    return 0.15;
  }

  if (rank <= 20) {
    return 0.05;
  }

  return rank <= 50 ? 0.01 : 0;
}

function stdev(values) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;

  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

function bucketsFor(rank, depth) {
  return {
    top3: rank <= 3,
    top10: rank <= 10,
    top20: rank <= 20 && depth >= 20,
    top50: rank <= 50 && depth >= 50,
  };
}

function overtakers(previous, latest, ownCompetitorIds) {
  if (previous.status !== 'ranked' || latest.status !== 'ranked') {
    return [];
  }

  const before = new Map(previous.results.map((result) => [result.appId, result.rank]));

  return latest.results
    .filter(
      (result) =>
        result.rank < latest.rank &&
        before.has(result.appId) &&
        before.get(result.appId) > previous.rank &&
        (ownCompetitorIds.size === 0 || ownCompetitorIds.has(result.appId))
    )
    .map((result) => ({
      appId: result.appId,
      title: result.title,
      from: before.get(result.appId),
      to: result.rank,
    }));
}

/**
 * Ranking history per keyword series: the latest state, the change since the previous measured
 * observation, and the lists the report quotes. `failed` observations never count as a rank.
 */
function analyzeRankings(observations, { now = new Date(), competitorIds = new Set() } = {}) {
  const bySeries = new Map();

  for (const observation of [...observations].sort((a, b) =>
    a.collectedAt.localeCompare(b.collectedAt)
  )) {
    const key = seriesKey(observation);

    bySeries.set(key, [...(bySeries.get(key) ?? []), observation]);
  }

  const series = [];

  for (const [key, history] of bySeries) {
    const measured = history.filter(
      (entry) => entry.status === 'ranked' || entry.status === 'not_in_depth'
    );
    const latest = measured.at(-1) ?? null;
    const previous = measured.at(-2) ?? null;
    const lastAttempt = history.at(-1);
    const rankValue = (entry) => entry.rank ?? entry.depth + 1;
    const delta =
      latest && previous && latest.status === 'ranked' && previous.status === 'ranked'
        ? previous.rank - latest.rank
        : null;
    const recent = measured.slice(-7);

    series.push({
      key,
      store: lastAttempt.store,
      country: lastAttempt.country,
      language: lastAttempt.language,
      keyword: lastAttempt.keyword,
      observations: history.length,
      lastAttemptAt: lastAttempt.collectedAt,
      lastAttemptStatus: lastAttempt.status,
      latest: latest && {
        status: latest.status,
        rank: latest.rank,
        depth: latest.depth,
        at: latest.collectedAt,
      },
      previous: previous && {
        status: previous.status,
        rank: previous.rank,
        at: previous.collectedAt,
      },
      delta,
      newlyRanked: Boolean(latest?.status === 'ranked' && previous?.status === 'not_in_depth'),
      lost: Boolean(latest?.status === 'not_in_depth' && previous?.status === 'ranked'),
      buckets: latest?.status === 'ranked' ? bucketsFor(latest.rank, latest.depth) : null,
      nearMiss:
        latest?.status === 'ranked' && latest.rank > 3 && latest.rank <= 20
          ? { to: latest.rank <= 10 ? 'top3' : 'top10', rank: latest.rank }
          : null,
      volatility: recent.length >= 3 ? Math.round(stdev(recent.map(rankValue)) * 10) / 10 : null,
      overtakenBy: latest && previous ? overtakers(previous, latest, competitorIds) : [],
      ageDays: Math.floor((now.getTime() - Date.parse(lastAttempt.collectedAt)) / DAY_MS),
      topResults: latest?.results ?? lastAttempt.results ?? [],
    });
  }

  return series;
}

/** Totals per store (and everywhere) from analyzed series. Derived: see the visibility definition in the docs. */
function summarizeRankings(series, { popularityOf = () => null } = {}) {
  const stores = {};

  for (const entry of series) {
    const summary = (stores[entry.store] ??= {
      tracked: 0,
      measured: 0,
      ranked: 0,
      notInDepth: 0,
      failedLast: 0,
      notListed: 0,
      top3: 0,
      top10: 0,
      top20: 0,
      top50: 0,
      weightedShare: 0,
      weightTotal: 0,
    });

    summary.tracked += 1;

    if (entry.lastAttemptStatus === 'failed') {
      summary.failedLast += 1;
    }

    if (entry.lastAttemptStatus === 'not_listed') {
      summary.notListed += 1;
    }

    if (!entry.latest) {
      continue;
    }

    summary.measured += 1;

    const weight = popularityOf(entry) ?? 50;

    summary.weightTotal += weight;

    if (entry.latest.status === 'ranked') {
      summary.ranked += 1;
      summary.weightedShare += weight * positionWeight(entry.latest.rank);

      for (const bucket of ['top3', 'top10', 'top20', 'top50']) {
        summary[bucket] += entry.buckets[bucket] ? 1 : 0;
      }
    } else {
      summary.notInDepth += 1;
    }
  }

  for (const summary of Object.values(stores)) {
    summary.visibilityIndex =
      summary.weightTotal > 0
        ? Math.round((summary.weightedShare / summary.weightTotal) * 1000) / 10
        : null;
    delete summary.weightedShare;
    delete summary.weightTotal;
  }

  return stores;
}

module.exports = {
  RANK_METHODS,
  analyzeRankings,
  buildObservation,
  compactResult,
  observationKey,
  observeMarket,
  positionWeight,
  seriesKey,
  summarizeRankings,
};
