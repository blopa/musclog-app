/**
 * Storage of the ASO tooling under `.presence/aso/` (git-ignored): atomic JSON writes, append-only JSONL
 * with deduplication, a file cache for public responses, retention pruning and a run journal so an
 * interrupted collection can resume. Observations are never overwritten: a second run adds lines.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { ASO_DIR } = require('./config');

const SCHEMA = 1;
const DAY_MS = 86_400_000;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/** Writes to a sibling temp file and renames, so a crash never leaves half a file behind. */
function writeFileAtomic(file, contents) {
  ensureDir(path.dirname(file));

  const temp = `${file}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;

  fs.writeFileSync(temp, contents);
  fs.renameSync(temp, file);
}

function writeJsonAtomic(file, value, { pretty = true } = {}) {
  writeFileAtomic(file, `${JSON.stringify(value, null, pretty ? 2 : 0)}\n`);
}

function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function readJsonl(file) {
  let text;

  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return [];
  }

  const rows = [];

  for (const line of text.split('\n')) {
    if (!line.trim()) {
      continue;
    }

    try {
      rows.push(JSON.parse(line));
    } catch {
      // A torn last line from an older crash is skipped, never fatal.
    }
  }

  return rows;
}

/** Adds the records whose key is new; returns how many were added. Existing lines are kept as they are. */
function appendUnique(file, records, keyOf) {
  const existing = readJsonl(file);
  const keys = new Set(existing.map(keyOf));
  const fresh = [];

  for (const record of records) {
    const key = keyOf(record);

    if (!keys.has(key)) {
      keys.add(key);
      fresh.push(record);
    }
  }

  if (fresh.length > 0) {
    writeFileAtomic(
      file,
      [...existing, ...fresh].map((row) => JSON.stringify(row)).join('\n') + '\n'
    );
  }

  return fresh.length;
}

function monthOf(isoTimestamp) {
  return String(isoTimestamp).slice(0, 7);
}

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function createLayout(root = ASO_DIR) {
  return {
    root,
    config: path.join(root, 'config.json'),
    keywordsFile: (store, market) => path.join(root, 'keywords', store, `${market}.json`),
    rankingsDir: (store, market) => path.join(root, 'rankings', store, market),
    rankingsFile: (store, market, month) =>
      path.join(root, 'rankings', store, market, `${month}.jsonl`),
    competitorFile: (store, appId) => path.join(root, 'competitors', store, `${slug(appId)}.jsonl`),
    competitorsDir: path.join(root, 'competitors'),
    reviewsFile: (store, appId) => path.join(root, 'reviews', store, `${slug(appId)}.json`),
    reviewsDir: path.join(root, 'reviews'),
    firstPartyFile: (name) => path.join(root, 'first-party', `${name}.json`),
    importsDir: path.join(root, 'imports'),
    cacheDir: path.join(root, 'cache', 'http'),
    runsDir: path.join(root, 'cache', 'runs'),
    snapshotsDir: path.join(root, 'snapshots'),
  };
}

/** Every file under a directory, recursively. A missing directory is an empty list. */
function listFiles(dir) {
  const out = [];

  let entries;

  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      out.push(...listFiles(full));
    } else {
      out.push(full);
    }
  }

  return out;
}

/** Deletes files older than `days` (by modification time). Returns how many were removed. */
function pruneDirectory(dir, days, now = Date.now()) {
  let removed = 0;

  for (const file of listFiles(dir)) {
    try {
      if (now - fs.statSync(file).mtimeMs > days * DAY_MS) {
        fs.rmSync(file);
        removed += 1;
      }
    } catch {
      // Raced with another process: nothing to do.
    }
  }

  return removed;
}

/** Drops JSONL lines whose `collectedAt` is older than the retention window; rewrites only changed files. */
function pruneJsonl(dir, days, now = Date.now(), field = 'collectedAt') {
  let removed = 0;

  for (const file of listFiles(dir).filter((name) => name.endsWith('.jsonl'))) {
    const rows = readJsonl(file);
    const kept = rows.filter((row) => {
      const at = Date.parse(row[field] ?? '');

      return Number.isNaN(at) || now - at <= days * DAY_MS;
    });

    if (kept.length !== rows.length) {
      removed += rows.length - kept.length;

      if (kept.length === 0) {
        fs.rmSync(file);
      } else {
        writeFileAtomic(file, kept.map((row) => JSON.stringify(row)).join('\n') + '\n');
      }
    }
  }

  return removed;
}

/** File cache of public responses: `get` honours a ttl, `set` stamps the time. Keys are hashed. */
function createFileCache(dir, { now = () => Date.now() } = {}) {
  const fileFor = (key) =>
    path.join(dir, `${crypto.createHash('sha1').update(key).digest('hex')}.json`);

  return {
    get(key, ttlMs) {
      const entry = readJson(fileFor(key));

      if (!entry || typeof entry.storedAt !== 'number') {
        return undefined;
      }

      return now() - entry.storedAt <= ttlMs ? entry.value : undefined;
    },
    set(key, value) {
      writeJsonAtomic(
        fileFor(key),
        { schema: SCHEMA, key, storedAt: now(), value },
        { pretty: false }
      );
    },
  };
}

function createMemoryCache({ now = () => Date.now() } = {}) {
  const map = new Map();

  return {
    get(key, ttlMs) {
      const entry = map.get(key);

      return entry && now() - entry.storedAt <= ttlMs ? entry.value : undefined;
    },
    set(key, value) {
      map.set(key, { storedAt: now(), value });
    },
  };
}

/** The run journal: which units (keyword × market, competitor…) a collection already finished. */
function createRunJournal(layout, { now = () => new Date() } = {}) {
  const fileOf = (runId) => path.join(layout.runsDir, `${runId}.json`);

  return {
    start(kind, plan = {}) {
      const runId = `${now().toISOString().replace(/[:.]/g, '-')}-${kind}`;

      writeJsonAtomic(fileOf(runId), {
        schema: SCHEMA,
        runId,
        kind,
        startedAt: now().toISOString(),
        finishedAt: null,
        plan,
        done: [],
      });

      return runId;
    },
    load(runId) {
      return readJson(fileOf(runId));
    },
    markDone(runId, unit) {
      const run = readJson(fileOf(runId));

      if (run && !run.done.includes(unit)) {
        run.done.push(unit);
        writeJsonAtomic(fileOf(runId), run, { pretty: false });
      }
    },
    finish(runId) {
      const run = readJson(fileOf(runId));

      if (run) {
        run.finishedAt = now().toISOString();
        writeJsonAtomic(fileOf(runId), run, { pretty: false });
      }
    },
    latestUnfinished(kind) {
      return (
        listFiles(layout.runsDir)
          .filter((file) => file.endsWith(`-${kind}.json`))
          .map((file) => readJson(file))
          .filter((run) => run && !run.finishedAt)
          .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
          .at(-1) ?? null
      );
    },
  };
}

module.exports = {
  SCHEMA,
  appendUnique,
  createFileCache,
  createLayout,
  createMemoryCache,
  createRunJournal,
  ensureDir,
  listFiles,
  monthOf,
  pruneDirectory,
  pruneJsonl,
  readJson,
  readJsonl,
  slug,
  writeFileAtomic,
  writeJsonAtomic,
};
