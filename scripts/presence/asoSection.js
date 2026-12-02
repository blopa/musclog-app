const fs = require('node:fs');
const path = require('node:path');

const { PRESENCE_DIR } = require('./config');

const ASO_SNAPSHOTS_DIR = path.join(PRESENCE_DIR, 'aso', 'snapshots');
const DAY_MS = 86_400_000;
const STORE_LABELS = { 'google-play': 'Google Play', 'app-store': 'App Store' };
const TOP_ACTIONS = 3;

function readLatestAsoDigest(dir = ASO_SNAPSHOTS_DIR) {
  let names;

  try {
    names = fs
      .readdirSync(dir)
      .filter((name) => /^\d{4}-\d{2}-\d{2}/.test(name))
      .sort();
  } catch {
    return null;
  }

  for (const name of names.reverse()) {
    try {
      const digest = JSON.parse(fs.readFileSync(path.join(dir, name, 'digest.json'), 'utf8'));

      if (digest && typeof digest === 'object') {
        return { name, digest };
      }
    } catch {
      continue;
    }
  }

  return null;
}

function storeRow(store, summary) {
  const label = STORE_LABELS[store] ?? store;

  if (summary.tracked > 0 && summary.measured === 0 && summary.notListed > 0) {
    return `- ${label}: ${summary.tracked} keywords tracked, not listed in this store yet.`;
  }

  const parts = [
    `${summary.tracked} tracked`,
    `${summary.ranked} ranked`,
    `${summary.top10} in the top 10`,
    `${summary.notInDepth} not in the searched depth`,
  ];

  if (summary.failedLast > 0) {
    parts.push(`${summary.failedLast} failed last run`);
  }

  if (typeof summary.visibilityIndex === 'number') {
    parts.push(`visibility index ${summary.visibilityIndex}`);
  }

  return `- ${label}: ${parts.join(', ')}.`;
}

function renderAsoSection(latest, { now = new Date() } = {}) {
  if (!latest) {
    return '';
  }

  const { name, digest } = latest;
  const generatedAt = Date.parse(digest.generatedAt ?? '');
  const age = Number.isNaN(generatedAt) ? null : Math.floor((now.getTime() - generatedAt) / DAY_MS);
  const stores = Object.entries(digest.discoverability?.stores ?? {});
  const movement = ['newlyRanked', 'lost', 'improved', 'declined']
    .map((key) => [key, digest.discoverability?.[key]?.length ?? 0])
    .filter(([, count]) => count > 0)
    .map(([key, count]) => `${count} ${key}`);
  const actions = (digest.actions ?? []).slice(0, TOP_ACTIONS);
  const lines = ['## App store discoverability (ASO)', ''];

  lines.push(
    `Latest ASO snapshot: ${(digest.generatedAt ?? name).slice(0, 10)}${age === null ? '' : ` (${age} days ago)`}. Ranks are proxies from public storefront search, not the stores' own numbers. Full report: \`.presence/aso/snapshots/${name}/report.md\`.`,
    ''
  );

  for (const [store, summary] of stores) {
    lines.push(storeRow(store, summary));
  }

  if (stores.length > 0) {
    lines.push('');
  }

  if (movement.length > 0) {
    lines.push(`Movement since the last observation: ${movement.join(', ')}.`, '');
  }

  const failed = Object.keys(digest.dataQuality?.failed ?? {});

  if (failed.length > 0) {
    lines.push(`ASO sources that failed last run: ${failed.join(', ')}.`, '');
  }

  if (actions.length > 0) {
    lines.push('Top ASO actions:', '');

    for (const action of actions) {
      lines.push(
        `- ${action.title} (${action.effort ?? 'effort unknown'}, ${action.confidence ?? 'confidence unknown'})`
      );
    }

    lines.push('');
  }

  return lines.join('\n');
}

function asoSectionForPresence({ dir = ASO_SNAPSHOTS_DIR, now = new Date() } = {}) {
  const section = renderAsoSection(readLatestAsoDigest(dir), { now });

  return section ? `\n${section}` : '';
}

module.exports = {
  ASO_SNAPSHOTS_DIR,
  asoSectionForPresence,
  readLatestAsoDigest,
  renderAsoSection,
};
