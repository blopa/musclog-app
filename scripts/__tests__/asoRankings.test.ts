type Result = { rank: number; appId: string; title: string };
type Observation = {
  store: string;
  country: string;
  language: string;
  keyword: string;
  collectedAt: string;
  depth: number;
  status: 'ranked' | 'not_in_depth' | 'not_listed' | 'failed';
  rank: number | null;
  results: Array<Record<string, unknown>>;
  error?: string;
};
type Series = {
  key: string;
  store: string;
  keyword: string;
  lastAttemptStatus: string;
  latest: { status: string; rank: number; depth: number } | null;
  previous: { status: string; rank: number } | null;
  delta: number | null;
  newlyRanked: boolean;
  lost: boolean;
  buckets: { top3: boolean; top10: boolean; top20: boolean; top50: boolean } | null;
  nearMiss: { to: 'top3' | 'top10'; rank: number } | null;
  volatility: number | null;
  overtakenBy: Array<{ appId: string; title: string; from: number; to: number }>;
  ageDays: number;
};
type Store = {
  tracked: number;
  measured: number;
  ranked: number;
  notInDepth: number;
  failedLast: number;
  notListed: number;
  top3: number;
  top10: number;
  top20: number;
  top50: number;
  visibilityIndex: number | null;
};

const rankings = require('../aso/rankings') as {
  RANK_METHODS: Record<string, { source: string; kind: string }>;
  analyzeRankings: (
    observations: Observation[],
    options?: { now?: Date; competitorIds?: Set<string> }
  ) => Series[];
  buildObservation: (input: {
    store: string;
    market: { country: string; language: string };
    keyword: string;
    results?: Result[];
    ownIds: string[];
    depth: number;
    runId?: string;
    collectedAt: string;
    topStored?: number;
    listed?: boolean;
    error?: string | null;
  }) => Observation;
  compactResult: (result: Result) => Record<string, unknown>;
  observationKey: (observation: Observation) => string;
  observeMarket: (input: {
    store: string;
    market: { country: string; language: string };
    keywords: string[];
    ownIds: string[];
    depth: number;
    search: (keyword: string) => Promise<Result[]>;
    isListed?: () => Promise<boolean>;
    runId: string;
    now?: () => Date;
    topStored?: number;
    recentKeys?: Set<string>;
    isDone?: (key: string) => boolean;
    onObservation?: (observation: Observation, key: string) => void;
  }) => Promise<{ observations: Observation[]; stopped: string | null }>;
  positionWeight: (rank: number | null | undefined) => number;
  seriesKey: (observation: {
    store: string;
    country: string;
    language: string;
    keyword: string;
  }) => string;
  summarizeRankings: (
    series: Series[],
    options?: { popularityOf?: (entry: Series) => number | null }
  ) => Record<string, Store>;
};

const scheduler = require('../aso/scheduler') as {
  BudgetExceededError: new (budget: number) => Error & { code: string };
  HostBlockedError: new (host: string, reason: string) => Error & { code: string };
  RequestTimeoutError: new (ms: number) => Error & { code: string };
};

const OWN = '111';
const MARKET = { country: 'us', language: 'en' };
const OWN_IDS = [OWN];

function board(ids: string[]): Result[] {
  return ids.map((appId, index) => ({ rank: index + 1, appId, title: `App ${appId}` }));
}

function boardWithOwn(ownRank: number | null, size = 30): string[] {
  return Array.from({ length: size }, (_, index) =>
    index + 1 === ownRank ? OWN : `c${index + 1}`
  );
}

function day(value: number): string {
  return `2026-11-${String(value).padStart(2, '0')}T12:00:00.000Z`;
}

