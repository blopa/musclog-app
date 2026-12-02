type Observation = {
  store: string;
  country: string;
  language: string;
  keyword: string;
  collectedAt: string;
  status: string;
  rank: number | null;
  depth: number;
  results: unknown[];
};

type LedgerRow = {
  date: string;
  change: string;
  target: string;
  evidence: string;
  reviewOn: string;
  status?: string;
};

type Reviewed = {
  target: string;
  status: string;
  ranking: {
    comparedSeries: number;
    meanChange: number | null;
    verdict: string;
    note: string;
    rows: { keyword: string; before: number | null; after: number | null; change: number }[];
  };
  conversion: { sufficient: boolean; insufficientBecause: string | null } | null;
};

type Digest = {
  dataQuality: {
    sources: {
      name: string;
      stale: boolean | null;
      failed: string | null;
      ageDays: number | null;
    }[];
    insufficient: string[];
    failed: Record<string, string>;
    unavailable: Record<string, string>;
  };
  ledger: { entries: { status: string }[]; due: Reviewed[] };
  discoverability: { stores: Record<string, { tracked: number; notListed: number }> };
};

const report = require('../aso/report') as {
  buildAsoDigest: (input: {
    state: Record<string, unknown>;
    config: Record<string, unknown>;
    audit?: unknown[];
    status?: Record<string, unknown>;
    now?: Date;
  }) => Digest;
  renderAsoMarkdown: (digest: Digest) => string;
  reviewLedgerEntry: (
    entry: LedgerRow,
    observations: Observation[],
    overviewDays: Record<string, { visitors: number; acquisitions: number }>,
    options: { now: Date; windowDays?: number }
  ) => Reviewed;
  seriesForLedgerTarget: (
    target: string,
    series: { store: string; country: string; language: string; keyword: string }[]
  ) => unknown[];
};

const { loadAsoConfig } = require('../aso/config') as {
  loadAsoConfig: (options: {
    env: Record<string, string | undefined>;
    configPath: string;
    easPath: string;
  }) => Record<string, unknown>;
};

const NOW = new Date('2026-12-10T12:00:00Z');
const config = loadAsoConfig({
  env: {},
  configPath: '/nonexistent/config.json',
  easPath: '/nonexistent/eas.json',
});

function observation(keyword: string, day: string, rank: number | null): Observation {
  return {
    store: 'google-play',
    country: 'us',
    language: 'en',
    keyword,
    collectedAt: `${day}T10:00:00.000Z`,
    status: rank === null ? 'not_in_depth' : 'ranked',
    rank,
    depth: 30,
    results: [],
  };
}

function entry(overrides: Partial<LedgerRow> = {}): LedgerRow {
  return {
    date: '2026-11-20',
    change: 'Play title rewrite',
    target: 'play:en-US:title',
    evidence: 'baseline',
    reviewOn: '2026-12-05',
    ...overrides,
  };
}

function emptyState(overrides: Record<string, unknown> = {}) {
  return {
    now: NOW,
    keywordRecords: new Map(),
    observations: [],
    competitorRecords: {},
    competitors: [],
    reviews: [],
    presence: null,
    overviewHistory: { days: {} },
    applePopularity: {},
    ledger: [],
    markets: [],
    marketKeys: [],
    ...overrides,
  };
}

const options = { now: NOW };

