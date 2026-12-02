/**
 * Reads everything the ASO tooling has stored (and the online-presence snapshot it builds on) into one
 * in-memory state, so a report needs no network: `aso report --offline` works from files alone.
 */
const path = require('node:path');

const { PRESENCE_DIR } = require('../presence/config');
const { readLedger } = require('../presence/ledger');
const { fromPlayArchive } = require('./reviews');
const { marketKey } = require('./config');
const { latestPresenceSnapshot } = require('./firstParty');
const { listFiles, readJson, readJsonl } = require('./store');

const DAY_MS = 86_400_000;

function loadKeywordRecords(layout) {
  const out = new Map();

  for (const file of listFiles(path.join(layout.root, 'keywords')).filter((name) =>
    name.endsWith('.json')
  )) {
    const record = readJson(file);

    if (record?.store) {
      out.set(`${record.store}:${record.country}-${record.language}`, record);
    }
  }

  return out;
}

/** Ranking observations from the last `days` days, across every market (monthly files are filtered by line). */
function loadRankings(layout, { days = 120, now = new Date() } = {}) {
  const since = now.getTime() - days * DAY_MS;

  return listFiles(path.join(layout.root, 'rankings'))
    .filter((file) => file.endsWith('.jsonl'))
    .flatMap((file) => readJsonl(file))
    .filter((row) => Date.parse(row.collectedAt) >= since);
}

function loadCompetitorRecords(layout) {
  const byKey = {};

  for (const file of listFiles(layout.competitorsDir).filter((name) => name.endsWith('.jsonl'))) {
    const records = readJsonl(file).sort((a, b) => a.collectedAt.localeCompare(b.collectedAt));

    if (records.length > 0) {
      byKey[`${records[0].store}:${records[0].appId}`] = records;
    }
  }

  return byKey;
}

function loadReviews(layout) {
  return listFiles(layout.reviewsDir)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => readJson(file, { reviews: [] }).reviews ?? []);
}

function loadResolvedCompetitors(layout) {
  return readJson(path.join(layout.root, 'competitors', 'resolved.json'), { resolved: {} })
    .resolved;
}

/**
 * The whole stored state. `competitorDefinitions` come from data/competitors.json; ids resolved at run time
 * (and not pinned in that file) are read back from `competitors/resolved.json`.
 */
function loadState({ layout, config, competitorDefinitions, now = new Date() }) {
  const resolved = loadResolvedCompetitors(layout);
  const competitors = competitorDefinitions.map((definition) => ({
    ...definition,
    appStoreId: definition.appStoreId ?? resolved[definition.id]?.['app-store']?.appId ?? null,
    playId: definition.playId ?? resolved[definition.id]?.['google-play']?.appId ?? null,
    verified: resolved[definition.id] ?? null,
  }));
  const presence = latestPresenceSnapshot();
  const playArchive = readJson(path.join(PRESENCE_DIR, 'play-reviews.json'), []);
  const reviews = loadReviews(layout);
  const ownPlay = fromPlayArchive(playArchive, config.playPackage);

  return {
    now,
    keywordRecords: loadKeywordRecords(layout),
    observations: loadRankings(layout, { now }),
    competitorRecords: loadCompetitorRecords(layout),
    competitors,
    reviews: [...reviews, ...ownPlay],
    presence,
    overviewHistory: readJson(layout.firstPartyFile('play-overview'), { days: {} }),
    applePopularity: readJson(layout.firstPartyFile('apple-popularity'), {}),
    ledger: readLedger(),
    markets: config.markets,
    marketKeys: config.markets.map(marketKey),
  };
}

module.exports = {
  loadCompetitorRecords,
  loadKeywordRecords,
  loadRankings,
  loadReviews,
  loadState,
};