function observe(
  dayNumber: number,
  outcome: number | null | 'failed' | 'unlisted',
  options: { store?: string; keyword?: string; depth?: number; ids?: string[] } = {}
): Observation {
  const { store = 'app-store', keyword = 'workout tracker', depth = 20, ids } = options;
  const collectedAt = day(dayNumber);

  if (outcome === 'failed') {
    return rankings.buildObservation({
      store,
      market: MARKET,
      keyword,
      ownIds: OWN_IDS,
      depth,
      runId: 'run',
      collectedAt,
      error: 'request failed',
    });
  }

  if (outcome === 'unlisted') {
    return rankings.buildObservation({
      store,
      market: MARKET,
      keyword,
      results: board(boardWithOwn(null)),
      ownIds: OWN_IDS,
      depth,
      runId: 'run',
      collectedAt,
      listed: false,
    });
  }

  return rankings.buildObservation({
    store,
    market: MARKET,
    keyword,
    results: board(ids ?? boardWithOwn(outcome)),
    ownIds: OWN_IDS,
    depth,
    runId: 'run',
    collectedAt,
  });
}

function analyzeOne(observations: Observation[], now = new Date('2026-11-10T12:00:00.000Z')) {
  const [entry] = rankings.analyzeRankings(observations, { now });

  return entry;
}

describe('buildObservation statuses', () => {
  const base = {
    store: 'app-store',
    market: MARKET,
    keyword: 'workout tracker',
    ownIds: OWN_IDS,
    depth: 20,
    runId: 'run',
    collectedAt: day(1),
  };

  it('reports ranked with the position when the app is inside the depth', () => {
    const observation = rankings.buildObservation({
      ...base,
      results: board(boardWithOwn(4)),
    });

    expect(observation.status).toBe('ranked');
    expect(observation.rank).toBe(4);
    expect(observation.depth).toBe(20);
  });

  it('reports not_in_depth when the app is only beyond the depth fetched', () => {
    const observation = rankings.buildObservation({
      ...base,
      results: board(boardWithOwn(25)),
    });

    expect(observation.status).toBe('not_in_depth');
    expect(observation.rank).toBeNull();
    expect(observation.resultCount).toBe(30);
  });

  it('reports not_in_depth when the app is absent from the results', () => {
    const observation = rankings.buildObservation({
      ...base,
      results: board(boardWithOwn(null)),
    });

    expect(observation.status).toBe('not_in_depth');
  });

  it('reports not_listed when the app is unavailable in that storefront', () => {
    const observation = rankings.buildObservation({
      ...base,
      results: board(boardWithOwn(null)),
      listed: false,
    });

    expect(observation.status).toBe('not_listed');
    expect(observation.rank).toBeNull();
  });

  it('still reports ranked for an app that is listed and present even when listed is false', () => {
    const observation = rankings.buildObservation({
      ...base,
      results: board(boardWithOwn(2)),
      listed: false,
    });

    expect(observation.status).toBe('ranked');
  });

  it('reports failed with no results and never as not_in_depth', () => {
    const observation = rankings.buildObservation({
      ...base,
      error: 'HTTP 503 from search',
    });

    expect(observation.status).toBe('failed');
    expect(observation.rank).toBeNull();
    expect(observation.results).toEqual([]);
    expect(observation.error).toBe('HTTP 503 from search');
  });

  it('keeps only the stored top results and the depth window', () => {
    const observation = rankings.buildObservation({
      ...base,
      results: board(boardWithOwn(null, 30)),
      topStored: 5,
    });

    expect(observation.results).toHaveLength(5);
  });

  it('records the method that says what the rank means', () => {
    const observation = rankings.buildObservation({ ...base, results: board(boardWithOwn(1)) });

    expect(observation.results[0]).toMatchObject({ rank: 1, appId: OWN });
    expect(observation.store).toBe('app-store');
    expect(rankings.RANK_METHODS['app-store']).toMatchObject({ kind: 'proxy' });
    expect(rankings.RANK_METHODS['google-play']).toMatchObject({ kind: 'proxy' });
  });

  it('compacts a result to the fields the report keeps', () => {
    expect(rankings.compactResult({ rank: 3, appId: 'c3', title: 'App c3' })).toEqual({
      rank: 3,
      appId: 'c3',
      title: 'App c3',
      developer: null,
      rating: null,
      ratingCount: null,
      installsMin: null,
    });
  });
});

