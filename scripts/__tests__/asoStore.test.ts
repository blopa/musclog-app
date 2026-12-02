import { mkdtemp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const store = require('../aso/store') as {
  SCHEMA: number;
  appendUnique: <T>(file: string, records: T[], keyOf: (record: T) => string) => number;
  createFileCache: (
    dir: string,
    options?: { now?: () => number }
  ) => { get: (key: string, ttlMs: number) => unknown; set: (key: string, value: unknown) => void };
  createLayout: (root?: string) => Record<string, string | ((...args: string[]) => string)>;
  createMemoryCache: (options?: { now?: () => number }) => {
    get: (key: string, ttlMs: number) => unknown;
    set: (key: string, value: unknown) => void;
  };
  createRunJournal: (
    layout: Record<string, string | ((...args: string[]) => string)>,
    options?: { now?: () => Date }
  ) => {
    start: (kind: string, plan?: Record<string, unknown>) => string;
    load: (runId: string) => { done: string[]; finishedAt: string | null } | null;
    markDone: (runId: string, unit: string) => void;
    finish: (runId: string) => void;
    latestUnfinished: (kind: string) => { runId: string } | null;
  };
  ensureDir: (dir: string) => void;
  listFiles: (dir: string) => string[];
  monthOf: (isoTimestamp: string) => string;
  pruneDirectory: (dir: string, days: number, now?: number) => number;
  pruneJsonl: (dir: string, days: number, now?: number, field?: string) => number;
  readJson: <T>(file: string, fallback?: T | null) => T | null;
  readJsonl: (file: string) => unknown[];
  slug: (value: string) => string;
  writeFileAtomic: (file: string, contents: string) => void;
  writeJsonAtomic: (file: string, value: unknown, options?: { pretty?: boolean }) => void;
};

const DAY_MS = 86_400_000;
const NOW = Date.UTC(2026, 5, 15, 12, 0, 0);

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'aso-store-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function listNames(dir: string): string[] {
  return fs.readdirSync(dir).sort();
}

