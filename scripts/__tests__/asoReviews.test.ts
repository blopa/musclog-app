const reviews = require('../aso/reviews') as {
  THEMES: Record<string, RegExp>;
  analyzeReviews: (
    reviews: Review[],
    options?: {
      competitorNames?: string[];
      minSupport?: number;
      analysable?: (review: Review) => boolean;
    }
  ) => Analysis;
  excerptsFor: (
    reviews: Review[],
    themes: { id: string; reviewIds: string[] }[]
  ) => Record<string, { store: string; rating: number; date: string; text: string }[]>;
  fromPlayArchive: (
    archive: {
      id: string;
      stars: number;
      text: string;
      appVersion: string;
      date: string;
      language: string;
      replied: boolean;
    }[],
    appId: string
  ) => Review[];
  mergeReviewArchive: (archive: Review[], incoming: Review[]) => Review[];
  redact: (text: string) => string;
  themesOf: (review: Partial<Review>) => string[];
};
const { analyzeReviews, excerptsFor, fromPlayArchive, mergeReviewArchive, redact, themesOf } =
  reviews;

type Review = {
  id: string;
  store: string;
  appId: string;
  rating: number;
  title?: string;
  text: string;
  date: string;
  language?: string;
  author?: string;
};

type Analysis = {
  total: number;
  analysed: number;
  notAnalysed: number;
  averageRating: number | null;
  lowStarShare: number | null;
  themes: {
    id: string;
    count: number;
    share: number;
    averageRating: number | null;
    lowStarCount: number;
    recurring: boolean;
    reviewIds: string[];
  }[];
  isolatedThemes: number;
  switching: { name: string; mentions: number }[];
};

const review = (overrides: Partial<Review>): Review => ({
  id: 'r0',
  store: 'google-play',
  appId: 'com.musclog',
  rating: 3,
  title: '',
  text: '',
  date: '2026-11-01',
  language: 'en',
  ...overrides,
});

describe('themesOf', () => {
  it('tags an English review with every theme its wording matches', () => {
    expect(themesOf(review({ text: 'The paywall is too expensive for what it does.' }))).toEqual(
      expect.arrayContaining(['paywall', 'price'])
    );
  });

  it('tags crash wording as bugs and leaves an unrelated review untagged', () => {
    expect(themesOf(review({ text: 'It crashes every time I open a workout.' }))).toContain('bugs');
    expect(themesOf(review({ text: 'Lovely colours and a calm layout.' }))).toEqual([]);
  });

  it('reads the title as well as the text', () => {
    expect(themesOf(review({ title: 'Offline mode please', text: 'Great app.' }))).toContain(
      'offline'
    );
  });

  it('does not tag another language, because the theme patterns are English only', () => {
    expect(themesOf(review({ text: 'Die Bezahlung ist zu teuer und die App stürzt ab.' }))).toEqual(
      []
    );
  });
});

describe('analyzeReviews', () => {
  const bugs = [
    review({ id: 'b1', rating: 1, text: 'It crashes on start.', appId: 'com.musclog' }),
    review({ id: 'b2', rating: 2, text: 'Constant glitches in the timer.' }),
    review({ id: 'b3', rating: 4, text: 'Freezes sometimes but works fine.' }),
  ];
  const price = review({ id: 'p1', rating: 5, text: 'Price is a bit high.' });

  it('keeps a theme as recurring only with minSupport reviews behind it and counts the rest as isolated', () => {
    const result = analyzeReviews([...bugs, price]);

    expect(result.themes.map((theme) => theme.id)).toEqual(['bugs']);
    expect(result.isolatedThemes).toBe(1);
  });

  it('reports count, share, average rating and low-star count for a recurring theme', () => {
    const bugsTheme = analyzeReviews([...bugs, price]).themes[0];

    expect(bugsTheme).toMatchObject({
      id: 'bugs',
      count: 3,
      share: 0.75,
      averageRating: 2.33,
      lowStarCount: 2,
      recurring: true,
      reviewIds: ['b1', 'b2', 'b3'],
    });
  });

  it('lets minSupport lower the bar so a single review counts as recurring', () => {
    const result = analyzeReviews([price], { minSupport: 1 });

    expect(result.themes.map((theme) => theme.id)).toEqual(['price']);
  });

  it('leaves non-English reviews out of the analysis and counts them as not analysed', () => {
    const result = analyzeReviews([
      ...bugs,
      review({ id: 'd1', language: 'de', text: 'Es stürzt ab.' }),
    ]);

    expect(result.total).toBe(4);
    expect(result.analysed).toBe(3);
    expect(result.notAnalysed).toBe(1);
  });

  it('reports the average rating and the low-star share across analysed reviews', () => {
    const result = analyzeReviews([...bugs, price]);

    expect(result.averageRating).toBe(3);
    expect(result.lowStarShare).toBe(0.5);
  });

  it('counts a switch sentence that names a competitor', () => {
    const result = analyzeReviews(
      [review({ id: 's1', text: 'I switched to Hevy last month. Much better tracking.' })],
      { competitorNames: ['Hevy', 'Strong'] }
    );

    expect(result.switching).toEqual([{ name: 'Hevy', mentions: 1 }]);
  });

  it('counts a switch to a competitor whose name starts with a non-ASCII letter', () => {
    const result = analyzeReviews([review({ id: 's3', text: 'I switched to Éclat last week.' })], {
      competitorNames: ['Éclat'],
    });

    expect(result.switching).toEqual([{ name: 'Éclat', mentions: 1 }]);
  });

  it('ignores a competitor named in a sentence without switching wording', () => {
    const result = analyzeReviews([review({ id: 's2', text: 'Hevy has a nicer chart style.' })], {
      competitorNames: ['Hevy'],
    });

    expect(result.switching).toEqual([]);
  });

  it('returns empty but well-formed output for no reviews, with no NaN anywhere', () => {
    const result = analyzeReviews([]);

    expect(result).toMatchObject({
      total: 0,
      analysed: 0,
      notAnalysed: 0,
      averageRating: null,
      lowStarShare: null,
      themes: [],
      isolatedThemes: 0,
      switching: [],
    });
    expect(JSON.stringify(result)).not.toContain('NaN');
  });
});