describe('observeMarket', () => {
  const now = () => new Date('2026-11-01T00:00:00.000Z');

  it('observes every keyword in order and reports each one', async () => {
    const seen: string[] = [];
    const reported: string[] = [];
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha', 'beta'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      search: async (keyword) => {
        seen.push(keyword);

        return board(boardWithOwn(keyword === 'alpha' ? 2 : null));
      },
      onObservation: (_observation, key) => reported.push(key),
    });

    expect(seen).toEqual(['alpha', 'beta']);
    expect(result.stopped).toBeNull();
    expect(result.observations.map((observation) => observation.status)).toEqual([
      'ranked',
      'not_in_depth',
    ]);
    expect(reported).toHaveLength(2);
  });

  it('stops at a blocked host and says why, without asking for the remaining keywords', async () => {
    const seen: string[] = [];
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha', 'beta', 'gamma'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      search: async (keyword) => {
        seen.push(keyword);

        if (keyword === 'beta') {
          throw new scheduler.HostBlockedError('itunes.apple.com', '403 twice');
        }

        return board(boardWithOwn(1));
      },
    });

    expect(seen).toEqual(['alpha', 'beta']);
    expect(result.observations).toHaveLength(1);
    expect(result.stopped).toContain('itunes.apple.com is blocked for this run');
  });

  it('stops when the request budget is exhausted', async () => {
    const seen: string[] = [];
    const result = await rankings.observeMarket({
      store: 'google-play',
      market: MARKET,
      keywords: ['alpha', 'beta'],
      ownIds: OWN_IDS,
      depth: 30,
      runId: 'run',
      now,
      search: async (keyword) => {
        seen.push(keyword);

        throw new scheduler.BudgetExceededError(1500);
      },
    });

    expect(seen).toEqual(['alpha']);
    expect(result.observations).toHaveLength(0);
    expect(result.stopped).toBe('Request budget of 1500 exhausted for this run.');
  });

  it('records a timed-out keyword as failed and carries on with the next one', async () => {
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha', 'beta'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      search: async (keyword) => {
        if (keyword === 'alpha') {
          throw new scheduler.RequestTimeoutError(20_000);
        }

        return board(boardWithOwn(3));
      },
    });

    expect(result.stopped).toBeNull();
    expect(result.observations.map((observation) => observation.status)).toEqual([
      'failed',
      'ranked',
    ]);
    expect(result.observations[0]?.rank).toBeNull();
  });

  it('records an ordinary error as failed, not as not_in_depth', async () => {
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      search: async () => {
        throw new Error('socket hang up');
      },
    });

    expect(result.observations[0]).toMatchObject({ status: 'failed', error: 'socket hang up' });
  });

  it('skips keywords already recent or already done', async () => {
    const seen: string[] = [];
    const recentKey = rankings.seriesKey({
      store: 'app-store',
      country: MARKET.country,
      language: MARKET.language,
      keyword: 'alpha',
    });
    const doneKey = rankings.seriesKey({
      store: 'app-store',
      country: MARKET.country,
      language: MARKET.language,
      keyword: 'beta',
    });
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha', 'beta', 'gamma'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      recentKeys: new Set([recentKey]),
      isDone: (key) => key === doneKey,
      search: async (keyword) => {
        seen.push(keyword);

        return board(boardWithOwn(1));
      },
    });

    expect(seen).toEqual(['gamma']);
    expect(result.observations).toHaveLength(1);
  });

  it('marks results not_listed when the storefront says the app is unavailable', async () => {
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      isListed: async () => false,
      search: async () => board(boardWithOwn(null)),
    });

    expect(result.observations[0]?.status).toBe('not_listed');
  });

  it('treats a failing listing check as listed', async () => {
    const result = await rankings.observeMarket({
      store: 'app-store',
      market: MARKET,
      keywords: ['alpha'],
      ownIds: OWN_IDS,
      depth: 20,
      runId: 'run',
      now,
      isListed: async () => {
        throw new Error('listing check failed');
      },
      search: async () => board(boardWithOwn(null)),
    });

    expect(result.observations[0]?.status).toBe('not_in_depth');
  });
});

