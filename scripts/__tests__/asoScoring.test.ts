type Components = Record<string, number | null | undefined>;

type Mix = { value: number | null; coverage: number; missing: string[] };

type Popularity = {
  value: number;
  kind: string;
  confidence: string;
  missing?: string[];
} | null;

type Difficulty = {
  value: number;
  confidence: string;
  missing: string[];
  signals: Record<string, number | null>;
} | null;

type Opportunity = {
  value: number | null;
  confidence: string | null;
  reason: string | null;
  missing: string[];
};

const scoring = require('../aso/scoring') as {
  clamp: (value: number, low?: number, high?: number) => number;
  confidenceLabel: (value: number) => 'high' | 'medium' | 'low';
  estimateDifficulty: (input: {
    keyword: string;
    store: 'app-store' | 'google-play';
    topResults: {
      appId: string;
      title: string;
      ratingCount?: number;
      installsMin?: number;
    }[];
    previousTop?: { appId: string }[] | null;
    competitorIds?: Set<string>;
  }) => Difficulty;
  estimatePopularity: (input?: {
    entry?: unknown;
    official?: { value: number; source?: string } | null;
    runsObserved?: number;
  }) => Popularity;
  headroomFor: (ranking: { status: string; rank?: number } | null) => number | null;
  median: (values: number[]) => number | null;
  scoreOpportunity: (input: {
    classification: { relevance: number; intent: string };
    popularity?: Popularity;
    difficulty?: Difficulty;
    ranking?: { status: string; rank?: number } | null;
    config?: unknown;
  }) => Opportunity;
  weighted: (components: Components, weights: Record<string, number>) => Mix;
};

const keywordEntry = (overrides: {
  autocomplete?: { at: string; position: number; prefixLen: number | null; query: string | null }[];
  probe?: { minPrefixLen: number | null; at: string } | null;
}) => ({
  keyword: 'workout tracker',
  sources: ['autocomplete'],
  firstSeenAt: '2026-01-01T00:00:00Z',
  lastSeenAt: '2026-01-01T00:00:00Z',
  autocomplete: overrides.autocomplete ?? [],
  probe: overrides.probe ?? null,
});

describe('clamp', () => {
  it('limits values to the default 0 to 1 range and to custom bounds', () => {
    expect(scoring.clamp(2)).toBe(1);
    expect(scoring.clamp(-1)).toBe(0);
    expect(scoring.clamp(15, 0, 10)).toBe(10);
  });
});

describe('median', () => {
  it('returns null for no values and the middle value or mean of the middle two', () => {
    expect(scoring.median([])).toBeNull();
    expect(scoring.median([3, 1, 2])).toBe(2);
    expect(scoring.median([3, 1, 2, 4])).toBe(2.5);
  });
});

describe('weighted', () => {
  it('renormalises over the components that are present and lists the missing ones', () => {
    expect(scoring.weighted({ a: 1, b: null }, { a: 1, b: 1 })).toEqual({
      value: 1,
      coverage: 0.5,
      missing: ['b'],
    });
  });

  it('gives no value and zero coverage when every component is missing', () => {
    expect(scoring.weighted({ a: null, b: undefined }, { a: 1, b: 1 })).toEqual({
      value: null,
      coverage: 0,
      missing: ['a', 'b'],
    });
  });

  it('treats a present zero as a value, not as missing', () => {
    expect(scoring.weighted({ a: 0, b: 1 }, { a: 1, b: 1 })).toEqual({
      value: 0.5,
      coverage: 1,
      missing: [],
    });
  });
});

describe('confidenceLabel', () => {
  it('uses the 0.8 and 0.55 thresholds with their edges included', () => {
    expect(scoring.confidenceLabel(0.8)).toBe('high');
    expect(scoring.confidenceLabel(0.55)).toBe('medium');
    expect(scoring.confidenceLabel(0.54)).toBe('low');
  });
});

