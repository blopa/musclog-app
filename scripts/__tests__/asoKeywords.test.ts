type Language = 'en' | 'de' | 'tr' | 'ru';

type Normalized = { display: string; key: string; tokens: string[] };

type Observation = { at: string; position: number; prefixLen: number | null; query: string | null };

type KeywordEntry = {
  keyword: string;
  sources: string[];
  firstSeenAt: string;
  lastSeenAt: string;
  autocomplete: Observation[];
  probe: { minPrefixLen: number | null; at: string } | null;
};

type KeywordRecord = {
  schema: number;
  store: string;
  country: string;
  language: string;
  updatedAt: string | null;
  keywords: Record<string, KeywordEntry>;
};

type Classification = {
  keyword: string;
  cluster: string | null;
  relevance: number;
  capabilities: { id: string; relevance: number }[];
  intent: string;
  brand: string | null;
};

const keywords = require('../aso/keywords') as {
  autocompleteSignals: (
    entry: KeywordEntry | null | undefined,
    options?: { runsObserved?: number }
  ) => {
    present: boolean;
    probed: boolean;
    observations: number;
    bestPosition?: number;
    minPrefixLen?: number | null;
    keywordLength?: number;
    persistence?: number | null;
  } | null;
  classifyKeyword: (
    text: string,
    options?: { language?: Language; competitors?: { id: string; name: string }[] }
  ) => Classification;
  dedupeKeywords: (list: string[], language?: Language) => Normalized[];
  emptyKeywordRecord: (store: string, country: string, language: string) => KeywordRecord;
  extractPhrases: (
    texts: string[],
    language?: Language,
    options?: { minLength?: number; maxLength?: number; minDocuments?: number }
  ) => { phrase: string; documents: number }[];
  fold: (text: string, language?: Language) => string;
  mergeKeywordObservation: (
    record: KeywordRecord,
    input: {
      keyword: string;
      language: Language;
      source: string;
      at: string;
      position?: number | null;
      query?: string | null;
    }
  ) => KeywordRecord;
  normalizeKeyword: (text: string, language?: Language) => Normalized;
  singularize: (token: string) => string;
  stemMatches: (token: string, stem: string) => boolean;
  tokenize: (text: string, language?: Language) => string[];
};

const COMPETITORS = [
  { id: 'strong', name: 'Strong' },
  { id: 'hevy', name: 'Hevy' },
];

describe('fold', () => {
  it('folds German umlauts to digraphs only for German', () => {
    expect(keywords.fold('Zähler Größe ÄÖÜ', 'de')).toBe('zaehler groesse aeoeue');
    expect(keywords.fold('Zähler', 'en')).toBe('zahler');
  });

  it('folds ß to ss and drops accents for every language', () => {
    expect(keywords.fold('Straße')).toBe('strasse');
    expect(keywords.fold('nutrición')).toBe('nutricion');
  });

  it('folds the Turkish dotless ı and dotted İ to plain i', () => {
    expect(keywords.fold('ırmak')).toBe('irmak');
    expect(keywords.fold('İstanbul')).toBe('istanbul');
  });

  it('folds Russian ё to е and lowercases Cyrillic', () => {
    expect(keywords.fold('Ёлка')).toBe('елка');
    expect(keywords.fold('ЁЖ')).toBe('еж');
  });
});

describe('normalizeKeyword', () => {
  it('collapses whitespace, lowercases and singularises English keys only', () => {
    expect(keywords.normalizeKeyword('  Calories   Tracker ')).toEqual({
      display: 'calories tracker',
      key: 'calorie tracker',
      tokens: ['calories', 'tracker'],
    });
  });

  it('keeps the German key with its umlaut digraph', () => {
    expect(keywords.normalizeKeyword('Zähler', 'de').key).toBe('zaehler');
  });

  it('lowercases Turkish dotted capitals with the Turkish rules', () => {
    expect(keywords.normalizeKeyword('İSTANBUL Kalori', 'tr')).toEqual({
      display: 'istanbul kalori',
      key: 'istanbul kalori',
      tokens: ['istanbul', 'kalori'],
    });
  });

  it('gives the Russian ё and е spelling one key', () => {
    expect(keywords.normalizeKeyword('Ёлка', 'ru').key).toBe(
      keywords.normalizeKeyword('елка', 'ru').key
    );
  });
});

describe('dedupeKeywords', () => {
  it('keeps the first spelling of each folded key and drops one-character terms', () => {
    const result = keywords.dedupeKeywords(
      ['Calorie tracker', 'calories tracker', 'Workout', 'WORKOUT', 'a', '  '],
      'en'
    );

    expect(result.map((item) => item.display)).toEqual(['calorie tracker', 'workout']);
  });

  it('treats German umlaut and digraph spellings as one keyword', () => {
    const result = keywords.dedupeKeywords(['Zähler', 'zaehler'], 'de');

    expect(result.map((item) => item.display)).toEqual(['zähler']);
  });

  it('treats Russian ё and е spellings as one keyword', () => {
    const result = keywords.dedupeKeywords(['Ёлка', 'елка'], 'ru');

    expect(result).toHaveLength(1);
  });
});

