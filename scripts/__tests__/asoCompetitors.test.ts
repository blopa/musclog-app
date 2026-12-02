const competitors = require('../aso/competitors') as {
  TEXT_FIELDS: string[];
  buildCompetitorSnapshot: (
    app: Record<string, unknown>,
    options: { previous?: Snapshot | null; collectedAt: string; country: string }
  ) => Snapshot;
  diffCompetitor: (before: Reconstructed | null, after: Reconstructed) => Change[];
  hash: (text: string | null | undefined) => string | null;
  latestChanges: (
    recordsByKey: Record<string, Snapshot[]>,
    options?: { sinceIso?: string | null }
  ) => { key: string; from: string; to: string; changes: Change[] }[];
  matchCompetitor: (definition: Definition, candidate: Candidate) => 'verified' | 'probable' | null;
  pickCompetitor: (
    definition: Definition,
    results: Candidate[]
  ) => { candidate: Candidate; level: string } | null;
  reconstruct: (records: Snapshot[]) => Reconstructed | null;
};

type Definition = { name: string; developer?: string };
type Candidate = { title: string; developer?: string; ratingCount?: number; id?: string };
type Change = Record<string, unknown> & { field: string };
type Snapshot = {
  store: string;
  appId: string;
  collectedAt: string;
  version: string;
  rating: number | null;
  ratingCount: number | null;
  hashes: Record<string, string | null>;
  text: Record<string, string | null>;
  languages: string[];
  screenshots: string[];
  installs: number | null;
  price: number;
  priceLabel: string;
  category: string;
  developer: string;
};
type Reconstructed = Snapshot;

const app = (overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> => ({
  store: 'app-store',
  appId: '1458862350',
  title: 'Hevy',
  subtitle: 'Workout tracker',
  description: 'Log every set. Track progress.',
  releaseNotes: 'Bug fixes.',
  developer: 'Hevy',
  version: '3.1.0',
  updatedAt: '2026-11-01',
  price: 0,
  priceLabel: 'Free',
  category: 'Health & Fitness',
  rating: 4.6,
  ratingCount: 1200,
  languages: ['en', 'de'],
  screenshots: ['a.png', 'b.png'],
  ...overrides,
});

const snap = (
  overrides: Partial<Record<string, unknown>>,
  collectedAt: string,
  previous: Snapshot | null = null
): Snapshot =>
  competitors.buildCompetitorSnapshot(app(overrides), {
    previous,
    collectedAt,
    country: 'us',
  });

describe('matchCompetitor', () => {
  const definition: Definition = { name: 'Hevy', developer: 'Hevy' };

  it('verifies a result whose title and developer both match the definition', () => {
    expect(
      competitors.matchCompetitor(definition, {
        title: 'Hevy: Workout Tracker',
        developer: 'Hevy Inc',
      })
    ).toBe('verified');
  });

  it('keeps a same-name result with another developer at probable, not verified', () => {
    expect(
      competitors.matchCompetitor(definition, {
        title: 'Hevy Gym Clone',
        developer: 'Someone Else',
      })
    ).toBe('probable');
  });

  it('rejects a title that only contains the name as part of another word', () => {
    expect(
      competitors.matchCompetitor(definition, { title: 'Hevyx Tracker', developer: 'Hevy' })
    ).toBeNull();
  });

  it('rejects a result whose title lacks the definition name', () => {
    expect(
      competitors.matchCompetitor(definition, { title: 'Strong', developer: 'Hevy' })
    ).toBeNull();
  });
});

describe('pickCompetitor', () => {
  const definition: Definition = { name: 'Hevy', developer: 'Hevy' };

  it('prefers the verified match with the most ratings over a probable one with more', () => {
    const picked = competitors.pickCompetitor(definition, [
      { title: 'Hevy Clone', developer: 'Other', ratingCount: 900000 },
      { title: 'Hevy Side Product', developer: 'Hevy', ratingCount: 10 },
      { title: 'Hevy', developer: 'Hevy Inc', ratingCount: 500 },
    ]);

    expect(picked?.candidate.ratingCount).toBe(500);
    expect(picked?.level).toBe('verified');
  });

  it('falls back to the first probable match when nothing is verified', () => {
    const picked = competitors.pickCompetitor(definition, [
      { title: 'Unrelated', developer: 'Hevy' },
      { title: 'Hevy Clone', developer: 'Other', ratingCount: 3 },
    ]);

    expect(picked?.candidate.title).toBe('Hevy Clone');
    expect(picked?.level).toBe('probable');
  });

  it('returns null when no result matches the definition', () => {
    expect(
      competitors.pickCompetitor(definition, [{ title: 'Strong', developer: 'Strong' }])
    ).toBeNull();
  });

  it('returns null for an empty result list', () => {
    expect(competitors.pickCompetitor(definition, [])).toBeNull();
  });
});

describe('buildCompetitorSnapshot', () => {
  it('stores every long text field on the first snapshot and always the metrics', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');

    expect(Object.keys(first.text).sort()).toEqual([...competitors.TEXT_FIELDS].sort());
    expect(first.text.description).toBe('Log every set. Track progress.');
    expect(first.rating).toBe(4.6);
    expect(first.ratingCount).toBe(1200);
    expect(first.version).toBe('3.1.0');
    expect(first.price).toBe(0);
  });

  it('carries no text when an identical snapshot follows, but still carries the metrics', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap({ rating: 4.4, ratingCount: 1300 }, '2026-11-02T00:00:00Z', first);

    expect(second.text).toEqual({});
    expect(second.rating).toBe(4.4);
    expect(second.ratingCount).toBe(1300);
    expect(second.version).toBe('3.1.0');
  });

  it('stores only the description again when only the description changed', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap(
      { description: 'Log every set. Now with AI coaching.' },
      '2026-11-02T00:00:00Z',
      first
    );

    expect(second.text).toEqual({ description: 'Log every set. Now with AI coaching.' });
  });
});

