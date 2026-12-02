import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

type TermRow = {
  term: string;
  visitors: number | null;
  acquisitions: number | null;
  country: string | null;
};

type Window = {
  observed: number;
  visitors: number;
  acquisitions: number;
  conversion: number | null;
};

type Around = {
  before: Window;
  after: Window;
  sufficient: boolean;
  insufficientBecause: string | null;
  caveat: string;
};

type Presence = {
  snapshot: {
    generatedAt?: string;
    sources?: {
      gsc?: {
        data?: {
          queries?: Array<{ query: string; impressions: number; clicks: number; position: number }>;
        };
      };
      play?: { data?: { storePerformance?: { skipped?: string; [key: string]: unknown } } };
    };
  };
} | null;

type Signal = {
  keyword: string;
  source: string;
  impressions: number | null;
  clicks: number | null;
  country?: string | null;
};

const firstParty = require('../aso/firstParty') as {
  IMPORT_KINDS: Record<string, Record<string, RegExp>>;
  conversionAround: (
    days: Record<string, { visitors: number; acquisitions: number }>,
    date: string,
    options?: { windowDays?: number; today?: string }
  ) => Around;
  firstPartyKeywordSignals: (options: { presence: Presence; importsDir: string }) => Signal[];
  importSearchTerms: (options: { dir: string; file: string; kind: string; now?: Date }) => {
    target: string;
    rows: number;
    duplicate: boolean;
  };
  latestPresenceSnapshot: (dir?: string) => { name: string; snapshot: unknown } | null;
  loadSearchTerms: (
    dir: string,
    kind: string
  ) => { schema: number; kind: string; importedAt: string; source: string; rows: TermRow[] } | null;
  mergeOverviewHistory: (
    file: string,
    overall: Array<{ key: string; visitors: number; acquisitions: number }>
  ) => { days: Record<string, { visitors: number; acquisitions: number }> };
  parseSearchTermsCsv: (buffer: Buffer, kind: string) => TermRow[];
  playPerformance: (presence: Presence) => { status: string; reason?: string };
  searchConsoleSeeds: (
    presence: Presence,
    options?: { minImpressions?: number }
  ) => Array<{ query: string; impressions: number; clicks: number; position: number }>;
};

const created: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'aso-first-party-'));

  created.push(dir);

  return dir;
}

function utf16WithBom(text: string): Buffer {
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
}

function daysFrom(start: string, count: number, visitors: number, acquisitions: number) {
  const days: Record<string, { visitors: number; acquisitions: number }> = {};

  for (let index = 0; index < count; index += 1) {
    const date = new Date(Date.parse(`${start}T00:00:00Z`) + index * 86_400_000)
      .toISOString()
      .slice(0, 10);

    days[date] = { visitors, acquisitions };
  }

  return days;
}

const HEADER = 'Search term,Impressions,Installs,Country';