describe('analyzeRankings movement', () => {
  it('marks a series that became ranked after not being in depth as newly ranked', () => {
    const entry = analyzeOne([observe(1, null), observe(2, 8)]);

    expect(entry.newlyRanked).toBe(true);
    expect(entry.lost).toBe(false);
    expect(entry.delta).toBeNull();
  });

  it('marks a series that fell out of depth as lost', () => {
    const entry = analyzeOne([observe(1, 8), observe(2, null)]);

    expect(entry.lost).toBe(true);
    expect(entry.newlyRanked).toBe(false);
  });

  it('reports a positive delta when the app moved up', () => {
    const entry = analyzeOne([observe(1, 8), observe(2, 5)]);

    expect(entry.delta).toBe(3);
  });

  it('reports a negative delta when the app moved down', () => {
    const entry = analyzeOne([observe(1, 5), observe(2, 8)]);

    expect(entry.delta).toBe(-3);
  });

  it('does not compute a delta across a day in which the app was not in depth', () => {
    const entry = analyzeOne([observe(1, 5), observe(2, null), observe(3, 9)]);

    expect(entry.delta).toBeNull();
    expect(entry.lost).toBe(false);
  });

  it('excludes a failed day from movement and compares the last two measured days', () => {
    const entry = analyzeOne([observe(1, 10), observe(2, 'failed'), observe(3, 4)]);

    expect(entry.delta).toBe(6);
    expect(entry.lastAttemptStatus).toBe('ranked');
    expect(entry.latest?.rank).toBe(4);
    expect(entry.previous?.rank).toBe(10);
  });

  it('keeps the last measured state when the newest attempt failed', () => {
    const entry = analyzeOne([observe(1, 10), observe(2, 4), observe(3, 'failed')]);

    expect(entry.lastAttemptStatus).toBe('failed');
    expect(entry.latest?.rank).toBe(4);
    expect(entry.delta).toBe(6);
    expect(entry.ageDays).toBe(7);
  });

  it('never marks a failed-only series as lost or newly ranked', () => {
    const entry = analyzeOne([observe(1, 'failed'), observe(2, 'failed')]);

    expect(entry.latest).toBeNull();
    expect(entry.lost).toBe(false);
    expect(entry.newlyRanked).toBe(false);
    expect(entry.lastAttemptStatus).toBe('failed');
  });

  it('does not treat a failed day after a ranked day as the app dropping out of depth', () => {
    const entry = analyzeOne([observe(1, 3), observe(2, 'failed')]);

    expect(entry.lost).toBe(false);
    expect(entry.latest?.status).toBe('ranked');
  });

  it('does not count a not_listed observation as a measured position', () => {
    const entry = analyzeOne([observe(1, 3), observe(2, 'unlisted')]);

    expect(entry.latest?.rank).toBe(3);
    expect(entry.lastAttemptStatus).toBe('not_listed');
  });

  it('orders the history by collection time even when the input is shuffled', () => {
    const entry = analyzeOne([observe(3, 4), observe(1, 10), observe(2, 7)]);

    expect(entry.latest?.rank).toBe(4);
    expect(entry.previous?.rank).toBe(7);
    expect(entry.delta).toBe(3);
  });

  it('reports the age of the last attempt in whole days', () => {
    const entry = analyzeOne([observe(8, 2)], new Date('2026-11-10T12:00:00.000Z'));

    expect(entry.ageDays).toBe(2);
  });
});

describe('analyzeRankings near misses and buckets', () => {
  it('flags a rank just outside the top three as a near miss for the top three', () => {
    expect(analyzeOne([observe(1, 7)]).nearMiss).toEqual({ to: 'top3', rank: 7 });
  });

  it('flags a rank just outside the top ten as a near miss for the top ten', () => {
    expect(analyzeOne([observe(1, 12)]).nearMiss).toEqual({ to: 'top10', rank: 12 });
  });

  it('flags nothing for a rank already in the top three or beyond the top twenty', () => {
    expect(analyzeOne([observe(1, 2)]).nearMiss).toBeNull();
    expect(analyzeOne([observe(1, 1)]).nearMiss).toBeNull();
    expect(analyzeOne([observe(1, 'failed'), observe(2, null)]).nearMiss).toBeNull();
    expect(analyzeOne([observe(1, 25, { depth: 30 })]).nearMiss).toBeNull();
  });

  it('marks top buckets from the rank and depth', () => {
    expect(analyzeOne([observe(1, 2)]).buckets).toEqual({
      top3: true,
      top10: true,
      top20: true,
      top50: false,
    });
    expect(analyzeOne([observe(1, 15)]).buckets).toEqual({
      top3: false,
      top10: false,
      top20: true,
      top50: false,
    });
  });

  it('does not claim the top twenty when the depth is shorter than twenty', () => {
    const entry = analyzeOne([observe(1, 5, { store: 'google-play', depth: 10 })]);

    expect(entry.buckets).toEqual({ top3: false, top10: true, top20: false, top50: false });
  });

  it('has no buckets when the app is not ranked', () => {
    expect(analyzeOne([observe(1, null)]).buckets).toBeNull();
  });
});