describe('hash', () => {
  it('gives the same digest for the same text and a different one for different text', () => {
    expect(competitors.hash('Log every set.')).toBe(competitors.hash('Log every set.'));
    expect(competitors.hash('Log every set.')).not.toBe(competitors.hash('Log every rep.'));
  });

  it('returns a 12-character digest and null for a missing value', () => {
    expect(competitors.hash('anything')).toMatch(/^[0-9a-f]{12}$/);
    expect(competitors.hash(null)).toBeNull();
    expect(competitors.hash(undefined)).toBeNull();
  });
});

describe('reconstruct', () => {
  it('rebuilds full text for a record whose text was left out as unchanged', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap({ rating: 4.4 }, '2026-11-02T00:00:00Z', first);
    const third = snap({ rating: 4.3 }, '2026-11-03T00:00:00Z', second);
    const full = competitors.reconstruct([first, second, third]);

    expect(full?.text.description).toBe('Log every set. Track progress.');
    expect(full?.text.title).toBe('Hevy');
    expect(full?.rating).toBe(4.3);
  });

  it('takes each text field from the newest record that carried it', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap({ description: 'New wording.' }, '2026-11-02T00:00:00Z', first);
    const third = snap(
      { description: 'New wording.', rating: 4.1 },
      '2026-11-03T00:00:00Z',
      second
    );
    const full = competitors.reconstruct([first, second, third]);

    expect(full?.text.description).toBe('New wording.');
  });

  it('returns null for no records', () => {
    expect(competitors.reconstruct([])).toBeNull();
  });
});

describe('diffCompetitor', () => {
  it('reports the version change, the rating and rating-count deltas and the changed description', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap(
      {
        version: '3.2.0',
        rating: 4.2,
        ratingCount: 1500,
        description: 'Log every set. Track progress. Share.',
      },
      '2026-11-02T00:00:00Z',
      first
    );
    const changes = competitors.diffCompetitor(
      competitors.reconstruct([first]),
      competitors.reconstruct([first, second])
    );
    const byField = Object.fromEntries(changes.map((change) => [change.field, change]));

    expect(byField.version).toEqual({ field: 'version', before: '3.1.0', after: '3.2.0' });
    expect(byField.rating).toEqual({ field: 'rating', before: 4.6, after: 4.2 });
    expect(byField.ratingCount).toEqual({ field: 'ratingCount', before: 1200, after: 1500 });
    expect(byField.description).toMatchObject({ field: 'description' });
  });

  it('ignores a rating move smaller than 0.05', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap({ rating: 4.62 }, '2026-11-02T00:00:00Z', first);
    const changes = competitors.diffCompetitor(
      competitors.reconstruct([first]),
      competitors.reconstruct([first, second])
    );

    expect(changes.find((change) => change.field === 'rating')).toBeUndefined();
  });

  it('returns no changes when there is no earlier state', () => {
    expect(
      competitors.diffCompetitor(
        null,
        competitors.reconstruct([snap({}, '2026-11-01T00:00:00Z')]) as Reconstructed
      )
    ).toEqual([]);
  });
});

describe('latestChanges', () => {
  it('lists the changes between the two latest snapshots of each app', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const second = snap({ version: '3.2.0' }, '2026-11-02T00:00:00Z', first);
    const result = competitors.latestChanges({ hevy: [first, second] });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      key: 'hevy',
      from: '2026-11-01T00:00:00Z',
      to: '2026-11-02T00:00:00Z',
    });
    expect(result[0].changes.map((change) => change.field)).toEqual(['version']);
  });

  it('omits an app with fewer than two snapshots and an app with no change', () => {
    const first = snap({}, '2026-11-01T00:00:00Z');
    const same = snap({}, '2026-11-02T00:00:00Z', first);

    expect(competitors.latestChanges({ solo: [first], steady: [first, same] })).toEqual([]);
  });
});
