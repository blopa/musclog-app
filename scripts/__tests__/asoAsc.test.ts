jest.mock('node:child_process', () => ({ execFile: jest.fn() }));

type ExecCall = {
  file: string;
  args: string[];
  options: { timeout: number; env: Record<string, string | undefined> };
};
type ExecFn = (
  file: string,
  args: string[],
  options: ExecCall['options']
) => Promise<{ stdout: string }>;

type AscModule = {
  ASC_ALLOWED_COMMANDS: string[][];
  assertReadOnlyAsc: (args: string[]) => boolean;
  commandPath: (args: string[]) => string[];
  createAscSource: (options: {
    config: {
      ascProfile: string;
      asc: { adsProfile: string | null; adAccount: string | null };
    };
    exec?: ExecFn;
  }) => AscSource;
  extractKeywordRows: (payload: unknown) => unknown[];
  normalizeAscReviews: (
    payload: unknown,
    appId: string | number
  ) => Array<{
    id: string;
    store: string;
    appId: string;
    country: string | null;
    rating: number | null;
    title: string;
    text: string;
    version: string | null;
    date: string | null;
    language: null;
    replied: boolean;
  }>;
  reasonOf: (error: unknown) => string;
  runAsc: (args: string[], options?: { exec?: ExecFn; profile?: string }) => Promise<unknown>;
};

type AscResult = { status: 'ok'; data: unknown } | { status: 'unavailable'; reason: string };

type AscSource = {
  authStatus: () => Promise<AscResult>;
  reviews: (appId: string) => Promise<AscResult>;
  ratings: (appId: string, country?: string) => Promise<AscResult>;
  keywordAudit: (appId: string, version: string) => Promise<AscResult>;
  searchKeywords: (appId: string) => Promise<AscResult>;
  popularity: (input: {
    keywords: string[];
    country: string;
    genre?: string;
    appId: string;
  }) => Promise<AscResult>;
  discover: (input: { appId: string; country: string; limit?: number }) => Promise<AscResult>;
  customProductPages: (appId: string) => Promise<AscResult>;
  experiments: (appId: string) => Promise<AscResult>;
  analyticsRequests: (appId: string) => Promise<AscResult>;
  weeklyInsights: (appId: string, week: string) => Promise<AscResult>;
};

const asc = require('../aso/sources/asc') as AscModule;

function recordingExec(stdout: string | ((args: string[]) => string)) {
  const calls: ExecCall[] = [];
  const exec: ExecFn = async (file, args, options) => {
    calls.push({ file, args, options });

    return { stdout: typeof stdout === 'function' ? stdout(args) : stdout };
  };

  return { calls, exec };
}

function failingExec(error: unknown) {
  const calls: ExecCall[] = [];
  const exec: ExecFn = async (file, args, options) => {
    calls.push({ file, args, options });

    throw error;
  };

  return { calls, exec };
}

function sourceConfig(overrides: { adAccount?: string | null; adsProfile?: string | null } = {}) {
  return {
    ascProfile: 'musclog',
    asc: {
      adsProfile: overrides.adsProfile === undefined ? 'ads-profile' : overrides.adsProfile,
      adAccount: overrides.adAccount === undefined ? 'ad-account-1' : overrides.adAccount,
    },
  };
}

function isAllowed(args: string[]): boolean {
  const path = asc.commandPath(args);

  return asc.ASC_ALLOWED_COMMANDS.some(
    (entry) => entry.length === path.length && entry.every((word, index) => word === path[index])
  );
}

describe('asc assertReadOnlyAsc', () => {
  it.each([
    [['reviews', 'respond', '--id', 'r1', '--body', 'thanks']],
    [['apps', 'create', '--name', 'New']],
    [['apps', 'update', '--app', '1']],
    [['metadata', 'keywords', 'submit', '--app', '1']],
    [['reviews', 'delete', '--id', 'r1']],
    [['submit']],
    [['builds', 'upload', '--file', 'x.ipa']],
    [['analytics', 'requests', 'create', '--app', '1']],
  ])('refuses the command path of %j', (args) => {
    expect(() => asc.assertReadOnlyAsc(args)).toThrow('Refusing to run');
  });

  it.each([
    [['reviews', '--app', '1', '--confirm']],
    [['analytics', 'requests', '--app', '1', '--yes']],
    [['optimize', 'keywords', 'score', '--force']],
    [['reviews', '--app', '1', '--submit']],
    [['reviews', '--app', '1', '--confirm=true']],
    [['analytics', 'requests', '--yes=1']],
  ])('refuses a confirmation flag in %j', (args) => {
    expect(() => asc.assertReadOnlyAsc(args)).toThrow('the ASO tooling is read-only');
  });

  it('accepts an allowed command with its read flags', () => {
    expect(asc.assertReadOnlyAsc(['reviews', '--app', '1', '--paginate'])).toBe(true);
  });

  it('refuses a path longer than any allowed entry even when it starts like one', () => {
    expect(() => asc.assertReadOnlyAsc(['reviews', 'list', 'respond'])).toThrow('Refusing');
  });

  it.each(asc.ASC_ALLOWED_COMMANDS.map((entry) => [entry.join(' '), entry]))(
    'allows the listed command "%s"',
    (_label, entry) => {
      expect(asc.assertReadOnlyAsc(entry)).toBe(true);
    }
  );

  it('lists no allowed command that writes, replies, uploads or submits', () => {
    const writing = ['create', 'update', 'delete', 'submit', 'respond', 'upload'];

    for (const entry of asc.ASC_ALLOWED_COMMANDS) {
      for (const word of writing) {
        expect(entry).not.toContain(word);
      }
    }
  });
});

