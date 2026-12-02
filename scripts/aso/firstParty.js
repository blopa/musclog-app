/**
 * First-party data for the ASO report: what the stores and Search Console already told us about Musclog
 * itself, read from the online-presence snapshots (nothing is collected twice) plus official CSV exports
 * imported by hand where a console has the data but no API does. Only fields a source really provides are
 * exposed; a metric that is not available is reported as unavailable, never estimated.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { SNAPSHOTS_DIR, addDays } = require('../presence/config');
const { decodeCsvBuffer, parseCsv } = require('../presence/play');
const { readJson, readJsonl, writeJsonAtomic, listFiles, SCHEMA } = require('./store');

const IMPORT_KINDS = {
  'play-search-terms': {
    term: /search term|query|keyword/i,
    visitors: /visitors|views|impressions/i,
    acquisitions: /acquisitions|installs|downloads/i,
    country: /country|region/i,
  },
  'app-store-search-terms': {
    term: /search term|query|keyword/i,
    visitors: /impressions|views/i,
    acquisitions: /downloads|first[- ]time|installs/i,
    country: /territory|country|region/i,
  },
};

/** The newest online-presence snapshot (its raw `snapshot.json`), or null when none was taken. */
function latestPresenceSnapshot(dir = SNAPSHOTS_DIR) {
  try {
    const names = fs
      .readdirSync(dir)
      .filter((name) => /^\d{4}-\d{2}-\d{2}/.test(name))
      .sort();
    const latest = names.at(-1);

    return latest
      ? { name: latest, snapshot: readJson(path.join(dir, latest, 'snapshot.json')) }
      : null;
  } catch {
    return null;
  }
}

/** Search Console queries worth seeding the keyword research with (enough impressions to mean something). */
function searchConsoleSeeds(presence, { minImpressions = 5 } = {}) {
  const queries = presence?.snapshot?.sources?.gsc?.data?.queries ?? [];

  return queries
    .filter((row) => row.impressions >= minImpressions)
    .map((row) => ({
      query: row.query,
      impressions: row.impressions,
      clicks: row.clicks,
      position: row.position,
    }))
    .sort((a, b) => b.impressions - a.impressions);
}

function playPerformance(presence) {
  const performance = presence?.snapshot?.sources?.play?.data?.storePerformance;

  if (!performance || performance.skipped) {
    return {
      status: 'unavailable',
      reason:
        performance?.skipped ??
        'No Play snapshot with store performance yet (set playStatsBucket, then run npm run presence:snapshot).',
    };
  }

  return { status: 'ok', collectedAt: presence.snapshot.generatedAt, ...performance };
}

/**
 * Keeps a date-keyed history of the Play overview series: the presence snapshot only carries the last 31
 * days, so every run merges what it sees and the history grows past one window.
 */
function mergeOverviewHistory(file, overall) {
  const history = readJson(file, { schema: SCHEMA, days: {} });

  for (const row of overall ?? []) {
    history.days[row.key] = { visitors: row.visitors, acquisitions: row.acquisitions };
  }

  writeJsonAtomic(file, history, { pretty: false });

  return history;
}

function sumWindow(days, from, to) {
  let visitors = 0;
  let acquisitions = 0;
  let observed = 0;

  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = days[date];

    if (day) {
      visitors += day.visitors;
      acquisitions += day.acquisitions;
      observed += 1;
    }
  }

  return {
    visitors,
    acquisitions,
    observed,
    conversion: visitors > 0 ? acquisitions / visitors : null,
  };
}

/**
 * Store-listing conversion in the `windowDays` before and after a date, from the Play overview history.
 * "Insufficient" says why the comparison cannot be trusted; it never fills a gap.
 */
function conversionAround(days, date, { windowDays = 28, today } = {}) {
  const before = sumWindow(days, addDays(date, -windowDays), addDays(date, -1));
  const after = sumWindow(days, date, addDays(date, windowDays - 1));
  const enough =
    before.observed >= windowDays * 0.7 &&
    after.observed >= windowDays * 0.7 &&
    before.visitors > 0 &&
    after.visitors > 0;
  const reasons = [];

  if (before.observed < windowDays * 0.7) {
    reasons.push(`only ${before.observed} of ${windowDays} days before the change`);
  }

  if (after.observed < windowDays * 0.7) {
    reasons.push(
      `only ${after.observed} of ${windowDays} days after the change${today && addDays(date, windowDays) > today ? ' (the window is not over yet)' : ''}`
    );
  }

  if (before.observed >= windowDays * 0.7 && before.visitors === 0) {
    reasons.push('no listing visitors in the window before the change');
  }

  if (after.observed >= windowDays * 0.7 && after.visitors === 0) {
    reasons.push('no listing visitors in the window after the change');
  }

  return {
    before,
    after,
    sufficient: enough,
    insufficientBecause: enough ? null : reasons.join('; '),
    caveat:
      'A before/after difference is not proof the change caused it (seasonality, releases, ranking changes).',
  };
}

