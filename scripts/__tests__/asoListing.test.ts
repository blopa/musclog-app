import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

interface Competitor {
  name: string;
}

interface Candidate {
  keyword: string;
  relevance: number;
  opportunity: number;
  intent?: string;
}

interface Finding {
  severity: 'error' | 'warn' | 'note';
  store: string;
  locale: string;
  field: string;
  code: string;
  message: string;
}

interface LintResult {
  length: number;
  bytes: number;
  limit: number | null;
  ok: boolean;
  findings: Finding[];
}

interface ListingFields {
  title?: string | null;
  short?: string | null;
  full?: string | null;
  name?: string | null;
  subtitle?: string | null;
  keywords?: string | null;
  promotionalText?: string | null;
  description?: string | null;
  version?: string | null;
}

interface Proposal {
  store: string;
  field: string;
  proposed?: string;
  added?: { token: string }[];
  needsAuthoring?: boolean;
  kept?: string[];
  dropped?: string[];
  limit?: number;
}

interface AuditRow {
  store: string;
  locale: string;
  language: string;
  findings: Finding[];
  proposals: Proposal[];
  keywordWaste: { keyword: string; reasons: string[] }[];
  evidenceAvailable: boolean;
  coverage: { covered: number; partial: number; missing: { keyword: string }[] } | null;
}

const listing = require('../aso/listing') as {
  LIMITS: {
    'google-play': { title: number; short: number; full: number };
    'app-store': {
      name: number;
      subtitle: number;
      keywords: number;
      promotionalText: number;
      description: number;
    };
  };
  auditListings: (options: {
    root?: string;
    competitors?: Competitor[];
    candidatesFor?: (store: string, language: string, country: string) => Candidate[];
  }) => AuditRow[];
  byteLength: (text: string) => number;
  keywordCoverage: (options: {
    store: string;
    listing: ListingFields;
    language: string;
    candidates: Candidate[];
  }) => { covered: { keyword: string }[]; partial: unknown[]; missing: { keyword: string }[] };
  keywordFieldWaste: (options: {
    listing: ListingFields;
    language: string;
    competitors: Competitor[];
  }) => { keyword: string; reasons: string[] }[];
  lintListingText: (options: {
    store: string;
    locale: string;
    field: string;
    text: string;
    competitors?: Competitor[];
  }) => LintResult;
  localeFor: (store: string, code: string) => { language: string; country: string } | undefined;
  proposeAppleKeywords: (options: {
    listing: ListingFields;
    language: string;
    candidates: Candidate[];
    competitors?: Competitor[];
    limit?: number;
  }) => Proposal | null;
  proseSlot: (options: {
    store: string;
    field: string;
    locale: string;
    text: string | null;
    missing: { keyword: string }[];
    competitors: Competitor[];
  }) => {
    limit: number;
    remaining: number;
    targetKeywords: string[];
    competitorsToAvoid: string[];
    needsAuthoring: boolean;
  };
  readAppleListing: (
    appleLocale: string,
    root: string
  ) => {
    name: string | null;
    subtitle: string | null;
    keywords: string | null;
    promotionalText: string | null;
    description: string | null;
    version: string | null;
  };
  readPlayListing: (
    locale: string,
    root: string
  ) => { title: string | null; short: string | null; full: string | null };
  repetitionNotes: (
    text: string,
    language: string,
    options?: { minLength?: number; threshold?: number }
  ) => { word: string; count: number }[];
};

const COMPETITORS: Competitor[] = [
  { name: 'Strong' },
  { name: 'Hevy' },
  { name: 'FitNotes' },
  { name: 'MyFitnessPal' },
];

const EN_IMPORT = 'Import your history from Strong, Hevy or FitNotes.';
const DE_IMPORT = 'Importiere deinen Verlauf aus Strong, Hevy oder FitNotes.';
const TR_IMPORT = "Geçmişini Strong, Hevy veya FitNotes'tan içe aktar.";
const RU_IMPORT = 'Импорт истории из Strong, Hevy или FitNotes.';