describe('reviewLedgerEntry', () => {
  it('compares the last rank before the change date with the last one after it', () => {
    const observations = ['gym log', 'workout app', 'lift tracker'].flatMap((keyword) => [
      observation(keyword, '2026-11-10', 12),
      observation(keyword, '2026-11-18', 10),
      observation(keyword, '2026-12-01', 4),
      observation(keyword, '2026-12-08', 3),
    ]);
    const reviewed = report.reviewLedgerEntry(entry(), observations, {}, options);

    expect(reviewed.ranking.comparedSeries).toBe(3);
    expect(reviewed.ranking.meanChange).toBe(7);
    expect(reviewed.ranking.verdict).toBe('moved (ranks improved)');
    expect(reviewed.ranking.rows[0]).toMatchObject({ before: 10, after: 3, change: 7 });
  });

  it('calls a drop in ranks worse and a small change flat', () => {
    const worse = ['a one', 'b two', 'c three'].flatMap((keyword) => [
      observation(keyword, '2026-11-10', 3),
      observation(keyword, '2026-12-08', 9),
    ]);
    const flat = ['a one', 'b two', 'c three'].flatMap((keyword) => [
      observation(keyword, '2026-11-10', 6),
      observation(keyword, '2026-12-08', 6),
    ]);

    expect(report.reviewLedgerEntry(entry(), worse, {}, options).ranking.verdict).toBe(
      'worse (ranks fell)'
    );
    expect(report.reviewLedgerEntry(entry(), flat, {}, options).ranking.verdict).toBe('flat');
  });

  it('says there is too little data under three comparable series', () => {
    const reviewed = report.reviewLedgerEntry(
      entry(),
      [observation('gym log', '2026-11-10', 12), observation('gym log', '2026-12-08', 2)],
      {},
      options
    );

    expect(reviewed.ranking.comparedSeries).toBe(1);
    expect(reviewed.ranking.verdict).toBe('too little data');
  });

  it('cannot compare when no observation exists on both sides of the change', () => {
    const reviewed = report.reviewLedgerEntry(
      entry(),
      [observation('gym log', '2026-12-01', 4), observation('gym log', '2026-12-08', 3)],
      {},
      options
    );

    expect(reviewed.ranking.comparedSeries).toBe(0);
    expect(reviewed.ranking.meanChange).toBeNull();
    expect(reviewed.ranking.note).toContain('cannot be compared');
  });

  it('ignores failed and not_listed observations instead of reading them as lost ranks', () => {
    const failed = { ...observation('gym log', '2026-12-08', null), status: 'failed' };
    const notListed = { ...observation('gym log', '2026-11-10', null), status: 'not_listed' };

    expect(
      report.reviewLedgerEntry(entry(), [failed, notListed], {}, options).ranking.comparedSeries
    ).toBe(0);
  });

  it('adds the conversion comparison only for Play targets and reports it as insufficient with no data', () => {
    const play = report.reviewLedgerEntry(entry(), [], {}, options);
    const apple = report.reviewLedgerEntry(
      entry({ target: 'appstore:en-US:subtitle' }),
      [],
      {},
      options
    );

    expect(play.conversion?.sufficient).toBe(false);
    expect(play.conversion?.insufficientBecause).toContain('days before the change');
    expect(apple.conversion).toBeNull();
  });

  it('reads the status of a row: given, else prepared or published from the change text', () => {
    expect(report.reviewLedgerEntry(entry({ status: 'running' }), [], {}, options).status).toBe(
      'running'
    );
    expect(
      report.reviewLedgerEntry(
        entry({ change: 'Prepared, not deployed: new title' }),
        [],
        {},
        options
      ).status
    ).toBe('prepared');
    expect(report.reviewLedgerEntry(entry(), [], {}, options).status).toBe('published');
  });
});

describe('seriesForLedgerTarget', () => {
  const series = [
    { store: 'google-play', country: 'us', language: 'en', keyword: 'gym log' },
    { store: 'google-play', country: 'de', language: 'de', keyword: 'gym log' },
    { store: 'app-store', country: 'us', language: 'en', keyword: 'gym log' },
    { store: 'google-play', country: 'us', language: 'en', keyword: 'lift tracker' },
  ];

  it('selects one keyword in one market for a kw target', () => {
    expect(report.seriesForLedgerTarget('kw:google-play:us-en:gym log', series)).toEqual([
      series[0],
    ]);
  });

  it('selects every series of the store for a listing target', () => {
    expect(report.seriesForLedgerTarget('play:de-DE:short', series)).toHaveLength(3);
    expect(report.seriesForLedgerTarget('appstore:de-DE:keywords', series)).toHaveLength(1);
    expect(report.seriesForLedgerTarget('play-listing', series)).toHaveLength(3);
  });

  it('selects nothing for a website target', () => {
    expect(report.seriesForLedgerTarget('/tools/one-rep-max', series)).toEqual([]);
  });
});

