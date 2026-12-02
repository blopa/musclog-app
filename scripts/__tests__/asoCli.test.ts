const presence = require('../presence') as {
  parseArgs: (argv: string[]) => { positional: string[]; flags: Record<string, string | true> };
};

const aso = require('../aso') as {
  candidatesFrom: (
    rows: Array<{
      store: string;
      language: string;
      country: string;
      keyword: string;
      relevance: number;
      intent: string;
      opportunity?: { value: number | null } | null;
    }>
  ) => (
    store: string,
    language: string,
    country: string
  ) => Array<{
    keyword: string;
    relevance: number;
    opportunity: number;
    intent: string;
  }>;
  isoDay: (date: Date) => string;
};

describe('presence parseArgs', () => {
  it('splits positional words from flags and reads values, booleans and the string form', () => {
    expect(
      presence.parseArgs([
        'rankings',
        '--store',
        'google-play',
        '--keyword',
        'gym log',
        '--depth',
        '30',
        '--force',
        '--json',
      ])
    ).toEqual({
      positional: ['rankings'],
      flags: { store: 'google-play', keyword: 'gym log', depth: '30', force: true, json: true },
    });
  });

  it('reads --flag=value in one argument', () => {
    expect(presence.parseArgs(['snapshot', '--store=app-store', '--days=28']).flags).toEqual({
      store: 'app-store',
      days: '28',
    });
  });

  it('keeps every positional argument in order', () => {
    expect(
      presence.parseArgs(['inspect', 'https://musclog.app/a', 'https://musclog.app/b']).positional
    ).toEqual(['inspect', 'https://musclog.app/a', 'https://musclog.app/b']);
  });

  it('takes the last value of a repeated flag', () => {
    expect(presence.parseArgs(['report', '--store', 'a', '--store', 'b']).flags).toEqual({
      store: 'b',
    });
  });

  it('returns empty lists for no arguments', () => {
    expect(presence.parseArgs([])).toEqual({ positional: [], flags: {} });
  });
});

describe('aso candidatesFrom', () => {
  const rows = [
    {
      store: 'google-play',
      language: 'en',
      country: 'us',
      keyword: 'gym log',
      relevance: 0.9,
      intent: 'transactional',
      opportunity: { value: 7 },
    },
    {
      store: 'google-play',
      language: 'en',
      country: 'us',
      keyword: 'no score',
      relevance: 0.4,
      intent: 'informational',
      opportunity: { value: null },
    },
    {
      store: 'google-play',
      language: 'en',
      country: 'us',
      keyword: 'no object',
      relevance: 0.4,
      intent: 'informational',
    },
    {
      store: 'google-play',
      language: 'en',
      country: 'us',
      keyword: 'zero score',
      relevance: 0.2,
      intent: 'navigational',
      opportunity: { value: 0 },
    },
    {
      store: 'app-store',
      language: 'en',
      country: 'us',
      keyword: 'other store',
      relevance: 0.8,
      intent: 'transactional',
      opportunity: { value: 3 },
    },
    {
      store: 'google-play',
      language: 'de',
      country: 'de',
      keyword: 'other market',
      relevance: 0.8,
      intent: 'transactional',
      opportunity: { value: 3 },
    },
  ];

  it('keeps only rows of the store, language and country with a scored opportunity', () => {
    expect(aso.candidatesFrom(rows)('google-play', 'en', 'us')).toEqual([
      { keyword: 'gym log', relevance: 0.9, opportunity: 7, intent: 'transactional' },
      { keyword: 'zero score', relevance: 0.2, opportunity: 0, intent: 'navigational' },
    ]);
  });

  it('returns no candidates for a market with no rows', () => {
    expect(aso.candidatesFrom(rows)('app-store', 'fr', 'fr')).toEqual([]);
  });
});

describe('aso isoDay', () => {
  it('returns the UTC calendar day of a date', () => {
    expect(aso.isoDay(new Date('2026-03-04T23:59:59.000Z'))).toBe('2026-03-04');
  });

  it('uses UTC rather than local time near midnight', () => {
    expect(aso.isoDay(new Date('2026-03-05T00:00:00.000Z'))).toBe('2026-03-05');
  });
});