function findColumn(columns, pattern) {
  return columns.find((column) => pattern.test(column)) ?? null;
}

/** Normalizes an exported search-terms CSV (UTF-16 or UTF-8) into `{ term, visitors, acquisitions, country }`. */
function parseSearchTermsCsv(buffer, kind) {
  const spec = IMPORT_KINDS[kind];

  if (!spec) {
    throw new Error(
      `Unknown import kind "${kind}". Choose from ${Object.keys(IMPORT_KINDS).join(', ')}.`
    );
  }

  const rows = parseCsv(decodeCsvBuffer(buffer));

  if (rows.length === 0) {
    throw new Error('The CSV has no rows.');
  }

  const columns = Object.keys(rows[0]);
  const term = findColumn(columns, spec.term);

  if (!term) {
    throw new Error(`No search-term column in the CSV (columns: ${columns.join(', ')}).`);
  }

  const visitors = findColumn(columns, spec.visitors);
  const acquisitions = findColumn(columns, spec.acquisitions);
  const country = findColumn(columns, spec.country);
  const number = (value) => {
    const text = String(value ?? '').trim();

    if (text === '') {
      return null;
    }

    const normalized = /^-?\d+,\d{1,2}$/.test(text)
      ? text.replace(',', '.')
      : text.replace(/[^\d.-]/g, '');
    const parsed = Number(normalized);

    return normalized !== '' && Number.isFinite(parsed) ? parsed : null;
  };

  return rows
    .filter((row) => row[term])
    .map((row) => ({
      term: row[term].trim(),
      visitors: visitors ? number(row[visitors]) : null,
      acquisitions: acquisitions ? number(row[acquisitions]) : null,
      country: country ? row[country].trim().toLowerCase() : null,
    }));
}

/** Stores an import under `.presence/aso/imports/<kind>/`, once per distinct file content. */
function importSearchTerms({ dir, file, kind, now = new Date() }) {
  const buffer = fs.readFileSync(file);
  const rows = parseSearchTermsCsv(buffer, kind);
  const digest = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 8);
  const target = path.join(dir, kind, `${now.toISOString().slice(0, 10)}-${digest}.json`);

  if (fs.existsSync(target)) {
    return { target, rows: rows.length, duplicate: true };
  }

  writeJsonAtomic(target, {
    schema: SCHEMA,
    kind,
    importedAt: now.toISOString(),
    source: path.basename(file),
    rows,
  });

  return { target, rows: rows.length, duplicate: false };
}

/** The newest import of a kind, as rows (imports of one kind are cumulative exports, newest wins). */
function loadSearchTerms(dir, kind) {
  const files = listFiles(path.join(dir, kind))
    .filter((name) => name.endsWith('.json'))
    .sort();
  const latest = files.at(-1);

  return latest ? readJson(latest) : null;
}

/** Terms from imports and Search Console, in one list the keyword research can take as candidates. */
function firstPartyKeywordSignals({ presence, importsDir }) {
  const out = [];

  for (const row of searchConsoleSeeds(presence)) {
    out.push({
      keyword: row.query,
      source: 'search-console',
      impressions: row.impressions,
      clicks: row.clicks,
    });
  }

  for (const kind of Object.keys(IMPORT_KINDS)) {
    const imported = loadSearchTerms(importsDir, kind);

    for (const row of imported?.rows ?? []) {
      out.push({
        keyword: row.term,
        source: kind,
        impressions: row.visitors,
        clicks: row.acquisitions,
        country: row.country,
      });
    }
  }

  return out;
}

module.exports = {
  IMPORT_KINDS,
  conversionAround,
  firstPartyKeywordSignals,
  importSearchTerms,
  latestPresenceSnapshot,
  loadSearchTerms,
  mergeOverviewHistory,
  parseSearchTermsCsv,
  playPerformance,
  readJsonl,
  searchConsoleSeeds,
};
