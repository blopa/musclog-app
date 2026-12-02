/**
 * Transparent keyword scores: popularity, difficulty, opportunity. Every score comes with the signals it
 * was computed from, a confidence, and the components that were missing. Missing data is unknown, never
 * zero: absent components are left out and the weights of the rest are renormalised.
 *
 * These help decide what to LOOK AT next. They are not search volumes, and the formulas are documented
 * in docs/ONLINE_PRESENCE.md → App store optimization → Scores.
 */
const { DEFAULTS } = require('./config');
const { autocompleteSignals } = require('./keywords');
const { positionWeight } = require('./rankings');

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const round = (value, digits = 0) => Math.round(value * 10 ** digits) / 10 ** digits;

function median(values) {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Weighted mean over the components that exist, plus how much of the total weight was present. */
function weighted(components, weights) {
  let sum = 0;
  let present = 0;
  let total = 0;
  const missing = [];

  for (const [name, weight] of Object.entries(weights)) {
    total += weight;

    const value = components[name];

    if (value === null || value === undefined || Number.isNaN(value)) {
      missing.push(name);
      continue;
    }

    sum += weight * value;
    present += weight;
  }

  return {
    value: present > 0 ? sum / present : null,
    coverage: total > 0 ? present / total : 0,
    missing,
  };
}

function confidenceLabel(value) {
  if (value >= 0.8) {
    return 'high';
  }

  return value >= 0.55 ? 'medium' : 'low';
}

/**
 * Relative popularity, 0 to 100, with its kind: `official-relative` (Apple Ads, when connected) or
 * `heuristic-autocomplete` (how early and how reliably a term shows in store autocomplete). Never a volume.
 */
function estimatePopularity({
  entry = null,
  official = null,
  runsObserved = 1,
  weights = DEFAULTS.weights.popularity,
} = {}) {
  if (official && Number.isFinite(official.value)) {
    return {
      value: round(official.value),
      kind: 'official-relative',
      source: official.source ?? 'apple-ads',
      confidence: 'high',
      signals: { official: official.value },
    };
  }

  const signals = autocompleteSignals(entry, { runsObserved });

  if (!signals) {
    return null;
  }

  if (!signals.present) {
    return {
      value: 0,
      kind: 'heuristic-autocomplete',
      source: 'store-autocomplete',
      confidence: 'low',
      signals,
    };
  }

  const components = {
    position: 1 - clamp(signals.bestPosition / 10),
    prefix:
      signals.minPrefixLen === null
        ? null
        : clamp(1 - (signals.minPrefixLen - 1) / Math.max(signals.keywordLength, 1)),
    persistence: signals.persistence,
  };
  const mix = weighted(components, weights);
  const evidence = Math.min(1, signals.observations / 5);
  const confidence = clamp(mix.coverage * (0.5 + 0.5 * evidence) + (signals.probed ? 0.15 : 0));

  return {
    value: round(mix.value * 100),
    kind: 'heuristic-autocomplete',
    source: 'store-autocomplete',
    confidence: confidenceLabel(confidence),
    signals: { ...signals, components },
    missing: mix.missing,
  };
}

function normalizedStrength(result, store) {
  if (store === 'app-store') {
    return result.ratingCount === null || result.ratingCount === undefined
      ? null
      : clamp(Math.log10(1 + result.ratingCount) / 6);
  }

  if (typeof result.ratingCount === 'number') {
    return clamp(Math.log10(1 + result.ratingCount) / 6);
  }

  return typeof result.installsMin === 'number'
    ? clamp(Math.log10(1 + result.installsMin) / 9)
    : null;
}

/**
 * Difficulty, 0 to 100, from who holds the first results for a keyword. `topResults` come from the latest
 * observation (with strength fields where the store provides them); `previousTop` is the one before it.
 */
function estimateDifficulty({
  keyword,
  store,
  topResults,
  previousTop = null,
  competitorIds = new Set(),
  config = DEFAULTS,
}) {
  const topN = config.difficultyTopN ?? DEFAULTS.difficultyTopN;
  const window = (topResults ?? []).slice(0, topN);

  if (window.length === 0) {
    return null;
  }

  const tokens = String(keyword).toLowerCase().split(/\s+/).filter(Boolean);
  const titleMatch =
    window.filter((result) =>
      tokens.every((token) => String(result.title).toLowerCase().includes(token))
    ).length / window.length;
  const strengths = window
    .map((result) => normalizedStrength(result, store))
    .filter((value) => value !== null);
  const authority = strengths.length > 0 ? median(strengths) : null;
  const incumbentLimit =
    store === 'app-store'
      ? config.incumbency.appStoreRatings
      : config.incumbency.googlePlayInstalls;
  const known = window.filter((result) =>
    store === 'app-store'
      ? typeof result.ratingCount === 'number'
      : typeof result.installsMin === 'number'
  );
  const incumbency =
    known.length > 0
      ? known.filter((result) =>
          store === 'app-store'
            ? result.ratingCount >= incumbentLimit
            : result.installsMin >= incumbentLimit
        ).length / known.length
      : null;
  const installTier =
    store === 'google-play'
      ? median(
          window
            .map((result) => result.installsMin)
            .filter((value) => typeof value === 'number')
            .map((value) => clamp(Math.log10(1 + value) / 9))
        )
      : null;
  const competitors =
    competitorIds.size > 0
      ? window.filter((result) => competitorIds.has(result.appId)).length / window.length
      : null;
  let stability = null;

  if (previousTop && previousTop.length >= 5 && window.length >= 5) {
    const before = new Set(previousTop.slice(0, 5).map((result) => result.appId));

    stability = window.slice(0, 5).filter((result) => before.has(result.appId)).length / 5;
  }

  const mix = weighted(
    { titleMatch, authority, incumbency, installTier, competitors, stability },
    config.weights.difficulty
  );
  const sample = clamp(window.length / topN);

  return {
    value: round(mix.value * 100),
    confidence: confidenceLabel(mix.coverage * sample),
    signals: {
      topResultsSeen: window.length,
      titleMatch: titleMatch === null ? null : round(titleMatch, 2),
      authority: authority === null ? null : round(authority, 2),
      incumbency: incumbency === null ? null : round(incumbency, 2),
      installTier: installTier === null ? null : round(installTier, 2),
      competitors: competitors === null ? null : round(competitors, 2),
      stability: stability === null ? null : round(stability, 2),
    },
    missing: mix.missing,
  };
}

const INTENT_FACTOR = { 'app-seeking': 1, feature: 0.8, informational: 0.4, navigational: 0.2 };

/** How much attention is still to be won at this rank (1 minus what the current position already keeps). */
function headroomFor(ranking) {
  if (!ranking || ranking.status === 'failed' || ranking.status === 'not_listed') {
    return null;
  }

  return ranking.status === 'ranked' ? round(1 - positionWeight(ranking.rank), 2) : 1;
}

/**
 * Opportunity, 0 to 100: relevance, popularity, ease (1 − difficulty), headroom and intent, combined by the
 * configured weights over whichever of them are known. Off-topic terms (relevance under the floor) get none,
 * and neither does a term with no market signal at all (popularity, ease and headroom all unknown): relevance
 * and intent alone say what the app does, not whether a keyword is worth targeting.
 */
function scoreOpportunity({ classification, popularity, difficulty, ranking, config = DEFAULTS }) {
  if (classification.relevance < config.minRelevance) {
    return { value: null, confidence: null, reason: 'off-topic', missing: [], components: {} };
  }

  const components = {
    relevance: classification.relevance,
    popularity: popularity ? popularity.value / 100 : null,
    ease: difficulty ? 1 - difficulty.value / 100 : null,
    headroom: headroomFor(ranking),
    intent: INTENT_FACTOR[classification.intent] ?? 0.8,
  };
  const mix = weighted(components, config.weights.opportunity);

  if (
    [components.popularity, components.ease, components.headroom].every((value) => value === null)
  ) {
    return {
      value: null,
      confidence: null,
      reason: 'no-market-signal',
      missing: mix.missing,
      components: Object.fromEntries(
        Object.entries(components).map(([name, value]) => [
          name,
          value === null ? null : round(value, 2),
        ])
      ),
    };
  }

  const parts = [popularity?.confidence, difficulty?.confidence].filter(Boolean);
  const evidence =
    parts.length === 0
      ? 0.5
      : parts.reduce((sum, label) => sum + { high: 1, medium: 0.7, low: 0.4 }[label], 0) /
        parts.length;

  return {
    value: round(mix.value * 100),
    confidence: confidenceLabel(mix.coverage * evidence),
    reason: null,
    missing: mix.missing,
    components: Object.fromEntries(
      Object.entries(components).map(([name, value]) => [
        name,
        value === null ? null : round(value, 2),
      ])
    ),
  };
}

module.exports = {
  INTENT_FACTOR,
  clamp,
  confidenceLabel,
  estimateDifficulty,
  estimatePopularity,
  headroomFor,
  median,
  scoreOpportunity,
  weighted,
};