describe('classifyKeyword', () => {
  it('scores an on-topic workout term as fully relevant to the workout capability', () => {
    expect(keywords.classifyKeyword('workout tracker')).toMatchObject({
      cluster: 'workout',
      relevance: 1,
      intent: 'app-seeking',
    });
  });

  it('scores a term covered only in part at the partial strength', () => {
    const result = keywords.classifyKeyword('best gym app');

    expect(result.cluster).toBe('workout');
    expect(result.relevance).toBe(0.75);
  });

  it('scores an off-topic term with no capability at zero', () => {
    expect(keywords.classifyKeyword('cat videos')).toMatchObject({
      cluster: null,
      relevance: 0,
      capabilities: [],
    });
  });

  it('classifies a question as informational', () => {
    expect(keywords.classifyKeyword('how to lose weight')).toMatchObject({
      cluster: 'body',
      intent: 'informational',
    });
  });

  it('classifies a competitor name as navigational with its brand', () => {
    expect(keywords.classifyKeyword('hevy', { competitors: COMPETITORS })).toMatchObject({
      intent: 'navigational',
      brand: 'hevy',
    });
  });
});

describe('extractPhrases', () => {
  it('counts a phrase once per text and drops phrases that start or end with a stopword', () => {
    const result = keywords.extractPhrases(
      ['the best gym tracker for beginners', 'gym tracker for lifters', 'a gym tracker, the best'],
      'en'
    );

    expect(result).toEqual([{ phrase: 'gym tracker', documents: 3 }]);
  });

  it('drops phrases below the minimum document count', () => {
    const result = keywords.extractPhrases(['sleep log', 'water intake'], 'en');

    expect(result).toEqual([]);
  });
});

describe('basic tokens and stems', () => {
  it('singularises long English plurals and keeps short or -ss/-us/-is words', () => {
    expect(keywords.singularize('calories')).toBe('calorie');
    expect(keywords.singularize('macros')).toBe('macro');
    expect(keywords.singularize('gas')).toBe('gas');
    expect(keywords.singularize('abs')).toBe('abs');
  });

  it('matches short stems exactly and long stems as prefixes', () => {
    expect(keywords.stemMatches('training', 'train')).toBe(true);
    expect(keywords.stemMatches('gym', 'gy')).toBe(false);
  });

  it('tokenizes on punctuation and keeps digits', () => {
    expect(keywords.tokenize('Hello, world! 1RM')).toEqual(['hello', 'world', '1rm']);
  });
});

describe('mergeKeywordObservation', () => {
  it('adds a new source and an observation without losing the earlier fields', () => {
    const first = keywords.mergeKeywordObservation(
      keywords.emptyKeywordRecord('app-store', 'us', 'en'),
      {
        keyword: 'Workout Tracker',
        language: 'en',
        source: 'autocomplete',
        at: '2026-01-01T00:00:00Z',
        position: 2,
        query: 'work',
      }
    );
    const merged = keywords.mergeKeywordObservation(first, {
      keyword: 'workout tracker',
      language: 'en',
      source: 'search',
      at: '2026-01-02T00:00:00Z',
    });
    const entry = merged.keywords['workout tracker'];

    expect(entry).toEqual({
      keyword: 'workout tracker',
      sources: ['autocomplete', 'search'],
      firstSeenAt: '2026-01-01T00:00:00Z',
      lastSeenAt: '2026-01-02T00:00:00Z',
      autocomplete: [{ at: '2026-01-01T00:00:00Z', position: 2, prefixLen: 4, query: 'work' }],
      probe: null,
    });
  });

  it('ignores a term shorter than two characters', () => {
    const record = keywords.emptyKeywordRecord('google-play', 'de', 'de');
    const after = keywords.mergeKeywordObservation(record, {
      keyword: 'a',
      language: 'de',
      source: 'search',
      at: '2026-01-01T00:00:00Z',
    });

    expect(after.keywords).toEqual({});
  });
});

describe('autocompleteSignals', () => {
  it('returns null for a term never seen in autocomplete and without a probe', () => {
    expect(keywords.autocompleteSignals(null)).toBeNull();
  });

  it('reports a probed term with no observations as present false', () => {
    const entry: KeywordEntry = {
      keyword: 'zzz',
      sources: ['probe'],
      firstSeenAt: 't',
      lastSeenAt: 't',
      autocomplete: [],
      probe: { minPrefixLen: null, at: 't' },
    };

    expect(keywords.autocompleteSignals(entry)).toEqual({
      present: false,
      probed: true,
      observations: 0,
    });
  });
});
