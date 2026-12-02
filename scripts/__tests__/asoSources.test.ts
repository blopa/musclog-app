type RunOptions = { cacheKey: string; ttlMs: number; label: string };

type AppleRecord = {
  appId: string;
  bundleId: string | null;
  title: string;
  subtitle: string | null;
  developer: string | null;
  price: number | null;
  priceLabel: string | null;
  category: string | null;
  genres: string[];
  rating: number | null;
  ratingCount: number | null;
  languages: string[];
  screenshots: string[];
  installs: string | null;
  store: string;
  observedAt: string | null;
  rank?: number;
};

type AppleReview = {
  id: string;
  store: string;
  appId: string;
  country: string;
  rating: number;
  title: string;
  text: string;
  version: string | null;
  date: string | null;
  language: string | null;
};

type PlayRecord = {
  store: string;
  appId: string;
  title: string;
  subtitle: string | null;
  updatedAt: string | null;
  priceLabel: string | null;
  price: number | null;
  offersIap?: boolean | null;
  iapRange?: string | null;
  rating: number | null;
  ratingCount: number | null;
  installs: string | null;
  installsMin: number | null;
  genres: string[];
  screenshots: string[];
  detailed: boolean;
  observedAt?: string | null;
  rank?: number;
};

type PlayReview = {
  id: string;
  store: string;
  appId: string;
  country: string;
  rating: number;
  title: string;
  text: string;
  version: string | null;
  date: string | null;
  language: string;
};

type Scheduler = {
  run: (host: string, task: unknown, options: RunOptions) => Promise<unknown>;
};

type ItunesModule = {
  createItunesSource: (options: {
    scheduler: Scheduler;
    config: { collection: { cacheTtlHours: Record<string, number> } };
    now?: () => Date;
  }) => {
    hints: (input: { term: string; country: string }) => Promise<string[]>;
    lookup: (input: { id?: number; bundleId?: string; country: string }) => Promise<AppleRecord[]>;
    reviews: (input: { appId: number; country: string; pages?: number }) => Promise<AppleReview[]>;
    search: (input: {
      term: string;
      country: string;
      lang?: string;
      limit?: number;
    }) => Promise<Array<AppleRecord & { rank: number }>>;
    subtitle: (input: { appId: number; country: string; slug?: string }) => Promise<string | null>;
  };
  normalizeAppleReviews: (
    feed: unknown,
    options: { appId: number | string; country: string }
  ) => AppleReview[];
  normalizeItunesApp: (
    raw: Record<string, unknown>,
    options?: { observedAt?: string | null }
  ) => AppleRecord;
  parseHints: (xml: string) => string[];
  parseSubtitle: (html: string, appId: number | string) => string | null;
};

type GooglePlayLibrary = {
  search: (input: unknown) => Promise<unknown[]>;
  suggest: (input: unknown) => Promise<string[]>;
  app: (input: unknown) => Promise<Record<string, unknown>>;
  reviews: (input: unknown) => Promise<{ data: Array<Record<string, unknown>> }>;
  sort: { NEWEST: number };
};

type PlayModule = {
  createGooglePlaySource: (options: {
    scheduler: {
      run: (host: string, task: () => Promise<unknown>, options: RunOptions) => Promise<unknown>;
    };
    config: { collection: { cacheTtlHours: Record<string, number> } };
    library: GooglePlayLibrary;
    now?: () => Date;
  }) => {
    app: (input: { appId: string; country: string; language: string }) => Promise<PlayRecord>;
    reviews: (input: {
      appId: string;
      country: string;
      language: string;
      num?: number;
    }) => Promise<PlayReview[]>;
    search: (input: {
      term: string;
      country: string;
      language: string;
      num?: number;
    }) => Promise<Array<PlayRecord & { rank: number }>>;
    suggest: (input: { term: string; country: string; language: string }) => Promise<string[]>;
  };
  normalizePlayApp: (
    raw: Record<string, unknown>,
    options?: { observedAt?: string | null; detailed?: boolean }
  ) => PlayRecord;
  normalizePlayReview: (
    raw: Record<string, unknown>,
    options: { appId: string; country: string; language: string }
  ) => PlayReview;
  playLanguage: (input: { language: string; country: string }) => string;
  withStatus: (error: Error & { status?: number }) => Error & { status?: number };
};