describe('asc commandPath', () => {
  it('reads the words before the first flag', () => {
    expect(asc.commandPath(['optimize', 'keywords', 'score', '--keywords', 'a,b'])).toEqual([
      'optimize',
      'keywords',
      'score',
    ]);
  });

  it('returns an empty path when the first argument is a flag', () => {
    expect(asc.commandPath(['--output', 'json'])).toEqual([]);
  });
});

describe('asc runAsc', () => {
  it('runs the allowed command through the injected executable with strict auth and JSON output', async () => {
    const { calls, exec } = recordingExec('{"version":"6.3.0"}');

    await expect(asc.runAsc(['version'], { exec })).resolves.toEqual({ version: '6.3.0' });
    expect(calls).toHaveLength(1);
    expect(calls[0].file).toBe('asc');
    expect(calls[0].args).toEqual(['version', '--output', 'json']);
    expect(calls[0].options.timeout).toBe(120_000);
    expect(calls[0].options.env.ASC_PROFILE).toBe('musclog');
    expect(calls[0].options.env.ASC_STRICT_AUTH).toBe('true');
  });

  it('returns an empty object for empty output', async () => {
    const { exec } = recordingExec('   ');

    await expect(asc.runAsc(['status'], { exec })).resolves.toEqual({});
  });

  it('refuses a writing command before the executable runs', async () => {
    const { calls, exec } = recordingExec('{}');

    await expect(asc.runAsc(['reviews', 'respond'], { exec })).rejects.toThrow('Refusing');
    expect(calls).toHaveLength(0);
  });
});

describe('asc reasonOf', () => {
  it('returns the first non-blank line of stderr', () => {
    expect(asc.reasonOf({ stderr: '\n\n  first real line\nsecond line' })).toBe('first real line');
  });

  it('falls back to the message when stderr is empty', () => {
    expect(asc.reasonOf({ stderr: '', message: 'Line one\nLine two' })).toBe('Line one');
  });

  it('returns the text of a plain string failure', () => {
    expect(asc.reasonOf('plain failure')).toBe('plain failure');
  });

  it('reports an unknown error when stderr holds only whitespace', () => {
    expect(asc.reasonOf({ stderr: '   ' })).toBe('unknown error');
  });
});

describe('asc extractKeywordRows', () => {
  it('collects every keyword or term row at any depth, in document order', () => {
    const payload = {
      groups: [{ name: 'g', items: [{ keyword: 'log', score: 1 }, { term: 'tracker' }] }],
      other: { nested: [{ keyword: 'x' }] },
      count: 5,
    };

    expect(asc.extractKeywordRows(payload)).toEqual([
      { keyword: 'log', score: 1 },
      { term: 'tracker' },
      { keyword: 'x' },
    ]);
  });

  it('returns no rows for a payload without keyword fields', () => {
    expect(asc.extractKeywordRows({ data: [] })).toEqual([]);
  });
});

describe('asc normalizeAscReviews', () => {
  it('maps own reviews to the common record and drops the reviewer nickname', () => {
    const payload = {
      data: [
        {
          id: 'r1',
          attributes: {
            rating: 5,
            title: 'Nice',
            body: 'Works',
            territory: 'USA',
            appVersionString: '2.1.0',
            createdDate: '2026-11-20T10:00:00Z',
            reviewerNickname: 'Invented Nick',
          },
          relationships: { response: { data: null } },
        },
        {
          id: 'r2',
          attributes: { rating: 'x', createdDate: '' },
          relationships: { response: { data: { id: 'resp-1' } } },
        },
      ],
    };

    const reviews = asc.normalizeAscReviews(payload, 123);

    expect(reviews[0]).toEqual({
      id: 'app-store:123:r1',
      store: 'app-store',
      appId: '123',
      country: 'usa',
      rating: 5,
      title: 'Nice',
      text: 'Works',
      version: '2.1.0',
      date: '2026-11-20',
      language: null,
      replied: false,
    });
    expect(Object.keys(reviews[0])).not.toContain('reviewerNickname');
    expect(reviews[1]).toMatchObject({
      rating: null,
      country: null,
      date: null,
      title: '',
      text: '',
      version: null,
      replied: true,
    });
  });

  it('reads a flat row that carries its fields without an attributes object', () => {
    const reviews = asc.normalizeAscReviews({ data: [{ id: 'f1', rating: 3, body: 'Flat' }] }, '9');

    expect(reviews[0]).toMatchObject({ id: 'app-store:9:f1', rating: 3, text: 'Flat' });
  });

  it('returns no reviews when the payload has no data', () => {
    expect(asc.normalizeAscReviews({}, '9')).toEqual([]);
  });
});

