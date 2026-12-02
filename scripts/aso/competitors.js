/**
 * Competitor identification, snapshots and change detection. What is recorded is what a competitor's
 * public store listing ADVERTISES; nothing here verifies that a feature exists or works. Text fields are
 * stored in full only when they change (the rest of the record keeps their hashes), so a year of daily
 * snapshots stays small.
 */
const crypto = require('node:crypto');

const { tokenize } = require('./keywords');

const TEXT_FIELDS = ['title', 'subtitle', 'description', 'releaseNotes'];
const SNIPPET = 160;

const hash = (text) =>
  text === null || text === undefined
    ? null
    : crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 12);

/**
 * How well a store search result matches a competitor definition:
 * `verified` (name and developer both match), `probable` (name only) or null.
 */
function matchCompetitor(definition, candidate) {
  const wanted = tokenize(definition.name);
  const title = new Set(tokenize(candidate.title));
  const nameMatches = wanted.length > 0 && wanted.every((token) => title.has(token));

  if (!nameMatches) {
    return null;
  }

  const developer = tokenize(candidate.developer ?? '').join(' ');
  const hint = tokenize(definition.developer ?? '').join(' ');

  return hint && developer.includes(hint) ? 'verified' : 'probable';
}

/**
 * The best verified (else probable) match among search results, or null. Among several verified matches
 * the one with the most ratings wins (a developer's main app, not a side product), else the first result.
 */
function pickCompetitor(definition, results) {
  const matches = results
    .map((candidate) => ({ candidate, level: matchCompetitor(definition, candidate) }))
    .filter((entry) => entry.level);
  const verified = matches
    .filter((entry) => entry.level === 'verified')
    .sort((a, b) => (b.candidate.ratingCount ?? -1) - (a.candidate.ratingCount ?? -1));

  return verified[0] ?? matches[0] ?? null;
}

/** A record's fields for the snapshot file: metrics always, long text only when it changed. */
function buildCompetitorSnapshot(app, { previous = null, collectedAt, country }) {
  const hashes = Object.fromEntries(TEXT_FIELDS.map((field) => [field, hash(app[field])]));
  const text = {};

  for (const field of TEXT_FIELDS) {
    if (!previous || previous.hashes?.[field] !== hashes[field]) {
      text[field] = app[field] ?? null;
    }
  }

  return {
    schema: 1,
    store: app.store,
    appId: app.appId,
    country,
    collectedAt,
    developer: app.developer,
    version: app.version,
    updatedAt: app.updatedAt,
    price: app.price,
    priceLabel: app.priceLabel,
    category: app.category,
    rating: app.rating,
    ratingCount: app.ratingCount,
    installs: app.installs ?? null,
    installsMin: app.installsMin ?? null,
    offersIap: app.offersIap ?? null,
    languages: app.languages ?? [],
    screenshots: app.screenshots ?? [],
    hashes,
    text,
  };
}

/** The latest full view of a competitor: each text field from the newest snapshot that carried it. */
function reconstruct(records) {
  if (records.length === 0) {
    return null;
  }

  const latest = { ...records.at(-1), text: {} };

  for (const field of TEXT_FIELDS) {
    for (let index = records.length - 1; index >= 0; index -= 1) {
      if (field in (records[index].text ?? {})) {
        latest.text[field] = records[index].text[field];
        break;
      }
    }
  }

  return latest;
}

function sentences(text) {
  return String(text ?? '')
    .split(/(?<=[.!?\n])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 3);
}

const clip = (text) => (text.length > SNIPPET ? `${text.slice(0, SNIPPET - 1)}…` : text);

function setDifference(a, b) {
  const other = new Set(b);

  return a.filter((item) => !other.has(item));
}

/**
 * Field-level changes between two reconstructed snapshots. Text changes carry short snippets; they are
 * evidence to read, never copy.
 */
function diffCompetitor(before, after) {
  if (!before) {
    return [];
  }

  const changes = [];

  for (const field of ['title', 'subtitle']) {
    if (before.text[field] !== after.text[field] && after.text[field] !== undefined) {
      changes.push({ field, before: before.text[field] ?? null, after: after.text[field] ?? null });
    }
  }

  if (before.hashes.description !== after.hashes.description) {
    const was = sentences(before.text.description);
    const now = sentences(after.text.description);

    changes.push({
      field: 'description',
      lengthDelta:
        String(after.text.description ?? '').length - String(before.text.description ?? '').length,
      added: setDifference(now, was).slice(0, 5).map(clip),
      removed: setDifference(was, now).slice(0, 5).map(clip),
    });
  }

  if (before.hashes.releaseNotes !== after.hashes.releaseNotes) {
    changes.push({ field: 'releaseNotes', after: clip(String(after.text.releaseNotes ?? '')) });
  }

  for (const field of ['version', 'price', 'priceLabel', 'category']) {
    if (before[field] !== after[field]) {
      changes.push({ field, before: before[field], after: after[field] });
    }
  }

  if (
    before.rating !== null &&
    after.rating !== null &&
    Math.abs(before.rating - after.rating) >= 0.05
  ) {
    changes.push({ field: 'rating', before: round2(before.rating), after: round2(after.rating) });
  }

  if (
    before.ratingCount !== null &&
    after.ratingCount !== null &&
    after.ratingCount !== before.ratingCount
  ) {
    changes.push({ field: 'ratingCount', before: before.ratingCount, after: after.ratingCount });
  }

  if (before.installs !== after.installs) {
    changes.push({ field: 'installs', before: before.installs, after: after.installs });
  }

  const addedLanguages = setDifference(after.languages, before.languages);
  const removedLanguages = setDifference(before.languages, after.languages);

  if (addedLanguages.length > 0 || removedLanguages.length > 0) {
    changes.push({ field: 'languages', added: addedLanguages, removed: removedLanguages });
  }

  const addedShots = setDifference(after.screenshots, before.screenshots).length;
  const removedShots = setDifference(before.screenshots, after.screenshots).length;

  if (addedShots > 0 || removedShots > 0) {
    changes.push({
      field: 'screenshots',
      added: addedShots,
      removed: removedShots,
      count: after.screenshots.length,
    });
  }

  return changes;
}

const round2 = (value) => Math.round(value * 100) / 100;

/** Per competitor: the change between its two latest snapshots, or since `sinceIso` when given. */
function latestChanges(recordsByKey, { sinceIso = null } = {}) {
  const out = [];

  for (const [key, records] of Object.entries(recordsByKey)) {
    if (records.length < 2) {
      continue;
    }

    const latest = records.at(-1);
    const baseIndex = sinceIso
      ? Math.max(
          0,
          records.findLastIndex((record) => record.collectedAt <= sinceIso)
        )
      : records.length - 2;
    const changes = diffCompetitor(
      reconstruct(records.slice(0, baseIndex + 1)),
      reconstruct(records)
    );

    if (changes.length > 0) {
      out.push({
        key,
        store: latest.store,
        appId: latest.appId,
        from: records[baseIndex].collectedAt,
        to: latest.collectedAt,
        changes,
      });
    }
  }

  return out;
}

module.exports = {
  TEXT_FIELDS,
  buildCompetitorSnapshot,
  diffCompetitor,
  hash,
  latestChanges,
  matchCompetitor,
  pickCompetitor,
  reconstruct,
};