const itunes = require('../aso/sources/itunes') as ItunesModule;
const googlePlay = require('../aso/sources/googlePlay') as PlayModule;

const SEARCH_HOST = 'itunes.apple.com';
const HINTS_HOST = 'search.itunes.apple.com';

const invented = {
  trackId: 111222333,
  bundleId: 'app.example.tracker',
  trackName: 'Example Tracker: Logbook',
  sellerName: 'Sample Studio',
  description: 'Log sets offline.',
  version: '2.1.0',
  currentVersionReleaseDate: '2026-10-01T00:00:00Z',
  releaseDate: '2024-01-05T00:00:00Z',
  price: 0,
  formattedPrice: 'Free',
  currency: 'USD',
  primaryGenreName: 'Health & Fitness',
  genres: ['Health & Fitness', 'Sports'],
  averageUserRating: 4.6,
  userRatingCount: 1234,
  languageCodesISO2A: ['EN', 'ES'],
  screenshotUrls: ['https://example.test/phone-1.png'],
  ipadScreenshotUrls: ['https://example.test/tablet-1.png'],
  contentAdvisoryRating: '12+',
  trackViewUrl: 'https://apps.example.test/logbook',
};

function itunesConfig() {
  return {
    collection: { cacheTtlHours: { search: 2, lookup: 24, hints: 48, page: 24, reviews: 12 } },
  };
}

function fakeItunesScheduler(respond: (host: string) => unknown) {
  const calls: Array<{ host: string; options: RunOptions }> = [];
  const scheduler: Scheduler = {
    run: (host, task, options) => {
      calls.push({ host, options: options as RunOptions });

      return Promise.resolve(respond(host));
    },
  };

  return { calls, scheduler };
}