describe('redact', () => {
  it('removes emails, links, @handles and long numbers', () => {
    const cleaned = redact(
      'Mail me at jane.doe@example.com or see https://example.com/x today @jane42 id 12345678'
    );

    expect(cleaned).not.toMatch(/@example|https?:|@jane|12345678/);
    expect(cleaned).toContain('[email]');
    expect(cleaned).toContain('[link]');
    expect(cleaned).toContain('[handle]');
    expect(cleaned).toContain('[number]');
  });

  it('collapses whitespace and caps the length at 200 characters', () => {
    const cleaned = redact(`a   b\n\nc ${'x'.repeat(400)}`);

    expect(cleaned.startsWith('a b c ')).toBe(true);
    expect(cleaned.length).toBeLessThanOrEqual(200);
  });

  it('returns an empty string for missing text', () => {
    expect(redact(undefined as unknown as string)).toBe('');
  });
});

describe('excerptsFor', () => {
  it('returns only the themes asked for, with redacted text and no reviewer name', () => {
    const reviewsIn = [
      review({
        id: 'e1',
        rating: 1,
        text: 'Crashes. Write me at a@b.com',
        author: 'Jane Reviewer',
      }),
      review({ id: 'e2', rating: 2, text: 'Glitches again @sam' }),
    ];
    const result = excerptsFor(reviewsIn, [{ id: 'bugs', reviewIds: ['e1', 'e2'] }]);

    expect(Object.keys(result)).toEqual(['bugs']);
    expect(result.bugs).toHaveLength(2);
    expect(result.bugs[0].text).toBe('Crashes. Write me at [email]');
    expect(result.bugs[1].text).toBe('Glitches again [handle]');
    expect(JSON.stringify(result)).not.toContain('Jane');
    expect(Object.keys(result.bugs[0]).sort()).toEqual(['date', 'rating', 'store', 'text']);
  });

  it('skips reviewIds it cannot find', () => {
    const reviewsIn = [
      review({ id: 'k1', text: 'Crash one' }),
      review({ id: 'k2', text: 'Crash two' }),
    ];
    const result = excerptsFor(reviewsIn, [{ id: 'bugs', reviewIds: ['k1', 'missing', 'k2'] }]);

    expect(result.bugs.map((excerpt) => excerpt.text)).toEqual(['Crash one', 'Crash two']);
  });
});

describe('fromPlayArchive and mergeReviewArchive', () => {
  const archive = [
    {
      id: 'g1',
      stars: 2,
      text: 'Crashes',
      appVersion: '2.0.0',
      date: '2026-10-01',
      language: 'en',
      replied: false,
    },
  ];

  it('maps a Play archive entry into the common review shape with a store-scoped id', () => {
    expect(fromPlayArchive(archive, 'com.musclog')).toEqual([
      {
        id: 'google-play:com.musclog:g1',
        store: 'google-play',
        appId: 'com.musclog',
        country: null,
        rating: 2,
        title: '',
        text: 'Crashes',
        version: '2.0.0',
        date: '2026-10-01',
        language: 'en',
        replied: false,
      },
    ]);
  });

  it('dedupes by id so the later copy of an edited review wins, newest first', () => {
    const old = review({ id: 'x', rating: 1, text: 'old', date: '2026-10-01' });
    const edited = review({ id: 'x', rating: 4, text: 'edited', date: '2026-10-01' });
    const other = review({ id: 'y', text: 'other', date: '2026-11-05' });
    const merged = mergeReviewArchive([old, other], [edited]);

    expect(merged.map((item) => item.id)).toEqual(['y', 'x']);
    expect(merged.find((item) => item.id === 'x')?.text).toBe('edited');
    expect(merged).toHaveLength(2);
  });

  it('returns an empty list when both archives are empty', () => {
    expect(mergeReviewArchive([], [])).toEqual([]);
  });
});