describe('buildAsoDigest data quality', () => {
  it('lists only sources that have an error as failed and the rest as unavailable', () => {
    const digest = report.buildAsoDigest({
      state: emptyState(),
      config,
      now: NOW,
      status: {
        rankings: { ok: false, at: '2026-12-10T10:00:00Z', error: 'timeout' },
        'app-store-live': {
          status: 'unavailable',
          ok: false,
          reason: 'Not on the public App Store yet.',
        },
        'apple-ads': { status: 'unavailable', reason: 'Apple Ads is not set up.', ok: false },
        'apple-analytics': { status: 'ok', ok: true },
        competitors: { ok: false },
      },
    });

    expect(digest.dataQuality.failed).toEqual({ rankings: 'timeout' });
    expect(digest.dataQuality.unavailable).toEqual({
      'app-store-live': 'Not on the public App Store yet.',
      'apple-ads': 'Apple Ads is not set up.',
      competitors: 'No data from this source.',
    });
    expect(JSON.stringify(digest.dataQuality)).not.toContain('undefined');
  });

  it('marks sources with no data or old data, and says rank movement needs two days', () => {
    const digest = report.buildAsoDigest({ state: emptyState(), config, now: NOW });
    const byName = Object.fromEntries(
      digest.dataQuality.sources.map((source) => [source.name, source])
    );

    expect(byName.rankings.stale).toBeNull();
    expect(byName.rankings.ageDays).toBeNull();
    expect(digest.dataQuality.insufficient).toEqual(
      expect.arrayContaining([
        expect.stringContaining('at least two observations'),
        'No ranking observation yet.',
      ])
    );

    const old = report.buildAsoDigest({
      state: emptyState({ observations: [observation('gym log', '2026-11-20', 5)] }),
      config,
      now: NOW,
    });
    const rankings = old.dataQuality.sources.find((source) => source.name === 'rankings');

    expect(rankings?.stale).toBe(true);
    expect(rankings?.ageDays).toBe(20);
  });

  it('reads a failed source from its own status entry only', () => {
    const digest = report.buildAsoDigest({
      state: emptyState(),
      config,
      now: NOW,
      status: { rankings: { ok: false, error: 'blocked' } },
    });
    const sources = Object.fromEntries(
      digest.dataQuality.sources.map((source) => [source.name, source])
    );

    expect(sources.rankings.failed).toBe('blocked');
    expect(sources.reviews.failed).toBeNull();
  });
});

describe('buildAsoDigest ledger and rendering', () => {
  it('lists due ASO ledger rows with their review and ignores website rows and finished ones', () => {
    const digest = report.buildAsoDigest({
      state: emptyState({
        ledger: [
          entry(),
          entry({ target: '/tools/one-rep-max' }),
          entry({ target: 'kw:google-play:us-en:gym log', status: 'completed' }),
          entry({ target: 'play:de-DE:short', reviewOn: '2027-01-30' }),
        ],
      }),
      config,
      now: NOW,
    });

    expect(digest.ledger.entries).toHaveLength(3);
    expect(digest.ledger.due.map((row) => row.target)).toEqual(['play:en-US:title']);
  });

  it('renders markdown that names failures and unavailable sources separately', () => {
    const digest = report.buildAsoDigest({
      state: emptyState(),
      config,
      now: NOW,
      status: {
        rankings: { ok: false, error: 'timeout' },
        'apple-ads': { status: 'unavailable', reason: 'Apple Ads is not set up.', ok: false },
      },
    });
    const markdown = report.renderAsoMarkdown(digest);

    expect(markdown).toContain('- **rankings** failed: timeout');
    expect(markdown).toContain('- **apple-ads** unavailable: Apple Ads is not set up.');
    expect(markdown).not.toContain('undefined');
    expect(markdown).not.toContain('NaN');
  });
});