describe('analyzeRankings volatility and competitors', () => {
  it('measures the spread of the last measured ranks once there are three', () => {
    expect(analyzeOne([observe(1, 2), observe(2, 4), observe(3, 6)]).volatility).toBe(1.6);
  });

  it('has no volatility with fewer than three measured days', () => {
    expect(analyzeOne([observe(1, 2), observe(2, 4)]).volatility).toBeNull();
  });

  it('ignores failed days when counting measured days for volatility', () => {
    const entry = analyzeOne([observe(1, 2), observe(2, 'failed'), observe(3, 4)]);

    expect(entry.volatility).toBeNull();
  });

  it('names a competitor that moved above the app from below it', () => {
    const previous = board(['p1', 'p2', 'p3', 'p4', OWN, 'p6', 'p7', 'p8', 'c9', 'p10']);
    const latest = board(['p1', 'c9', 'p3', 'p4', 'p5', OWN, 'p7', 'p8', 'p9', 'p10']);
    const entry = analyzeOne([rankingsObservation(1, previous), rankingsObservation(2, latest)]);

    expect(entry.overtakenBy).toEqual([{ appId: 'c9', title: 'App c9', from: 9, to: 2 }]);
  });

  it('ignores an overtaker that is not one of the competitor ids', () => {
    const previous = board(['p1', 'p2', 'p3', 'p4', OWN, 'p6', 'p7', 'p8', 'c9', 'p10']);
    const latest = board(['p1', 'c9', 'p3', 'p4', 'p5', OWN, 'p7', 'p8', 'p9', 'p10']);
    const [entry] = rankings.analyzeRankings(
      [rankingsObservation(1, previous), rankingsObservation(2, latest)],
      { now: new Date('2026-11-10T12:00:00.000Z'), competitorIds: new Set(['p9']) }
    );

    expect(entry?.overtakenBy).toEqual([]);
  });

  it('reports no overtakers when the app is not ranked on both days', () => {
    const entry = analyzeOne([observe(1, null), observe(2, 6)]);

    expect(entry.overtakenBy).toEqual([]);
  });
});

function rankingsObservation(dayNumber: number, results: Result[]): Observation {
  return rankings.buildObservation({
    store: 'app-store',
    market: MARKET,
    keyword: 'workout tracker',
    results,
    ownIds: OWN_IDS,
    depth: 20,
    runId: 'run',
    collectedAt: day(dayNumber),
  });
}

describe('analyzeRankings series separation', () => {
  it('keeps one series per keyword, store and storefront', () => {
    const series = rankings.analyzeRankings([
      observe(1, 3),
      observe(1, 5, { keyword: 'calorie counter' }),
      observe(1, 7, { store: 'google-play' }),
    ]);

    expect(series).toHaveLength(3);
    expect(new Set(series.map((entry) => entry.key)).size).toBe(3);
  });
});