function lintCodes(
  store: string,
  field: string,
  text: string,
  competitors: Competitor[] = COMPETITORS
): string[] {
  return listing
    .lintListingText({ store, locale: 'xx', field, text, competitors })
    .findings.map((entry) => entry.code);
}

async function listTree(root: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};

  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await walk(full);
      } else {
        out[path.relative(root, full)] = await readFile(full, 'utf8');
      }
    }
  }

  await walk(root);

  return out;
}

async function writeFileTree(root: string, files: Record<string, string>): Promise<void> {
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);

    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, 'utf8');
  }
}

describe('aso listing audit', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'aso-listing-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  describe('limits', () => {
    it('sets the Play and App Store character limits', () => {
      expect(listing.LIMITS['google-play']).toEqual({ title: 30, short: 80, full: 4000 });
      expect(listing.LIMITS['app-store']).toEqual(
        expect.objectContaining({
          name: 30,
          subtitle: 30,
          keywords: 100,
          promotionalText: 170,
          description: 4000,
        })
      );
    });

    it('counts keyword bytes in UTF-8, not characters', () => {
      expect(listing.byteLength('Größe')).toBe(7);
      expect('Größe'.length).toBe(5);
      expect(listing.byteLength('Фитнес')).toBe(12);
      expect(listing.byteLength('Geçmiş')).toBe(8);
    });

    it('flags a Play title one character over its limit as an error', () => {
      const over = listing.lintListingText({
        store: 'google-play',
        locale: 'en-US',
        field: 'title',
        text: 'a'.repeat(31),
      });

      expect(over.limit).toBe(30);
      expect(over.ok).toBe(false);
      expect(over.findings.map((entry) => entry.code)).toContain('too-long');
    });

    it('accepts a Play title exactly at its limit', () => {
      const atLimit = listing.lintListingText({
        store: 'google-play',
        locale: 'en-US',
        field: 'title',
        text: 'a'.repeat(30),
      });

      expect(atLimit.ok).toBe(true);
      expect(atLimit.findings).toEqual([]);
    });

    it('flags an App Store description over 4000 characters', () => {
      expect(lintCodes('app-store', 'description', 'a'.repeat(4001))).toContain('too-long');
      expect(lintCodes('app-store', 'description', 'a'.repeat(4000))).not.toContain('too-long');
    });

    it('warns when Apple keywords are over 100 bytes although under 100 characters', () => {
      const cyrillic = 'фитнес,'.repeat(9).slice(0, -1);

      expect(cyrillic.length).toBeLessThanOrEqual(100);
      expect(listing.byteLength(cyrillic)).toBeGreaterThan(100);
      expect(lintCodes('app-store', 'keywords', cyrillic)).toContain('bytes-over-limit');
    });

    it('warns about a space after a comma and an empty keyword segment', () => {
      expect(lintCodes('app-store', 'keywords', 'gym, tracker')).toContain('space-after-comma');
      expect(lintCodes('app-store', 'keywords', 'gym,,tracker')).toContain('empty-segment');
    });
  });

  describe('competitor names', () => {
    it.each([
      ['en', 'google-play', 'short', EN_IMPORT],
      ['de', 'google-play', 'full', DE_IMPORT],
      ['tr', 'google-play', 'full', TR_IMPORT],
      ['ru', 'google-play', 'full', RU_IMPORT],
    ])('allows the factual import line in %s', (_language, store, field, text) => {
      expect(lintCodes(store, field, text)).not.toContain('competitor-name');
    });

    it('errors on a competitor named in an unrelated sentence', () => {
      const result = listing.lintListingText({
        store: 'google-play',
        locale: 'en-US',
        field: 'full',
        text: 'Track sets. Better than MyFitnessPal.',
        competitors: COMPETITORS,
      });

      expect(result.ok).toBe(false);
      expect(result.findings.find((entry) => entry.code === 'competitor-name')?.severity).toBe(
        'error'
      );
    });

    it('errors on Hevy named on a line that is not the import line', () => {
      expect(lintCodes('google-play', 'full', 'Hevy users love it.')).toContain('competitor-name');
    });

    it('errors when a non-import line sits beside the import line', () => {
      const text = `${EN_IMPORT}\nHevy is great.`;

      expect(lintCodes('google-play', 'full', text)).toContain('competitor-name');
    });

    it('errors on a competitor in App Store text', () => {
      expect(lintCodes('app-store', 'subtitle', 'Like MyFitnessPal')).toContain('competitor-name');
    });
  });

  describe('free and superlative wording', () => {
    it('flags "free" in the Play title and short description', () => {
      expect(lintCodes('google-play', 'title', 'Free workout log')).toContain('free-in-title');
      expect(lintCodes('google-play', 'short', 'Gratis gym diary')).toContain('free-in-title');
    });

    it('flags "free" in the App Store name and subtitle', () => {
      expect(lintCodes('app-store', 'name', 'Musclog free')).toContain('free-in-title');
      expect(lintCodes('app-store', 'subtitle', 'Kostenlos Training')).toContain('free-in-title');
    });

    it('allows "free" in the full description', () => {
      expect(lintCodes('google-play', 'full', 'Free to try, gratis Lite.')).not.toContain(
        'free-in-title'
      );
    });

    it('flags free and superlative words that start with a non-ASCII letter', () => {
      expect(lintCodes('google-play', 'title', 'Ücretsiz antrenman')).toContain('free-in-title');
      expect(lintCodes('google-play', 'title', 'Бесплатно дневник')).toContain('free-in-title');
      expect(lintCodes('google-play', 'short', 'Treino grátis')).toContain('free-in-title');
      expect(lintCodes('google-play', 'full', 'Лучший дневник')).toContain('superlative');
    });

    it('does not flag words that merely contain a free or best word', () => {
      expect(lintCodes('google-play', 'title', 'Freestyle gym log')).not.toContain('free-in-title');
      expect(lintCodes('google-play', 'full', 'Bestseller tracker')).not.toContain('superlative');
    });

    it('warns on superlatives in listing text', () => {
      expect(lintCodes('google-play', 'full', 'The best app')).toContain('superlative');
      expect(lintCodes('google-play', 'full', 'Number #1 tracker')).toContain('superlative');
    });
  });

  describe('keyword field', () => {
    it('proposes a comma-separated field with no spaces, within 100 bytes', () => {
      const proposal = listing.proposeAppleKeywords({
        listing: { name: 'Musclog', subtitle: 'Workout tracker', keywords: 'gym,strong,fitness' },
        language: 'en',
        candidates: [
          { keyword: 'lifting log', relevance: 1, opportunity: 5 },
          { keyword: 'gym diary', relevance: 1, opportunity: 3 },
          { keyword: 'workout tracker', relevance: 1, opportunity: 8 },
        ],
        competitors: [{ name: 'Strong' }],
      });

      expect(proposal).not.toBeNull();
      expect(proposal?.proposed).not.toMatch(/,\s/);
      expect(listing.byteLength(proposal?.proposed ?? '')).toBeLessThanOrEqual(100);
      expect(proposal?.limit).toBe(100);
    });

    it('never spends keyword-field bytes on the generic word "app"', () => {
      const proposal = listing.proposeAppleKeywords({
        listing: { name: 'Musclog', subtitle: 'Gym log', keywords: '' },
        language: 'en',
        candidates: [
          { keyword: 'food diary app', relevance: 1, opportunity: 9 },
          { keyword: 'calorie counter apps', relevance: 1, opportunity: 8 },
        ],
        competitors: [],
      });

      expect(proposal?.proposed.split(',')).not.toContain('app');
      expect(proposal?.proposed.split(',')).not.toContain('apps');
      expect(proposal?.proposed).toContain('diary');
    });

    it('omits words the name and subtitle already index, competitors and duplicates', () => {
      const proposal = listing.proposeAppleKeywords({
        listing: { name: 'Musclog', subtitle: 'Workout tracker', keywords: 'gym,strong,fitness' },
        language: 'en',
        candidates: [
          { keyword: 'lifting log', relevance: 1, opportunity: 5 },
          { keyword: 'Strong', relevance: 1, opportunity: 9 },
          { keyword: 'workout tracker', relevance: 1, opportunity: 8 },
        ],
        competitors: [{ name: 'Strong' }],
      });
      const tokens = proposal?.proposed?.split(',') ?? [];

      expect(tokens).not.toContain('strong');
      expect(tokens).not.toContain('workout');
      expect(tokens).not.toContain('tracker');
      expect(new Set(tokens).size).toBe(tokens.length);
      expect(tokens).toContain('lifting');
      expect(proposal?.dropped).toEqual(['strong']);
    });

    it('returns null when there is nothing to change or add', () => {
      expect(
        listing.proposeAppleKeywords({
          listing: { name: 'Musclog', subtitle: 'Tracker', keywords: '' },
          language: 'en',
          candidates: [],
        })
      ).toBeNull();
    });

    it('reports duplicate, redundant, competitor and free keyword parts as waste', () => {
      const waste = listing.keywordFieldWaste({
        listing: {
          name: 'Log Tracker',
          subtitle: 'Workout diary',
          keywords: 'gym,gym,workout,strong,free',
        },
        language: 'en',
        competitors: [{ name: 'Strong' }],
      });
      const byKeyword = new Map(waste.map((entry) => [entry.keyword, entry.reasons]));

      expect(byKeyword.get('gym')).toEqual(['duplicate']);
      expect(byKeyword.get('workout')).toEqual(['already in the name or subtitle']);
      expect(byKeyword.get('strong')).toEqual(['competitor name']);
      expect(byKeyword.get('free')).toEqual(['"free"']);
    });

    it('reports keyword coverage as covered, partial or missing', () => {
      const coverage = listing.keywordCoverage({
        store: 'app-store',
        listing: { name: 'Musclog', subtitle: 'Workout tracker', keywords: 'gym' },
        language: 'en',
        candidates: [
          { keyword: 'workout tracker', relevance: 1, opportunity: 1 },
          { keyword: 'gym', relevance: 1, opportunity: 1 },
          { keyword: 'powerlifting plan', relevance: 1, opportunity: 1 },
        ],
      });

      expect(coverage.covered.map((entry) => entry.keyword)).toEqual(['workout tracker', 'gym']);
      expect(coverage.missing.map((entry) => entry.keyword)).toEqual(['powerlifting plan']);
    });
  });

  describe('prose fields and repetition', () => {
    it('returns a prose slot that needs authoring instead of invented text', () => {
      const slot = listing.proseSlot({
        store: 'google-play',
        field: 'short',
        locale: 'en-US',
        text: 'Track sets',
        missing: [{ keyword: 'gym log' }],
        competitors: [{ name: 'Hevy' }],
      });

      expect(slot.needsAuthoring).toBe(true);
      expect(slot.limit).toBe(80);
      expect(slot.remaining).toBe(80 - 'Track sets'.length);
      expect(slot.targetKeywords).toEqual(['gym log']);
      expect(slot.competitorsToAvoid).toEqual(['Hevy']);
    });

    it('lists a word repeated at least the threshold times in a long description', () => {
      const text = 'tracker '.repeat(7) + 'the the';
      const notes = listing.repetitionNotes(text, 'en');

      expect(notes).toEqual([{ word: 'tracker', count: 7 }]);
    });

    it('does not list a word below the threshold', () => {
      expect(listing.repetitionNotes('tracker '.repeat(3), 'en')).toEqual([]);
    });
  });

  describe('reading listing files', () => {
    it('reads the Play text files for a locale', async () => {
      await writeFileTree(root, {
        'android/play/metadata/en-US/title.txt': 'Musclog\n',
        'android/play/metadata/en-US/short_description.txt': 'Track sets\n',
      });

      expect(listing.readPlayListing('en-US', root)).toEqual({
        title: 'Musclog',
        short: 'Track sets',
        full: null,
      });
    });

    it('reads the newest versioned Apple listing with its app-info name', async () => {
      await writeFileTree(root, {
        'ios/appstore/metadata/app-info/de-DE.json': JSON.stringify({
          name: 'Musclog',
          subtitle: 'Training',
        }),
        'ios/appstore/metadata/version/1.2.3/de-DE.json': JSON.stringify({ keywords: 'old' }),
        'ios/appstore/metadata/version/1.10.0/de-DE.json': JSON.stringify({
          keywords: 'gym,tracker',
          promotionalText: 'Neu',
        }),
      });

      expect(listing.readAppleListing('de-DE', root)).toEqual({
        name: 'Musclog',
        subtitle: 'Training',
        keywords: 'gym,tracker',
        promotionalText: 'Neu',
        description: null,
        version: '1.10.0',
      });
    });
  });

  describe('auditListings', () => {
    it('audits every store and locale without writing a file', async () => {
      await writeFileTree(root, {
        'android/play/metadata/en-US/title.txt': 'Free Musclog',
        'android/play/metadata/en-US/short_description.txt': 'Track your sets',
        'android/play/metadata/en-US/full_description.txt': `${EN_IMPORT}\nMyFitnessPal is better.`,
        'android/play/metadata/de-DE/title.txt': 'Musclog',
        'android/play/metadata/de-DE/short_description.txt': 'Training',
        'android/play/metadata/de-DE/full_description.txt': DE_IMPORT,
        'ios/appstore/metadata/app-info/en-US.json': JSON.stringify({
          name: 'Musclog',
          subtitle: 'Workout tracker',
        }),
        'ios/appstore/metadata/version/1.0.0/en-US.json': JSON.stringify({
          keywords: 'gym,strong,fitness',
        }),
      });
      const before = await listTree(root);
      const candidatesFor = (store: string, language: string): Candidate[] =>
        store === 'app-store' && language === 'en'
          ? [
              { keyword: 'lifting log', relevance: 1, opportunity: 5, intent: 'informational' },
              { keyword: 'powerlifting plan', relevance: 1, opportunity: 4 },
            ]
          : [];

      const rows = listing.auditListings({
        root,
        competitors: COMPETITORS,
        candidatesFor,
      });
      const after = await listTree(root);

      expect(rows).toHaveLength(20);
      expect(after).toEqual(before);

      const playEn = rows.find((row) => row.store === 'google-play' && row.locale === 'en-US');
      const playDe = rows.find((row) => row.store === 'google-play' && row.locale === 'de-DE');
      const appEn = rows.find((row) => row.store === 'app-store' && row.locale === 'en-US');

      expect(playEn?.findings.map((entry) => entry.code)).toEqual(
        expect.arrayContaining(['free-in-title', 'competitor-name'])
      );
      expect(playDe?.findings.filter((entry) => entry.severity === 'error')).toEqual([]);
      expect(appEn?.evidenceAvailable).toBe(true);
      expect(appEn?.coverage?.missing.map((entry) => entry.keyword)).toContain('powerlifting plan');
      expect(appEn?.proposals.some((entry) => entry.store === 'app-store' && entry.added)).toBe(
        true
      );
      const subtitleSlot = appEn?.proposals.find((entry) => entry.field === 'subtitle');

      expect(subtitleSlot?.needsAuthoring).toBe(true);
    });

    it('notes a field missing from the repo listing', async () => {
      await writeFileTree(root, {
        'android/play/metadata/en-US/title.txt': 'Musclog',
      });

      const rows = listing.auditListings({ root, competitors: [] });
      const playEn = rows.find((row) => row.store === 'google-play' && row.locale === 'en-US');

      expect(playEn?.findings).toEqual(
        expect.arrayContaining([expect.objectContaining({ severity: 'note', code: 'missing' })])
      );
    });
  });

  describe('locale lookup', () => {
    it('maps a Play locale and an Apple locale to the same market', () => {
      expect(listing.localeFor('google-play', 'ru-RU')).toEqual(
        expect.objectContaining({ language: 'ru', country: 'ru' })
      );
      expect(listing.localeFor('app-store', 'ru')).toEqual(
        expect.objectContaining({ language: 'ru', country: 'ru' })
      );
      expect(listing.localeFor('app-store', 'xx-XX')).toBeUndefined();
    });
  });
});
