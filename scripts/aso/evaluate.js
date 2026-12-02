/**
 * Joins what is known about each keyword of a market (the keyword record, the ranking history, the
 * competitor set, official popularity when connected) into one evaluated row with its scores. Pure.
 */
const { classifyKeyword, normalizeKeyword } = require('./keywords');
const { seriesKey } = require('./rankings');
const { estimateDifficulty, estimatePopularity, scoreOpportunity } = require('./scoring');

/**
 * `keywordRecord` is a market's stored record; `seriesByKey` maps `seriesKey` to its analyzed ranking
 * series; `official` maps a keyword key to `{ value, source }`; `trackedSeeds` are keywords that are
 * always evaluated even before they were observed anywhere.
 */
function evaluateMarket({
  market,
  keywordRecord,
  seriesByKey = new Map(),
  previousTopByKey = new Map(),
  competitors = [],
  competitorIds = new Set(),
  official = new Map(),
  firstParty = new Map(),
  trackedSeeds = [],
  config,
  runsObserved = 1,
}) {
  const { store, country, language } = market;
  const universe = new Map();

  for (const [key, entry] of Object.entries(keywordRecord?.keywords ?? {})) {
    universe.set(key, { keyword: entry.keyword, entry });
  }

  for (const seed of trackedSeeds) {
    const normalized = normalizeKeyword(seed, language);

    if (!universe.has(normalized.key)) {
      universe.set(normalized.key, { keyword: normalized.display, entry: null });
    }
  }

  for (const [key, series] of seriesByKey) {
    const [seriesStore, seriesCountry, seriesLanguage, keywordKey] = key.split('|');

    if (
      seriesStore === store &&
      seriesCountry === country &&
      seriesLanguage === language &&
      !universe.has(keywordKey)
    ) {
      universe.set(keywordKey, { keyword: series.keyword, entry: null });
    }
  }

  const rows = [];

  for (const [key, { keyword, entry }] of universe) {
    const classification = classifyKeyword(keyword, { language, competitors });
    const series = seriesByKey.get(seriesKey({ store, country, language, keyword }));
    const ranking = series?.latest
      ? {
          status: series.latest.status,
          rank: series.latest.rank,
          depth: series.latest.depth,
          at: series.latest.at,
          delta: series.delta,
        }
      : null;
    const popularity = estimatePopularity({
      entry,
      official: official.get(key) ?? null,
      runsObserved,
      weights: config.weights.popularity,
    });
    const difficulty = series
      ? estimateDifficulty({
          keyword,
          store,
          topResults: series.topResults,
          previousTop: previousTopByKey.get(series.key) ?? null,
          competitorIds,
          config,
        })
      : null;
    const opportunity = scoreOpportunity({
      classification,
      popularity,
      difficulty,
      ranking,
      config,
    });

    rows.push({
      store,
      country,
      language,
      keyword,
      key,
      cluster: classification.cluster,
      intent: classification.intent,
      relevance: classification.relevance,
      brand: classification.brand,
      sources: entry?.sources ?? ['seed'],
      popularity,
      difficulty,
      ranking,
      opportunity,
      firstParty: firstParty.get(key) ?? null,
    });
  }

  return rows;
}

/** Highest opportunity first; rows without one (off-topic, no data) last. Confidence breaks ties. */
function rankByOpportunity(rows) {
  const weight = { high: 3, medium: 2, low: 1 };

  return [...rows].sort((a, b) => {
    const left = a.opportunity?.value ?? -1;
    const right = b.opportunity?.value ?? -1;

    return (
      right - left ||
      (weight[b.opportunity?.confidence] ?? 0) - (weight[a.opportunity?.confidence] ?? 0) ||
      a.keyword.localeCompare(b.keyword)
    );
  });
}

/**
 * Searches where a known competitor is in the first results and Musclog is not. A competitor present at
 * rank 1 to `within` is a lead, not proof the keyword is worth targeting.
 */
function findKeywordGaps(seriesList, { competitorNames, within = 5 }) {
  const gaps = [];

  for (const series of seriesList) {
    if (!series.latest || series.latest.status === 'ranked') {
      continue;
    }

    const present = series.topResults
      .filter((result) => result.rank <= within && competitorNames.has(result.appId))
      .map((result) => competitorNames.get(result.appId));

    if (present.length > 0) {
      gaps.push({
        store: series.store,
        country: series.country,
        language: series.language,
        keyword: series.keyword,
        ourStatus: series.latest.status,
        competitors: [...new Set(present)],
      });
    }
  }

  return gaps;
}

module.exports = { evaluateMarket, findKeywordGaps, rankByOpportunity };