afterEach(async () => {
  await Promise.all(created.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('parseSearchTermsCsv', () => {
  it('reads a UTF-8 export into normalised rows', () => {
    const csv = `${HEADER}\nworkout log,1200,30,US\ngym app,500,12,DE\n`;

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv, 'utf8'), 'play-search-terms')).toEqual([
      { term: 'workout log', visitors: 1200, acquisitions: 30, country: 'us' },
      { term: 'gym app', visitors: 500, acquisitions: 12, country: 'de' },
    ]);
  });

  it('reads an empty metric cell as unknown and a decimal comma as a decimal', () => {
    const csv = `${HEADER}\nworkout log,,30,US\ngym app,"1,5",12,DE\nlift app,"1,500",7,NL\n`;

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv, 'utf8'), 'play-search-terms')).toEqual([
      { term: 'workout log', visitors: null, acquisitions: 30, country: 'us' },
      { term: 'gym app', visitors: 1.5, acquisitions: 12, country: 'de' },
      { term: 'lift app', visitors: 1500, acquisitions: 7, country: 'nl' },
    ]);
  });

  it('reads a UTF-16LE export that starts with a byte order mark', () => {
    const csv = `${HEADER}\r\nlift tracker,800,20,NL\r\n`;

    expect(firstParty.parseSearchTermsCsv(utf16WithBom(csv), 'play-search-terms')).toEqual([
      { term: 'lift tracker', visitors: 800, acquisitions: 20, country: 'nl' },
    ]);
  });

  it('keeps a quoted field that contains a comma as one term', () => {
    const csv = `${HEADER}\n"gym, log",40,2,US\n`;

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv), 'play-search-terms')[0].term).toBe(
      'gym, log'
    );
  });

  it('reads thousands separators inside quoted numbers', () => {
    const csv = `${HEADER}\nworkout log,"1,200","3,004",US\n`;

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv), 'play-search-terms')[0]).toMatchObject({
      visitors: 1200,
      acquisitions: 3004,
    });
  });

  it('reads the columns of the app store kind by its own header names', () => {
    const csv = 'Search term,Impressions,Downloads,Territory\nworkout log,900,15,FR\n';

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv), 'app-store-search-terms')).toEqual([
      { term: 'workout log', visitors: 900, acquisitions: 15, country: 'fr' },
    ]);
  });

  it('returns null for a metric whose column is absent', () => {
    const csv = 'Query,Views\nworkout log,70\n';

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv), 'play-search-terms')).toEqual([
      { term: 'workout log', visitors: 70, acquisitions: null, country: null },
    ]);
  });

  it('drops rows without a search term', () => {
    const csv = `${HEADER}\n,10,1,US\nworkout log,20,2,US\n`;

    expect(firstParty.parseSearchTermsCsv(Buffer.from(csv), 'play-search-terms')).toHaveLength(1);
  });

  it('throws for an unknown import kind and names the known ones', () => {
    expect(() => firstParty.parseSearchTermsCsv(Buffer.from(HEADER), 'bogus-kind')).toThrow(
      'Unknown import kind "bogus-kind"'
    );
  });

  it('throws when no column names a search term', () => {
    expect(() =>
      firstParty.parseSearchTermsCsv(Buffer.from('Foo,Bar\n1,2\n'), 'play-search-terms')
    ).toThrow('No search-term column in the CSV (columns: Foo, Bar).');
  });

  it('throws when the file has no rows', () => {
    expect(() => firstParty.parseSearchTermsCsv(Buffer.alloc(0), 'play-search-terms')).toThrow(
      'The CSV has no rows.'
    );
  });
});

describe('importSearchTerms and loadSearchTerms', () => {
  it('writes the rows under the kind folder and reads the newest import back', async () => {
    const root = await tempDir();
    const imports = path.join(root, 'imports');
    const first = path.join(root, 'first.csv');
    const second = path.join(root, 'second.csv');

    await writeFile(first, `${HEADER}\nworkout log,1200,30,US\ngym app,500,12,DE\n`);
    await writeFile(second, `${HEADER}\nstrength log,700,9,US\n`);

    const written = firstParty.importSearchTerms({
      dir: imports,
      file: first,
      kind: 'play-search-terms',
      now: new Date('2026-03-04T10:00:00Z'),
    });

    expect(written.target).toMatch(
      new RegExp(
        `^${imports.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/play-search-terms/2026-03-04-[0-9a-f]{8}\\.json$`
      )
    );
    expect(written).toMatchObject({ rows: 2, duplicate: false });

    const stored = JSON.parse(await readFile(written.target, 'utf8')) as {
      rows: TermRow[];
      source: string;
    };

    expect(stored.source).toBe('first.csv');
    expect(stored.rows).toHaveLength(2);

    expect(
      firstParty.importSearchTerms({
        dir: imports,
        file: first,
        kind: 'play-search-terms',
        now: new Date('2026-03-04T11:00:00Z'),
      })
    ).toEqual({ target: written.target, rows: 2, duplicate: true });

    firstParty.importSearchTerms({
      dir: imports,
      file: second,
      kind: 'play-search-terms',
      now: new Date('2026-03-10T10:00:00Z'),
    });

    expect(firstParty.loadSearchTerms(imports, 'play-search-terms')?.rows).toEqual([
      { term: 'strength log', visitors: 700, acquisitions: 9, country: 'us' },
    ]);
  });

  it('returns null when nothing was imported for the kind', async () => {
    const root = await tempDir();

    expect(firstParty.loadSearchTerms(path.join(root, 'imports'), 'play-search-terms')).toBeNull();
  });
});