describe('positionWeight', () => {
  it('is one for the first place and falls with every step down', () => {
    expect(rankings.positionWeight(1)).toBe(1);

    const ranks = [1, 2, 3, 4, 6, 11, 21, 51];
    const weights = ranks.map((rank) => rankings.positionWeight(rank));

    for (let index = 1; index < weights.length; index += 1) {
      expect(weights[index]).toBeLessThan(weights[index - 1] ?? Infinity);
    }
  });

  it('never increases as the rank gets worse', () => {
    for (let rank = 1; rank < 60; rank += 1) {
      expect(rankings.positionWeight(rank + 1)).toBeLessThanOrEqual(rankings.positionWeight(rank));
    }
  });

  it('gives nothing for a missing rank or one beyond fifty', () => {
    expect(rankings.positionWeight(null)).toBe(0);
    expect(rankings.positionWeight(undefined)).toBe(0);
    expect(rankings.positionWeight(51)).toBe(0);
  });
});

describe('summarizeRankings', () => {
  it('counts tracked, measured, ranked and not-in-depth series per store', () => {
    const series = rankings.analyzeRankings([
      observe(1, 1, { keyword: 'workout tracker' }),
      observe(1, null, { keyword: 'gym log' }),
      observe(1, 'failed', { keyword: 'fitness app' }),
      observe(1, 'unlisted', { keyword: 'strength log' }),
      observe(1, 2, { store: 'google-play', keyword: 'workout tracker' }),
    ]);
    const summary = rankings.summarizeRankings(series);

    expect(summary['app-store']).toMatchObject({
      tracked: 4,
      measured: 2,
      ranked: 1,
      notInDepth: 1,
      failedLast: 1,
      notListed: 1,
      top3: 1,
      top10: 1,
      top20: 1,
      top50: 0,
    });
    expect(summary['google-play']).toMatchObject({ tracked: 1, measured: 1, ranked: 1 });
  });

  it('computes the visibility index from position weights of the measured series', () => {
    const summary = rankings.summarizeRankings(
      rankings.analyzeRankings([
        observe(1, 1, { keyword: 'workout tracker' }),
        observe(1, null, { keyword: 'gym log' }),
      ])
    );

    expect(summary['app-store']?.visibilityIndex).toBe(50);
  });

  it('weights each series by its popularity', () => {
    const summary = rankings.summarizeRankings(
      rankings.analyzeRankings([
        observe(1, 2, { keyword: 'alpha' }),
        observe(1, null, { keyword: 'beta' }),
      ]),
      { popularityOf: (entry) => (entry.keyword === 'alpha' ? 30 : 10) }
    );

    expect(summary['app-store']?.visibilityIndex).toBe(52.5);
  });

  it('reports no visibility index when nothing was measured', () => {
    const summary = rankings.summarizeRankings(
      rankings.analyzeRankings([observe(1, 'failed', { store: 'google-play' })])
    );

    expect(summary['google-play']).toMatchObject({
      tracked: 1,
      measured: 0,
      failedLast: 1,
      visibilityIndex: null,
    });
  });

  it('keeps the stores apart', () => {
    const summary = rankings.summarizeRankings(
      rankings.analyzeRankings([
        observe(1, 1, { store: 'app-store' }),
        observe(1, 2, { store: 'google-play' }),
      ])
    );

    expect(summary['app-store']?.visibilityIndex).toBe(100);
    expect(summary['google-play']?.visibilityIndex).toBe(70);
  });
});

describe('seriesKey and observationKey', () => {
  const base = {
    store: 'app-store',
    country: 'us',
    language: 'en',
    keyword: 'Workout Tracker',
  };

  it('treats spelling and spacing variants of one keyword as the same series', () => {
    expect(rankings.seriesKey(base)).toBe(
      rankings.seriesKey({ ...base, keyword: '  workout   tracker ' })
    );
  });

  it('keeps the series apart by store, country, language and keyword', () => {
    const keys = [
      rankings.seriesKey(base),
      rankings.seriesKey({ ...base, store: 'google-play' }),
      rankings.seriesKey({ ...base, country: 'gb' }),
      rankings.seriesKey({ ...base, language: 'es' }),
      rankings.seriesKey({ ...base, keyword: 'gym log' }),
    ];

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('makes an observation key from its series and collection time', () => {
    const observation = observe(4, 3);

    expect(rankings.observationKey(observation)).toBe(
      `${rankings.seriesKey(observation)}|${day(4)}`
    );
    expect(rankings.observationKey(observe(5, 3))).not.toBe(rankings.observationKey(observation));
  });
});