describe('asoStore', () => {
  describe('atomic writes', () => {
    it('writes JSON that parses back and leaves no temp file behind', () => {
      const file = path.join(root, 'nested', 'config.json');

      store.writeJsonAtomic(file, { schema: store.SCHEMA, name: 'ok' });

      expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ schema: 1, name: 'ok' });
      expect(listNames(path.dirname(file))).toEqual(['config.json']);
    });

    it('overwrites an existing file with the new contents', () => {
      const file = path.join(root, 'state.json');

      store.writeJsonAtomic(file, { version: 1 });
      store.writeJsonAtomic(file, { version: 2 });

      expect(store.readJson(file)).toEqual({ version: 2 });
      expect(listNames(root)).toEqual(['state.json']);
    });

    it('writes compact JSON when pretty is false', () => {
      const file = path.join(root, 'compact.json');

      store.writeJsonAtomic(file, { a: 1 }, { pretty: false });

      expect(fs.readFileSync(file, 'utf8')).toBe('{"a":1}\n');
    });

    it('writes plain text atomically and overwrites it', () => {
      const file = path.join(root, 'notes', 'a.txt');

      store.writeFileAtomic(file, 'first');
      store.writeFileAtomic(file, 'second');

      expect(fs.readFileSync(file, 'utf8')).toBe('second');
      expect(listNames(path.dirname(file))).toEqual(['a.txt']);
    });
  });

  describe('readJson', () => {
    it('returns the fallback for a missing file', () => {
      expect(store.readJson(path.join(root, 'missing.json'), { empty: true })).toEqual({
        empty: true,
      });
    });

    it('returns null by default for a missing file', () => {
      expect(store.readJson(path.join(root, 'missing.json'))).toBeNull();
    });

    it('returns the fallback for a corrupt file', () => {
      const file = path.join(root, 'broken.json');

      fs.writeFileSync(file, '{"half": ');

      expect(store.readJson(file, [])).toEqual([]);
    });
  });

  describe('JSONL', () => {
    it('reads each line and skips a torn line', () => {
      const file = path.join(root, 'rows.jsonl');

      fs.writeFileSync(file, '{"id":"a"}\n\n{"id":"b"\n{"id":"c"}\n');

      expect(store.readJsonl(file)).toEqual([{ id: 'a' }, { id: 'c' }]);
    });

    it('returns an empty list for a missing file', () => {
      expect(store.readJsonl(path.join(root, 'none.jsonl'))).toEqual([]);
    });

    it('appends only records whose key is unseen', () => {
      const file = path.join(root, 'seen.jsonl');
      const byId = (record: { id: string }) => record.id;

      expect(store.appendUnique(file, [{ id: 'a' }, { id: 'b' }], byId)).toBe(2);
      expect(store.appendUnique(file, [{ id: 'b' }, { id: 'c' }], byId)).toBe(1);
      expect(store.appendUnique(file, [{ id: 'c' }, { id: 'c' }], byId)).toBe(0);

      expect(store.readJsonl(file)).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    });

    it('keeps existing lines byte for byte when it appends', () => {
      const file = path.join(root, 'stable.jsonl');

      fs.writeFileSync(file, '{"id":"a","note":"kept"}\n');
      store.appendUnique(file, [{ id: 'b' }], (record) => record.id);

      expect(fs.readFileSync(file, 'utf8')).toBe('{"id":"a","note":"kept"}\n{"id":"b"}\n');
    });

    it('drops records older than the cutoff and keeps newer ones', () => {
      const dir = path.join(root, 'rankings');
      const file = path.join(dir, 'month.jsonl');

      store.ensureDir(dir);
      fs.writeFileSync(
        file,
        [
          JSON.stringify({ collectedAt: new Date(NOW - 40 * DAY_MS).toISOString(), rank: 1 }),
          JSON.stringify({ collectedAt: new Date(NOW - 1 * DAY_MS).toISOString(), rank: 2 }),
        ].join('\n') + '\n'
      );

      expect(store.pruneJsonl(dir, 30, NOW)).toBe(1);
      expect(store.readJsonl(file)).toEqual([
        { collectedAt: new Date(NOW - 1 * DAY_MS).toISOString(), rank: 2 },
      ]);
    });

    it('removes a file whose every record is expired', () => {
      const dir = path.join(root, 'old');
      const file = path.join(dir, 'gone.jsonl');

      store.ensureDir(dir);
      fs.writeFileSync(
        file,
        JSON.stringify({ collectedAt: new Date(NOW - 90 * DAY_MS).toISOString() }) + '\n'
      );

      expect(store.pruneJsonl(dir, 30, NOW)).toBe(1);
      expect(fs.existsSync(file)).toBe(false);
    });

    it('keeps a record whose timestamp cannot be read', () => {
      const dir = path.join(root, 'undated');
      const file = path.join(dir, 'u.jsonl');

      store.ensureDir(dir);
      fs.writeFileSync(file, '{"collectedAt":"not a date"}\n');

      expect(store.pruneJsonl(dir, 30, NOW)).toBe(0);
      expect(store.readJsonl(file)).toEqual([{ collectedAt: 'not a date' }]);
    });
  });

  describe('createFileCache', () => {
    it('returns a stored value inside its ttl and nothing after it', () => {
      const dir = path.join(root, 'cache');
      let at = NOW;
      const cache = store.createFileCache(dir, { now: () => at });

      cache.set('search:running', { results: 3 });

      expect(cache.get('search:running', 1000)).toEqual({ results: 3 });

      at += 1001;

      expect(cache.get('search:running', 1000)).toBeUndefined();
    });

    it('returns undefined for a key that was never stored', () => {
      const cache = store.createFileCache(path.join(root, 'cache'), { now: () => NOW });

      expect(cache.get('nothing', 1000)).toBeUndefined();
    });

    it('treats a corrupt cache file as a miss', () => {
      const dir = path.join(root, 'cache');
      const cache = store.createFileCache(dir, { now: () => NOW });
      const file = path.join(dir, `${createHash('sha1').update('broken').digest('hex')}.json`);

      store.ensureDir(dir);
      fs.writeFileSync(file, 'not json at all');

      expect(cache.get('broken', 1000)).toBeUndefined();
    });

    it('treats an entry without a timestamp as a miss', () => {
      const dir = path.join(root, 'cache');
      const cache = store.createFileCache(dir, { now: () => NOW });
      const file = path.join(dir, `${createHash('sha1').update('untimed').digest('hex')}.json`);

      store.ensureDir(dir);
      fs.writeFileSync(file, JSON.stringify({ schema: 1, key: 'untimed', value: 1 }));

      expect(cache.get('untimed', 1000)).toBeUndefined();
    });
  });

  describe('createMemoryCache', () => {
    it('honours the ttl with an injected clock', () => {
      let at = NOW;
      const cache = store.createMemoryCache({ now: () => at });

      cache.set('k', 'v');

      expect(cache.get('k', 500)).toBe('v');

      at += 501;

      expect(cache.get('k', 500)).toBeUndefined();
      expect(cache.get('other', 500)).toBeUndefined();
    });
  });

  describe('createRunJournal', () => {
    it('records completed units and lets a second instance resume the run', () => {
      const layout = store.createLayout(root);
      const started = new Date('2026-06-15T10:00:00.000Z');
      const first = store.createRunJournal(layout, { now: () => started });

      const runId = first.start('rankings', { keywords: 2 });

      first.markDone(runId, 'running|en-US');
      first.markDone(runId, 'running|en-US');
      first.markDone(runId, 'tracker|en-US');

      const second = store.createRunJournal(layout, { now: () => new Date() });
      const resumed = second.latestUnfinished('rankings');

      expect(resumed?.runId).toBe(runId);
      expect(second.load(runId)?.done).toEqual(['running|en-US', 'tracker|en-US']);
    });

    it('stops offering a run once it is finished', () => {
      const layout = store.createLayout(root);
      const journal = store.createRunJournal(layout, {
        now: () => new Date('2026-06-15T10:00:00.000Z'),
      });
      const runId = journal.start('competitors');

      expect(journal.latestUnfinished('competitors')?.runId).toBe(runId);

      journal.finish(runId);

      expect(journal.load(runId)?.finishedAt).not.toBeNull();
      expect(journal.latestUnfinished('competitors')).toBeNull();
    });

    it('offers no unfinished run when none was started', () => {
      const journal = store.createRunJournal(store.createLayout(root));

      expect(journal.latestUnfinished('rankings')).toBeNull();
    });
  });

  describe('paths and helpers', () => {
    it('slugs free text into lowercase hyphenated segments', () => {
      expect(store.slug('Hello World!! 2')).toBe('hello-world-2');
      expect(store.slug('  --Musclog.App--  ')).toBe('musclog-app');
      expect(store.slug('com.werules.logger')).toBe('com-werules-logger');
    });

    it('takes the year and month from an ISO timestamp', () => {
      expect(store.monthOf('2026-03-15T10:00:00.000Z')).toBe('2026-03');
    });

    it('builds the keyword, ranking, competitor and review paths', () => {
      const layout = store.createLayout(root) as {
        root: string;
        keywordsFile: (store: string, market: string) => string;
        rankingsDir: (store: string, market: string) => string;
        rankingsFile: (store: string, market: string, month: string) => string;
        competitorFile: (store: string, appId: string) => string;
        reviewsFile: (store: string, appId: string) => string;
        firstPartyFile: (name: string) => string;
        runsDir: string;
        cacheDir: string;
      };

      expect(layout.root).toBe(root);
      expect(layout.keywordsFile('app-store', 'en-US')).toBe(
        path.join(root, 'keywords', 'app-store', 'en-US.json')
      );
      expect(layout.rankingsDir('google-play', 'de-DE')).toBe(
        path.join(root, 'rankings', 'google-play', 'de-DE')
      );
      expect(layout.rankingsFile('app-store', 'en-US', '2026-06')).toBe(
        path.join(root, 'rankings', 'app-store', 'en-US', '2026-06.jsonl')
      );
      expect(layout.competitorFile('google-play', 'com.Example App')).toBe(
        path.join(root, 'competitors', 'google-play', 'com-example-app.jsonl')
      );
      expect(layout.reviewsFile('app-store', '123 456')).toBe(
        path.join(root, 'reviews', 'app-store', '123-456.json')
      );
      expect(layout.firstPartyFile('search-console')).toBe(
        path.join(root, 'first-party', 'search-console.json')
      );
      expect(layout.runsDir).toBe(path.join(root, 'cache', 'runs'));
      expect(layout.cacheDir).toBe(path.join(root, 'cache', 'http'));
    });

    it('lists files recursively and returns an empty list for a missing directory', () => {
      store.writeFileAtomic(path.join(root, 'a.json'), '1');
      store.writeFileAtomic(path.join(root, 'deep', 'b.json'), '2');

      expect(
        store
          .listFiles(root)
          .map((file) => path.relative(root, file))
          .sort()
      ).toEqual(['a.json', path.join('deep', 'b.json')]);
      expect(store.listFiles(path.join(root, 'missing'))).toEqual([]);
    });

    it('creates nested directories and tolerates an existing one', () => {
      const dir = path.join(root, 'x', 'y', 'z');

      store.ensureDir(dir);
      store.ensureDir(dir);

      expect(fs.statSync(dir).isDirectory()).toBe(true);
    });
  });

  describe('pruneDirectory', () => {
    it('removes only files older than the cutoff', () => {
      const oldFile = path.join(root, 'cache', 'old.json');
      const newFile = path.join(root, 'cache', 'new.json');
      const nestedOld = path.join(root, 'cache', 'deep', 'older.json');

      store.writeFileAtomic(oldFile, 'old');
      store.writeFileAtomic(newFile, 'new');
      store.writeFileAtomic(nestedOld, 'older');

      const tenDaysAgo = new Date(NOW - 10 * DAY_MS);
      const oneDayAgo = new Date(NOW - DAY_MS);

      fs.utimesSync(oldFile, tenDaysAgo, tenDaysAgo);
      fs.utimesSync(nestedOld, tenDaysAgo, tenDaysAgo);
      fs.utimesSync(newFile, oneDayAgo, oneDayAgo);

      expect(store.pruneDirectory(path.join(root, 'cache'), 7, NOW)).toBe(2);
      expect(fs.existsSync(oldFile)).toBe(false);
      expect(fs.existsSync(nestedOld)).toBe(false);
      expect(fs.existsSync(newFile)).toBe(true);
    });

    it('returns zero for a missing directory', () => {
      expect(store.pruneDirectory(path.join(root, 'absent'), 7, NOW)).toBe(0);
    });
  });
});