describe('iTunes normalizeItunesApp', () => {
  it('maps a full invented search result to the common app record', () => {
    const app = itunes.normalizeItunesApp(invented, { observedAt: '2026-12-01T00:00:00.000Z' });

    expect(app).toEqual({
      store: 'app-store',
      appId: '111222333',
      bundleId: 'app.example.tracker',
      title: 'Example Tracker: Logbook',
      subtitle: null,
      developer: 'Sample Studio',
      description: 'Log sets offline.',
      releaseNotes: null,
      version: '2.1.0',
      updatedAt: '2026-10-01T00:00:00Z',
      releasedAt: '2024-01-05T00:00:00Z',
      price: 0,
      priceLabel: 'Free',
      currency: 'USD',
      category: 'Health & Fitness',
      genres: ['Health & Fitness', 'Sports'],
      rating: 4.6,
      ratingCount: 1234,
      languages: ['EN', 'ES'],
      screenshots: ['https://example.test/phone-1.png', 'https://example.test/tablet-1.png'],
      installs: null,
      contentRating: '12+',
      url: 'https://apps.example.test/logbook',
      observedAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('keeps absent fields as null or empty instead of zero', () => {
    const app = itunes.normalizeItunesApp({ trackId: 5, artistName: 'Artist Name' });

    expect(app.appId).toBe('5');
    expect(app.title).toBe('');
    expect(app.developer).toBe('Artist Name');
    expect(app.price).toBeNull();
    expect(app.rating).toBeNull();
    expect(app.ratingCount).toBeNull();
    expect(app.genres).toEqual([]);
    expect(app.screenshots).toEqual([]);
    expect(app.observedAt).toBeNull();
  });

  it('reads a price that is not a number as no price', () => {
    expect(itunes.normalizeItunesApp({ trackId: 6, price: '0.99' }).price).toBeNull();
  });
});

describe('iTunes parseHints', () => {
  it('reads each term in order, unescaping entities and dropping blank terms', () => {
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<plist version="1.0"><dict><key>hints</key><array>',
      '<dict><key>term</key><string>workout log</string></dict>',
      '<dict><key>term</key><string>Tom &amp; Jerry &#38; co</string></dict>',
      '<dict><key>term</key><string>   </string></dict>',
      '<dict><key>term</key><string>gym &lt;tracker&gt; &quot;pro&quot;</string></dict>',
      '</array></dict></plist>',
    ].join('');

    expect(itunes.parseHints(xml)).toEqual([
      'workout log',
      'Tom & Jerry & co',
      'gym <tracker> "pro"',
    ]);
  });

  it('returns no terms for an empty body', () => {
    expect(itunes.parseHints('')).toEqual([]);
  });

  it('returns no terms for a malformed body with an unclosed string', () => {
    expect(itunes.parseHints('<plist><dict><key>term</key><string>unclosed')).toEqual([]);
  });
});

describe('iTunes parseSubtitle', () => {
  const page = (data: unknown) =>
    `<html><head><script type="application/json" id="serialized-server-data">${JSON.stringify(
      data
    )}</script></head><body></body></html>`;

  it('finds the subtitle of the requested app in the embedded page data', () => {
    const html = page({
      data: [
        { adamId: 999, title: 'Other App', subtitle: 'Something else' },
        {
          shelf: {
            items: [
              { adamId: 111222333, title: 'Example Tracker', subtitle: 'Track sets offline' },
            ],
          },
        },
      ],
    });

    expect(itunes.parseSubtitle(html, 111222333)).toBe('Track sets offline');
  });

  it('returns null when the app has no subtitle element', () => {
    const html = page({ data: [{ adamId: 111222333, title: 'Example Tracker' }] });

    expect(itunes.parseSubtitle(html, 111222333)).toBeNull();
  });

  it('returns null when the page has no embedded data script', () => {
    expect(itunes.parseSubtitle('<html><body>No data here</body></html>', 111222333)).toBeNull();
  });

  it('returns null when the embedded data is not valid JSON', () => {
    const html = '<script type="application/json" id="serialized-server-data">{not json</script>';

    expect(itunes.parseSubtitle(html, 111222333)).toBeNull();
  });
});

describe('iTunes normalizeAppleReviews', () => {
  const feed = {
    feed: {
      entry: [
        {
          id: { label: '9001' },
          author: { name: { label: 'Invented Reviewer' } },
          'im:rating': { label: '5' },
          'im:version': { label: '2.1.0' },
          title: { label: 'Great' },
          content: { label: 'Works well offline' },
          updated: { label: '2026-11-20T10:00:00-07:00' },
        },
        {
          id: { label: '9002' },
          title: { label: 'No rating field' },
          content: { label: 'Skipped because it has no rating' },
        },
        {
          'im:rating': { label: '2' },
          content: { label: 'Crashes on launch' },
        },
      ],
    },
  };

  it('keeps rated entries as reviews and drops reviewer names', () => {
    const reviews = itunes.normalizeAppleReviews(feed, { appId: 777, country: 'us' });

    expect(reviews).toHaveLength(2);
    expect(reviews[0]).toEqual({
      id: 'app-store:777:9001',
      store: 'app-store',
      appId: '777',
      country: 'us',
      rating: 5,
      title: 'Great',
      text: 'Works well offline',
      version: '2.1.0',
      date: '2026-11-20',
      language: null,
    });
    expect(Object.keys(reviews[0])).not.toContain('author');
  });

  it('fills missing review fields with empty text, null version and null date', () => {
    const reviews = itunes.normalizeAppleReviews(feed, { appId: 777, country: 'us' });

    expect(reviews[1]).toEqual({
      id: 'app-store:777:',
      store: 'app-store',
      appId: '777',
      country: 'us',
      rating: 2,
      title: '',
      text: 'Crashes on launch',
      version: null,
      date: null,
      language: null,
    });
  });

  it('reads a single entry that the feed does not wrap in an array', () => {
    const single = { feed: { entry: { 'im:rating': { label: '4' }, id: { label: '1' } } } };

    expect(itunes.normalizeAppleReviews(single, { appId: 3, country: 'de' })).toHaveLength(1);
  });

  it('returns no reviews for a feed without entries', () => {
    expect(itunes.normalizeAppleReviews({}, { appId: 3, country: 'de' })).toEqual([]);
  });
});

describe('iTunes createItunesSource', () => {
  it('ranks search results in order and caps the limit at the documented maximum', async () => {
    const { calls, scheduler } = fakeItunesScheduler(() => ({
      results: [invented, { ...invented, trackId: 2, trackName: 'Second' }],
    }));
    const source = itunes.createItunesSource({
      scheduler,
      config: itunesConfig(),
      now: () => new Date('2026-12-01T00:00:00.000Z'),
    });

    const results = await source.search({ term: 'tracker', country: 'us', limit: 500 });

    expect(results.map((app) => [app.rank, app.appId])).toEqual([
      [1, '111222333'],
      [2, '2'],
    ]);
    expect(results[0].observedAt).toBe('2026-12-01T00:00:00.000Z');
    expect(calls[0].host).toBe(SEARCH_HOST);
    expect(calls[0].options.cacheKey).toContain('limit=200');
    expect(calls[0].options.ttlMs).toBe(2 * 3_600_000);
  });

  it('refuses hints for a country with no known storefront before any request', async () => {
    const { calls, scheduler } = fakeItunesScheduler(() => '');
    const source = itunes.createItunesSource({ scheduler, config: itunesConfig() });

    await expect(source.hints({ term: 'log', country: 'zz' })).rejects.toThrow(
      'No known App Store storefront id for country "zz".'
    );
    expect(calls).toHaveLength(0);
  });

  it('parses the hints endpoint body through parseHints', async () => {
    const xml = '<plist><dict><key>term</key><string>strength log</string></dict></plist>';
    const { calls, scheduler } = fakeItunesScheduler((host) =>
      host === HINTS_HOST ? xml : undefined
    );
    const source = itunes.createItunesSource({ scheduler, config: itunesConfig() });

    await expect(source.hints({ term: 'strength', country: 'us' })).resolves.toEqual([
      'strength log',
    ]);
    expect(calls[0].host).toBe(HINTS_HOST);
  });

  it('returns the subtitle parsed from the product page', async () => {
    const html = `<script type="application/json" id="serialized-server-data">${JSON.stringify({
      adamId: 111222333,
      title: 'Example Tracker',
      subtitle: 'Track sets offline',
    })}</script>`;
    const { scheduler } = fakeItunesScheduler(() => html);
    const source = itunes.createItunesSource({ scheduler, config: itunesConfig() });

    await expect(source.subtitle({ appId: 111222333, country: 'us' })).resolves.toBe(
      'Track sets offline'
    );
  });

  it('normalizes the first customer-review page and stops when it is short', async () => {
    const feed = {
      feed: {
        entry: [{ id: { label: '1' }, 'im:rating': { label: '3' }, content: { label: 'Okay' } }],
      },
    };
    const { calls, scheduler } = fakeItunesScheduler(() => feed);
    const source = itunes.createItunesSource({ scheduler, config: itunesConfig() });

    const reviews = await source.reviews({ appId: 42, country: 'nl', pages: 3 });

    expect(reviews.map((review) => review.rating)).toEqual([3]);
    expect(calls).toHaveLength(1);
    expect(calls[0].options.cacheKey).toContain('/nl/rss/customerreviews/page=1/id=42/');
  });
});

describe('Google Play playLanguage', () => {
  it('maps Portuguese in Brazil to pt-BR', () => {
    expect(googlePlay.playLanguage({ language: 'pt', country: 'br' })).toBe('pt-BR');
  });

  it('keeps Portuguese outside Brazil as pt', () => {
    expect(googlePlay.playLanguage({ language: 'pt', country: 'pt' })).toBe('pt');
  });

  it.each(['en', 'es', 'nl', 'ru', 'de', 'fr', 'it', 'pl', 'tr'])(
    'passes the app language %s through unchanged',
    (language) => {
      expect(googlePlay.playLanguage({ language, country: 'us' })).toBe(language);
    }
  );
});

describe('Google Play normalizePlayApp', () => {
  const raw = {
    appId: 'com.example.tracker',
    title: 'Example Tracker',
    summary: 'Log sets offline',
    developer: 'Sample Studio',
    description: 'A logbook.',
    recentChanges: 'Fixes',
    version: '3.0.1',
    updated: 1700000000000,
    released: 'Jan 5, 2024',
    free: true,
    price: 0,
    currency: 'USD',
    offersIAP: false,
    IAPRange: null,
    genre: 'Health & Fitness',
    score: 4.5,
    ratings: 900,
    installs: '100,000+',
    minInstalls: 100000,
    screenshots: ['https://example.test/shot.png'],
    contentRating: 'Everyone',
    url: 'https://play.example.test/tracker',
  };

  it('maps a search-style result without rating count and keeps the install range text', () => {
    const app = googlePlay.normalizePlayApp(raw, { observedAt: '2026-12-01T00:00:00.000Z' });

    expect(app).toEqual({
      store: 'google-play',
      appId: 'com.example.tracker',
      bundleId: 'com.example.tracker',
      title: 'Example Tracker',
      subtitle: 'Log sets offline',
      developer: 'Sample Studio',
      description: 'A logbook.',
      releaseNotes: 'Fixes',
      version: '3.0.1',
      updatedAt: new Date(1700000000000).toISOString(),
      releasedAt: 'Jan 5, 2024',
      price: 0,
      priceLabel: 'Free',
      currency: 'USD',
      offersIap: false,
      iapRange: null,
      category: 'Health & Fitness',
      genres: ['Health & Fitness'],
      rating: 4.5,
      ratingCount: null,
      languages: [],
      screenshots: ['https://example.test/shot.png'],
      installs: '100,000+',
      installsMin: 100000,
      contentRating: 'Everyone',
      url: 'https://play.example.test/tracker',
      detailed: false,
      observedAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('reports the rating count only for a detailed app record', () => {
    expect(googlePlay.normalizePlayApp(raw, { detailed: true }).ratingCount).toBe(900);
  });

  it('keeps missing and non-numeric fields as null rather than zero', () => {
    const app = googlePlay.normalizePlayApp({ appId: 'com.example.bare', score: '4.5' });

    expect(app.title).toBe('');
    expect(app.subtitle).toBeNull();
    expect(app.updatedAt).toBeNull();
    expect(app.priceLabel).toBeNull();
    expect(app.price).toBeNull();
    expect(app.rating).toBeNull();
    expect(app.ratingCount).toBeNull();
    expect(app.installs).toBeNull();
    expect(app.installsMin).toBeNull();
    expect(app.genres).toEqual([]);
    expect(app.screenshots).toEqual([]);
  });

  it('uses the store price text for a paid app', () => {
    const app = googlePlay.normalizePlayApp({
      appId: 'x',
      free: false,
      priceText: '$1.99',
      price: 1.99,
    });

    expect(app.priceLabel).toBe('$1.99');
    expect(app.price).toBe(1.99);
  });
});

describe('Google Play normalizePlayReview', () => {
  it('builds a stable review id and a day-only date', () => {
    const review = googlePlay.normalizePlayReview(
      {
        id: 'r1',
        score: 4,
        title: 'Nice',
        text: 'Good app',
        version: '3.0',
        date: '2026-11-02T12:00:00Z',
      },
      { appId: 'com.example.tracker', country: 'us', language: 'en' }
    );

    expect(review).toEqual({
      id: 'google-play:com.example.tracker:r1',
      store: 'google-play',
      appId: 'com.example.tracker',
      country: 'us',
      rating: 4,
      title: 'Nice',
      text: 'Good app',
      version: '3.0',
      date: '2026-11-02',
      language: 'en',
    });
  });

  it('keeps a review with no date or text as null and empty text', () => {
    const review = googlePlay.normalizePlayReview(
      { id: 'r2', score: 1 },
      { appId: 'com.example.tracker', country: 'us', language: 'en' }
    );

    expect(review.date).toBeNull();
    expect(review.title).toBe('');
    expect(review.text).toBe('');
    expect(review.version).toBeNull();
  });
});

describe('Google Play withStatus', () => {
  it('reads an HTTP status out of the message when the library gave none', () => {
    const error = withStatusInput('Request failed with status 429');

    expect(googlePlay.withStatus(error).status).toBe(429);
  });

  it('reads a server error status out of the message', () => {
    expect(googlePlay.withStatus(withStatusInput('upstream HTTP 503')).status).toBe(503);
  });

  it('leaves the status unset when the message names no status code', () => {
    const error = googlePlay.withStatus(withStatusInput('Not found in the store'));

    expect(error.status).toBeUndefined();
    expect(error.message).toBe('Not found in the store');
  });

  it('keeps a status the error already carries', () => {
    const error = withStatusInput('status 404', 500);

    expect(googlePlay.withStatus(error).status).toBe(500);
  });
});

function withStatusInput(message: string, status?: number): Error & { status?: number } {
  const error: Error & { status?: number } = new Error(message);

  if (status !== undefined) {
    error.status = status;
  }

  return error;
}

describe('Google Play createGooglePlaySource', () => {
  const playConfig = {
    collection: { cacheTtlHours: { search: 1, hints: 2, app: 3, reviews: 4 } },
  };

  function inlineScheduler() {
    const calls: Array<{ host: string; options: RunOptions }> = [];

    return {
      calls,
      scheduler: {
        run: async (host: string, task: () => Promise<unknown>, options: RunOptions) => {
          calls.push({ host, options });

          return task();
        },
      },
    };
  }

  it('sends the pt-BR language to the library and ranks search results', async () => {
    const seen: unknown[] = [];
    const library: GooglePlayLibrary = {
      search: async (input) => {
        seen.push(input);

        return [
          { appId: 'a.one', title: 'One', score: 4 },
          { appId: 'a.two', title: 'Two' },
        ];
      },
      suggest: async () => [],
      app: async () => ({}),
      reviews: async () => ({ data: [] }),
      sort: { NEWEST: 2 },
    };
    const { scheduler, calls } = inlineScheduler();
    const source = googlePlay.createGooglePlaySource({
      scheduler,
      config: playConfig,
      library,
      now: () => new Date('2026-12-01T00:00:00.000Z'),
    });

    const results = await source.search({ term: 'treino', country: 'br', language: 'pt', num: 10 });

    expect(seen[0]).toEqual({ term: 'treino', country: 'br', lang: 'pt-BR', num: 10 });
    expect(results.map((app) => [app.rank, app.appId])).toEqual([
      [1, 'a.one'],
      [2, 'a.two'],
    ]);
    expect(calls[0].host).toBe('play.google.com');
    expect(calls[0].options.ttlMs).toBe(3_600_000);
  });

  it('returns a detailed app record for app() and requests newest reviews', async () => {
    const seen: unknown[] = [];
    const library: GooglePlayLibrary = {
      search: async () => [],
      suggest: async () => ['strength log'],
      app: async () => ({ appId: 'a.one', title: 'One', ratings: 77, score: 4.2 }),
      reviews: async (input) => {
        seen.push(input);

        return { data: [{ id: 'r1', score: 5, text: 'Good' }] };
      },
      sort: { NEWEST: 2 },
    };
    const { scheduler } = inlineScheduler();
    const source = googlePlay.createGooglePlaySource({ scheduler, config: playConfig, library });

    const app = await source.app({ appId: 'a.one', country: 'us', language: 'en' });
    const reviews = await source.reviews({ appId: 'a.one', country: 'us', language: 'en' });

    expect(app.ratingCount).toBe(77);
    expect(app.detailed).toBe(true);
    expect(seen[0]).toEqual({ appId: 'a.one', country: 'us', lang: 'en', num: 100, sort: 2 });
    expect(reviews).toEqual([
      {
        id: 'google-play:a.one:r1',
        store: 'google-play',
        appId: 'a.one',
        country: 'us',
        rating: 5,
        title: '',
        text: 'Good',
        version: null,
        date: null,
        language: 'en',
      },
    ]);
  });

  it('turns a library failure into an error carrying the HTTP status', async () => {
    const library: GooglePlayLibrary = {
      search: async () => {
        throw new Error('Request failed with status 503');
      },
      suggest: async () => [],
      app: async () => ({}),
      reviews: async () => ({ data: [] }),
      sort: { NEWEST: 2 },
    };
    const { scheduler } = inlineScheduler();
    const source = googlePlay.createGooglePlaySource({ scheduler, config: playConfig, library });

    await expect(source.search({ term: 'x', country: 'us', language: 'en' })).rejects.toMatchObject(
      {
        status: 503,
      }
    );
  });
});