describe('estimatePopularity', () => {
  it('returns null when nothing is known about the term', () => {
    expect(scoring.estimatePopularity({})).toBeNull();
  });

  it('marks a probed term with no autocomplete hit as zero with a low confidence', () => {
    const result = scoring.estimatePopularity({
      entry: keywordEntry({ probe: { minPrefixLen: null, at: '2026-01-01T00:00:00Z' } }),
    });

    expect(result).toMatchObject({ value: 0, kind: 'heuristic-autocomplete', confidence: 'low' });
  });

  it('lists a missing persistence signal instead of counting it as zero', () => {
    const result = scoring.estimatePopularity({
      entry: keywordEntry({
        autocomplete: [{ at: '2026-01-01T00:00:00Z', position: 2, prefixLen: 4, query: 'work' }],
      }),
    });

    expect(result?.value).toBe(80);
    expect(result?.missing).toEqual(['persistence']);
  });

  it('prefers an official relative score when one is connected', () => {
    expect(scoring.estimatePopularity({ official: { value: 42 } })).toMatchObject({
      value: 42,
      kind: 'official-relative',
      confidence: 'high',
    });
  });
});

describe('estimateDifficulty', () => {
  it('returns null when there are no top results', () => {
    expect(
      scoring.estimateDifficulty({ keyword: 'workout tracker', store: 'app-store', topResults: [] })
    ).toBeNull();
  });

  it('renormalises over available components and names the missing ones', () => {
    const result = scoring.estimateDifficulty({
      keyword: 'workout tracker',
      store: 'app-store',
      topResults: [
        { appId: '1', title: 'Workout Tracker', ratingCount: 100000 },
        { appId: '2', title: 'Gym Log', ratingCount: 10 },
      ],
    });

    expect(result).toMatchObject({ value: 50, confidence: 'low' });
    expect(result?.missing).toEqual(['installTier', 'competitors', 'stability']);
    expect(result?.signals.installTier).toBeNull();
    expect(result?.signals.competitors).toBeNull();
    expect(result?.signals.stability).toBeNull();
  });
});

describe('headroomFor', () => {
  it('is null when the rank is unknown, failed or not listed', () => {
    expect(scoring.headroomFor(null)).toBeNull();
    expect(scoring.headroomFor({ status: 'failed' })).toBeNull();
    expect(scoring.headroomFor({ status: 'not_listed' })).toBeNull();
  });

  it('is zero at the top rank and the full 1 for a listed app that is not ranked', () => {
    expect(scoring.headroomFor({ status: 'ranked', rank: 1 })).toBe(0);
    expect(scoring.headroomFor({ status: 'unlisted-yet' })).toBe(1);
  });
});

describe('scoreOpportunity', () => {
  it('gates an off-topic keyword with no value and the off-topic reason', () => {
    expect(
      scoring.scoreOpportunity({
        classification: { relevance: 0.1, intent: 'feature' },
        popularity: { value: 90, kind: 'heuristic-autocomplete', confidence: 'high' },
      })
    ).toEqual({ value: null, confidence: null, reason: 'off-topic', missing: [], components: {} });
  });

  it('gives no opportunity to an on-topic keyword with no market signal', () => {
    const result = scoring.scoreOpportunity({
      classification: { relevance: 1, intent: 'app-seeking' },
    });

    expect(result.value).toBeNull();
    expect(result.confidence).toBeNull();
    expect(result.reason).toBe('no-market-signal');
    expect(result.missing).toEqual(['popularity', 'ease', 'headroom']);
  });

  it('scores a keyword once any one market signal is known', () => {
    const result = scoring.scoreOpportunity({
      classification: { relevance: 1, intent: 'app-seeking' },
      popularity: { value: 60, kind: 'heuristic-autocomplete', confidence: 'low' },
    });

    expect(result.reason).toBeNull();
    expect(result.value).not.toBeNull();
    expect(result.missing).toEqual(['ease', 'headroom']);
  });

  it('combines the known components, using headroom from the ranking', () => {
    const result = scoring.scoreOpportunity({
      classification: { relevance: 1, intent: 'app-seeking' },
      popularity: { value: 80, kind: 'heuristic-autocomplete', confidence: 'low' },
      difficulty: { value: 50, confidence: 'low', missing: [], signals: {} },
      ranking: { status: 'ranked', rank: 1 },
    });

    expect(result.value).toBe(70);
    expect(result.reason).toBeNull();
    expect(result.missing).toEqual([]);
  });
});