describe('conversionAround', () => {
  const date = '2026-02-01';

  it('is insufficient when a window has days but no listing visitors', () => {
    const days = {
      ...daysFrom('2026-01-22', 10, 0, 0),
      ...daysFrom('2026-02-01', 10, 100, 10),
    };
    const result = firstParty.conversionAround(days, date, { windowDays: 10 });

    expect(result.sufficient).toBe(false);
    expect(result.insufficientBecause).toContain('no listing visitors in the window before');
    expect(result.before.conversion).toBeNull();
  });

  it('compares the conversion before and after a change when both sides have enough days', () => {
    const days = {
      ...daysFrom('2026-01-22', 10, 100, 5),
      ...daysFrom('2026-02-01', 10, 100, 10),
    };
    const result = firstParty.conversionAround(days, date, { windowDays: 10 });

    expect(result.sufficient).toBe(true);
    expect(result.insufficientBecause).toBeNull();
    expect(result.before).toEqual({
      observed: 10,
      visitors: 1000,
      acquisitions: 50,
      conversion: 0.05,
    });
    expect(result.after).toEqual({
      observed: 10,
      visitors: 1000,
      acquisitions: 100,
      conversion: 0.1,
    });
    expect(result.caveat).toContain('not proof the change caused it');
  });

  it('is insufficient when there are no observations before the change', () => {
    const days = daysFrom('2026-02-01', 10, 100, 10);
    const result = firstParty.conversionAround(days, date, { windowDays: 10 });

    expect(result.sufficient).toBe(false);
    expect(result.insufficientBecause).toBe('only 0 of 10 days before the change');
  });

  it('is insufficient when there are no observations after the change', () => {
    const days = daysFrom('2026-01-22', 10, 100, 5);
    const result = firstParty.conversionAround(days, date, { windowDays: 10 });

    expect(result.sufficient).toBe(false);
    expect(result.insufficientBecause).toBe('only 0 of 10 days after the change');
  });

  it('is insufficient when fewer than 70 percent of the days before the change were observed', () => {
    const days = {
      ...daysFrom('2026-01-22', 6, 100, 5),
      ...daysFrom('2026-02-01', 10, 100, 10),
    };
    const result = firstParty.conversionAround(days, date, { windowDays: 10 });

    expect(result.sufficient).toBe(false);
    expect(result.insufficientBecause).toBe('only 6 of 10 days before the change');
  });

  it('is insufficient when the after window is not over yet and says so', () => {
    const days = {
      ...daysFrom('2026-01-22', 10, 100, 5),
      ...daysFrom('2026-02-01', 3, 100, 10),
    };
    const result = firstParty.conversionAround(days, date, {
      windowDays: 10,
      today: '2026-02-05',
    });

    expect(result.sufficient).toBe(false);
    expect(result.insufficientBecause).toBe(
      'only 3 of 10 days after the change (the window is not over yet)'
    );
  });

  it('reports no conversion when the window has no visitors', () => {
    const days = {
      ...daysFrom('2026-01-22', 10, 0, 0),
      ...daysFrom('2026-02-01', 10, 100, 10),
    };
    const result = firstParty.conversionAround(days, date, { windowDays: 10 });

    expect(result.before.conversion).toBeNull();
    expect(result.before.visitors).toBe(0);
  });
});