describe('asc createAscSource', () => {
  const allCalls = (exec: ReturnType<typeof recordingExec>) => exec.calls.map((call) => call.args);

  it('runs every method through allowed read-only commands only', async () => {
    const recorder = recordingExec((args) => {
      if (args.includes('--paginate') && args[0] === 'reviews') {
        return '{"data":[]}';
      }

      return '{"results":[{"keyword":"log","popularity":40}]}';
    });
    const source = asc.createAscSource({ config: sourceConfig(), exec: recorder.exec });

    await source.authStatus();
    await source.reviews('123');
    await source.ratings('123');
    await source.keywordAudit('123', '2.1.0');
    await source.searchKeywords('123');
    await source.popularity({
      keywords: ['log', 'tracker'],
      country: 'us',
      genre: '6013',
      appId: '123',
    });
    await source.discover({ appId: '123', country: 'us' });
    await source.customProductPages('123');
    await source.experiments('123');
    await source.analyticsRequests('123');
    await source.weeklyInsights('123', '2026-W47');

    expect(recorder.calls).toHaveLength(11);
    for (const args of allCalls(recorder)) {
      expect(asc.assertReadOnlyAsc(args)).toBe(true);
      expect(isAllowed(args)).toBe(true);
    }
  });

  it('passes the ads profile, ad account and uppercased country to the popularity query', async () => {
    const recorder = recordingExec('{"results":[{"keyword":"log","popularity":40}]}');
    const source = asc.createAscSource({ config: sourceConfig(), exec: recorder.exec });

    const result = await source.popularity({
      keywords: ['log', 'tracker'],
      country: 'us',
      genre: '6013',
      appId: '123',
    });

    expect(result).toEqual({
      status: 'ok',
      data: {
        rows: [{ keyword: 'log', popularity: 40 }],
        report: { results: [{ keyword: 'log', popularity: 40 }] },
      },
    });
    expect(recorder.calls[0].args).toEqual([
      'optimize',
      'keywords',
      'score',
      '--keywords',
      'log,tracker',
      '--country',
      'US',
      '--genre',
      '6013',
      '--app',
      '123',
      '--ads-profile',
      'ads-profile',
      '--ad-account',
      'ad-account-1',
      '--output',
      'json',
    ]);
  });

  it('reports popularity as unavailable without a genre and runs nothing', async () => {
    const recorder = recordingExec('{}');
    const source = asc.createAscSource({ config: sourceConfig(), exec: recorder.exec });

    const result = await source.popularity({
      keywords: ['log'],
      country: 'us',
      genre: undefined,
      appId: '1',
    });

    expect(result).toEqual({
      status: 'unavailable',
      reason:
        'Apple Ads is not set up (needs an ads profile, an ad account id and a genre): see docs/APP_STORE.md → ASO.',
    });
    expect(recorder.calls).toHaveLength(0);
  });

  it('reports popularity as unavailable without an ad account', async () => {
    const recorder = recordingExec('{}');
    const source = asc.createAscSource({
      config: sourceConfig({ adAccount: null }),
      exec: recorder.exec,
    });

    const result = await source.discover({ appId: '1', country: 'us' });

    expect(result.status).toBe('ok');

    const gated = await source.popularity({
      keywords: ['log'],
      country: 'us',
      genre: '6013',
      appId: '1',
    });

    expect(gated.status).toBe('unavailable');
    expect(recorder.calls.map((call) => call.args[1])).toEqual(['keywords']);
  });

  it('uses the first line of stderr as the reason when the command fails', async () => {
    const failure = failingExec({
      stderr: 'Error: not logged in\nrun asc auth login',
      message: 'Command failed',
    });
    const source = asc.createAscSource({ config: sourceConfig(), exec: failure.exec });

    await expect(source.authStatus()).resolves.toEqual({
      status: 'unavailable',
      reason: 'Error: not logged in',
    });
  });

  it('uses the error message as the reason when the failure has no stderr', async () => {
    const failure = failingExec(new Error('boom'));
    const source = asc.createAscSource({ config: sourceConfig(), exec: failure.exec });

    await expect(source.analyticsRequests('1')).resolves.toEqual({
      status: 'unavailable',
      reason: 'boom',
    });
  });

  it('builds the review, rating and keyword audit commands with their app arguments', async () => {
    const recorder = recordingExec('{}');
    const source = asc.createAscSource({ config: sourceConfig(), exec: recorder.exec });

    await source.reviews('123');
    await source.ratings('123', 'de');
    await source.keywordAudit('123', '2.1.0');
    await source.weeklyInsights('123', '2026-W47');

    expect(recorder.calls.map((call) => call.args.slice(0, -2))).toEqual([
      ['reviews', '--app', '123', '--paginate', '--sort', '-createdDate'],
      ['reviews', 'ratings', '--app', '123', '--country', 'de'],
      ['metadata', 'keywords', 'audit', '--app', '123', '--version', '2.1.0'],
      ['insights', 'weekly', '--app', '123', '--source', 'analytics', '--week', '2026-W47'],
    ]);
  });
});