describe('mergeOverviewHistory', () => {
  it('adds new days and overwrites a day seen again without duplicating it', async () => {
    const root = await tempDir();
    const file = path.join(root, 'overview.json');

    firstParty.mergeOverviewHistory(file, [
      { key: '2026-01-01', visitors: 10, acquisitions: 1 },
      { key: '2026-01-02', visitors: 20, acquisitions: 2 },
    ]);

    const merged = firstParty.mergeOverviewHistory(file, [
      { key: '2026-01-02', visitors: 25, acquisitions: 3 },
      { key: '2026-01-03', visitors: 30, acquisitions: 4 },
    ]);

    expect(Object.keys(merged.days)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
    expect(merged.days['2026-01-02']).toEqual({ visitors: 25, acquisitions: 3 });

    const onDisk = JSON.parse(await readFile(file, 'utf8')) as { days: Record<string, unknown> };

    expect(Object.keys(onDisk.days)).toHaveLength(3);
  });

  it('accepts no overview rows and keeps the existing history', async () => {
    const root = await tempDir();
    const file = path.join(root, 'overview.json');

    firstParty.mergeOverviewHistory(file, [{ key: '2026-01-01', visitors: 10, acquisitions: 1 }]);

    expect(firstParty.mergeOverviewHistory(file, undefined as never).days).toEqual({
      '2026-01-01': { visitors: 10, acquisitions: 1 },
    });
  });
});

describe('searchConsoleSeeds and firstPartyKeywordSignals', () => {
  const presence: Presence = {
    snapshot: {
      sources: {
        gsc: {
          data: {
            queries: [
              { query: 'gym log', impressions: 4, clicks: 0, position: 12 },
              { query: 'workout tracker', impressions: 50, clicks: 3, position: 8 },
              { query: 'lift log', impressions: 5, clicks: 1, position: 15 },
            ],
          },
        },
      },
    },
  };

  it('drops queries under the impressions threshold and sorts the rest by impressions', () => {
    expect(firstParty.searchConsoleSeeds(presence).map((row) => row.query)).toEqual([
      'workout tracker',
      'lift log',
    ]);
  });

  it('honours a custom impressions threshold', () => {
    expect(
      firstParty.searchConsoleSeeds(presence, { minImpressions: 50 }).map((row) => row.query)
    ).toEqual(['workout tracker']);
  });

  it('returns no seeds without a Search Console snapshot', () => {
    expect(firstParty.searchConsoleSeeds(null)).toEqual([]);
  });

  it('combines Search Console seeds with imported terms, tagged by source', async () => {
    const root = await tempDir();
    const csv = path.join(root, 'terms.csv');
    const imports = path.join(root, 'imports');

    await writeFile(csv, `${HEADER}\nworkout log,1200,30,US\n`);
    firstParty.importSearchTerms({ dir: imports, file: csv, kind: 'play-search-terms' });

    expect(firstParty.firstPartyKeywordSignals({ presence, importsDir: imports })).toEqual([
      { keyword: 'workout tracker', source: 'search-console', impressions: 50, clicks: 3 },
      { keyword: 'lift log', source: 'search-console', impressions: 5, clicks: 1 },
      {
        keyword: 'workout log',
        source: 'play-search-terms',
        impressions: 1200,
        clicks: 30,
        country: 'us',
      },
    ]);
  });

  it('returns only imported terms when there is no presence snapshot', async () => {
    const root = await tempDir();

    expect(firstParty.firstPartyKeywordSignals({ presence: null, importsDir: root })).toEqual([]);
  });
});

describe('latestPresenceSnapshot', () => {
  it('returns the newest dated snapshot directory', async () => {
    const root = await tempDir();

    for (const name of ['2026-01-05', '2026-02-03']) {
      await mkdir(path.join(root, name));
      await writeFile(path.join(root, name, 'snapshot.json'), JSON.stringify({ taken: name }));
    }

    expect(firstParty.latestPresenceSnapshot(root)).toEqual({
      name: '2026-02-03',
      snapshot: { taken: '2026-02-03' },
    });
  });

  it('returns null for an empty directory', async () => {
    const root = await tempDir();

    expect(firstParty.latestPresenceSnapshot(root)).toBeNull();
  });

  it('returns null for a missing directory', async () => {
    const root = await tempDir();

    expect(firstParty.latestPresenceSnapshot(path.join(root, 'missing'))).toBeNull();
  });
});

describe('playPerformance', () => {
  it('reports unavailable with the skip reason when the Play snapshot was skipped', () => {
    expect(
      firstParty.playPerformance({
        snapshot: { sources: { play: { data: { storePerformance: { skipped: 'no bucket' } } } } },
      })
    ).toEqual({ status: 'unavailable', reason: 'no bucket' });
  });
});

describe('IMPORT_KINDS', () => {
  it('declares a column matcher for every metric of both kinds', () => {
    expect(Object.keys(firstParty.IMPORT_KINDS).sort()).toEqual([
      'app-store-search-terms',
      'play-search-terms',
    ]);

    for (const spec of Object.values(firstParty.IMPORT_KINDS)) {
      expect(Object.keys(spec).sort()).toEqual(['acquisitions', 'country', 'term', 'visitors']);
    }
  });
});
