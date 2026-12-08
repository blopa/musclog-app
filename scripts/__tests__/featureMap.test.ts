type Repo = {
  files: string[];
  fileSet: Set<string>;
  read(file: string): string;
  containsInSource(literal: string): boolean;
};

type Config = {
  featuresDir: string;
  docRoots: string[];
  areas: string[];
  areaTitles: Record<string, string>;
  platforms: string[];
  statuses: string[];
  requiredSections: string[];
  maxSummaryLength: number;
  maxFeatureBytes: { warn: number; error: number };
  sharedThreshold: number;
  shared: string[];
  internal: string[];
  pathRoots: string[];
};

type Finding = { file: string; line?: number; message: string };

type Report = {
  errors: Finding[];
  warnings: Finding[];
  features: unknown[];
  stats: unknown;
  coverage: unknown;
};

type Feature = { file: string; data: Record<string, unknown>; body: string; lineOffset: number };

type Impact = {
  direct: Record<string, string[]>;
  shared: { file: string; owners: number }[];
  testOnly: Record<string, string[]>;
  internal: string[];
  unmapped: string[];
  featureMapFiles: string[];
  journeys: string[];
  undocumented?: { file: string; kind: string }[];
};

const lib = require('../featureMap/lib') as {
  INDEX_START: string;
  INDEX_END: string;
  classifyChanges: (
    files: string[],
    features: { data: Record<string, unknown> }[],
    config: Config
  ) => Impact;
  enforceImpact: (
    impact: Impact,
    body: string | null | undefined
  ) => { ok: boolean; message: string };
  globToRegExp: (pattern: string) => RegExp;
  indexBlock: (features: Feature[], config: Config) => string;
  memoryRepo: (contents: Record<string, string>) => Repo;
  parseDeclaration: (
    body: string | null | undefined
  ) => { kind: string; reason: string; reasonOk: boolean } | null;
  parseFeature: (file: string, text: string) => Feature & { error?: string };
  replaceIndexBlock: (readme: string, block: string) => string | null;
  routeExists: (route: string, repo: Repo) => boolean;
  undocumentedAdditions: (
    added: string[],
    repo: Repo,
    features: { data: Record<string, unknown> }[],
    config?: Partial<Config> & { overlayIgnore?: string[] }
  ) => { file: string; kind: string }[];
  routeSkeleton: (file: string) => string;
  validateFeatureMap: (
    repo: Repo,
    config: Config,
    options?: { only?: string[]; audit?: boolean }
  ) => Report;
};

const FEATURES = 'map/features';

const CONFIG: Config = {
  featuresDir: FEATURES,
  docRoots: ['map'],
  areas: ['food', 'ai', 'system'],
  areaTitles: { food: 'Food and nutrition', ai: 'AI, coach and voice', system: 'Settings' },
  platforms: ['android', 'ios', 'web'],
  statuses: ['shipped', 'gated', 'experimental', 'dev-only'],
  requiredSections: [
    'Overview',
    'Availability',
    'Sub-features',
    'User navigation',
    'User journeys',
    'Programmatic interaction',
    'Verification',
    'Implementation references',
    'Gotchas',
    'Verification status',
  ],
  maxSummaryLength: 160,
  maxFeatureBytes: { warn: 14000, error: 24000 },
  sharedThreshold: 1,
  shared: ['lang/**', 'theme.*'],
  internal: ['**/__tests__/**', 'docs/**', 'scripts/**', '*.md'],
  pathRoots: ['utils', 'constants', 'database'],
};

const BASE_FILES: Record<string, string> = {
  'package.json': JSON.stringify({ scripts: { test: 'jest', build: 'tsc' } }),
  'utils/foo.ts': "export const label = 'food-test-id';\n",
  'utils/__tests__/foo.test.ts': "test('foo', () => {});\n",
  'app/app/food-a.tsx': 'export default function Screen() { return null; }\n',
  'constants/settings.ts': "export const KNOWN_SETTING_TYPE = 'known_key';\n",
  'database/schema.ts':
    "export const schema = { tables: [{ name: 'nutrition_logs', columns: [] }] };\n",
};

const BASE_DATA: Record<string, unknown> = {
  id: 'food-a',
  title: 'Food A',
  summary: 'Logs one thing for the person.',
  area: 'food',
  platforms: ['android', 'ios', 'web'],
  status: 'shipped',
  sources: ['utils/foo.ts'],
  tests: ['utils/__tests__/foo.test.ts'],
  runtime: [],
  testIds: ['food-test-id'],
  settings: ['known_key'],
  tables: ['nutrition_logs'],
  routes: ['/app/food-a'],
  related: [],
  keywords: ['logging'],
};

const SECTION_TITLES = CONFIG.requiredSections;

const SECTION_TEXT: Record<string, string> = {
  Overview: 'Logs one thing for the person.',
  Availability: 'Shipped on every platform.',
  'Sub-features': 'None beyond the entry form.',
  'User navigation': 'Open the food tab and tap add.',
  'User journeys': 'Log one thing and see it in the diary.',
  'Programmatic interaction': 'Not applicable: no deep link exists.',
  Verification: 'Run `npm run test` to check the logic.',
  'Implementation references': 'The logic lives in the foo utility.',
  Gotchas: 'None known.',
  'Verification status': '- Source: checked\n- Tests: present\n- Runtime: none yet',
};

function sectionsText(titles: string[] = SECTION_TITLES, overrides: Record<string, string> = {}) {
  return titles
    .map((title) => `## ${title}\n\n${overrides[title] ?? SECTION_TEXT[title]}\n`)
    .join('\n');
}

function page(data: Record<string, unknown> = {}, body: string = sectionsText()) {
  const merged = { ...BASE_DATA, ...data };
  const front = Object.entries(merged)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n');
  return `---\n${front}\n---\n\n${body}`;
}

function repoWith(pages: Record<string, string>, extra: Record<string, string> = {}) {
  const features = Object.entries(pages).map(([file, text]) => lib.parseFeature(file, text));
  const index = `# Features\n\n${lib.INDEX_START}\n${lib.INDEX_END}\n`;
  const readme = lib.replaceIndexBlock(index, lib.indexBlock(features, CONFIG)) as string;
  return lib.memoryRepo({
    ...BASE_FILES,
    ...extra,
    ...pages,
    [`${FEATURES}/README.md`]: readme,
  });
}

function validRepo(pages: Record<string, string> = { [`${FEATURES}/food-a.md`]: page() }) {
  return repoWith(pages);
}

function messagesOf(report: Report) {
  return report.errors.map((error) => error.message);
}

function reportFor(repo: Repo, options?: { only?: string[] }) {
  return lib.validateFeatureMap(repo, CONFIG, options);
}

describe('globToRegExp', () => {
  it('keeps a single star inside one path segment', () => {
    const matcher = lib.globToRegExp('utils/*.ts');
    expect(matcher.test('utils/a.ts')).toBe(true);
    expect(matcher.test('utils/nested/a.ts')).toBe(false);
  });

  it('lets a double star cross path segments', () => {
    const matcher = lib.globToRegExp('utils/**/*.ts');
    expect(matcher.test('utils/a/b/c.ts')).toBe(true);
    expect(matcher.test('utils/a.ts')).toBe(true);
    expect(matcher.test('other/a.ts')).toBe(false);
  });

  it('matches a question mark as exactly one character inside a segment', () => {
    const matcher = lib.globToRegExp('a?c.ts');
    expect(matcher.test('abc.ts')).toBe(true);
    expect(matcher.test('ac.ts')).toBe(false);
    expect(matcher.test('a/c.ts')).toBe(false);
  });

  it('matches everything under a pattern that ends in a slash', () => {
    const matcher = lib.globToRegExp('docs/');
    expect(matcher.test('docs/a/b.md')).toBe(true);
    expect(matcher.test('docsx/a.md')).toBe(false);
  });

  it('treats route group parentheses as literal characters', () => {
    const matcher = lib.globToRegExp('app/app/(tabs)/x.tsx');
    expect(matcher.test('app/app/(tabs)/x.tsx')).toBe(true);
    expect(matcher.test('app/app/tabs/x.tsx')).toBe(false);
  });

  it('treats dynamic route brackets as literal characters', () => {
    const matcher = lib.globToRegExp('app/app/[id].tsx');
    expect(matcher.test('app/app/[id].tsx')).toBe(true);
    expect(matcher.test('app/app/a.tsx')).toBe(false);
  });
});

describe('routeSkeleton', () => {
  it('drops route group segments from the route', () => {
    expect(lib.routeSkeleton('app/app/(tabs)/nutrition/food.tsx')).toBe('/app/nutrition/food');
  });

  it('drops the platform suffix from the route', () => {
    expect(lib.routeSkeleton('app/app/notes.web.tsx')).toBe('/app/notes');
    expect(lib.routeSkeleton('app/app/notes.android.tsx')).toBe('/app/notes');
    expect(lib.routeSkeleton('app/app/notes.ios.tsx')).toBe('/app/notes');
  });

  it('maps an index file to its folder route', () => {
    expect(lib.routeSkeleton('app/app/workout/index.tsx')).toBe('/app/workout');
  });

  it('maps the root index file to the app root', () => {
    expect(lib.routeSkeleton('app/app/index.tsx')).toBe('/app');
  });

  it('keeps dynamic brackets in the skeleton', () => {
    expect(lib.routeSkeleton('app/app/workout/[id].tsx')).toBe('/app/workout/[id]');
  });
});

describe('routeExists', () => {
  const repo = lib.memoryRepo({
    'app/app/(tabs)/nutrition/food.tsx': '',
    'app/app/workout/[id].tsx': '',
  });

  it('finds a route behind a route group', () => {
    expect(lib.routeExists('/app/nutrition/food', repo)).toBe(true);
  });

  it('ignores a query string on the route', () => {
    expect(lib.routeExists('/app/nutrition/food?date=2026-12-07', repo)).toBe(true);
  });

  it('matches a concrete segment against a dynamic route file', () => {
    expect(lib.routeExists('/app/workout/abc', repo)).toBe(true);
    expect(lib.routeExists('/app/workout/abc/extra', repo)).toBe(false);
  });

  it('reports a route no app file resolves', () => {
    expect(lib.routeExists('/app/nope', repo)).toBe(false);
  });
});

describe('validateFeatureMap', () => {
  it('passes a complete page with no errors', () => {
    expect(reportFor(validRepo()).errors).toEqual([]);
  });

  it('reports a source glob that matches no file', () => {
    const repo = validRepo({
      [`${FEATURES}/food-a.md`]: page({ sources: ['utils/missing/*.ts'] }),
    });
    expect(messagesOf(reportFor(repo))).toContain(
      'sources entry matches no file: utils/missing/*.ts'
    );
  });

  it('reports a missing frontmatter field', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ title: null }) });
    expect(messagesOf(reportFor(repo))).toContain('missing frontmatter field: title');
  });

  it('reports a page with no platforms instead of failing to build the index', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ platforms: null }) });
    expect(messagesOf(reportFor(repo))).toContain('missing frontmatter field: platforms');
  });

  it('does not ask a journeys page for sources', () => {
    const repo = validRepo({
      [`${FEATURES}/food-a.md`]: page(),
      [`${FEATURES}/flows.md`]: page(
        { id: 'flows', kind: 'journeys', area: 'food', sources: null, features: ['food-a'] },
        '# Flows\n\nSee [food a](food-a.md).\n'
      ),
    });
    expect(reportFor(repo).errors).toEqual([]);
  });

  it('reports an unknown area', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ area: 'nonsense' }) });
    expect(messagesOf(reportFor(repo))).toContainEqual(
      expect.stringContaining('unknown area "nonsense"')
    );
  });

  it('reports an unknown status', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ status: 'beta' }) });
    expect(messagesOf(reportFor(repo))).toContainEqual(
      expect.stringContaining('unknown status "beta"')
    );
  });

  it('reports an unknown platform', () => {
    const repo = validRepo({
      [`${FEATURES}/food-a.md`]: page({ platforms: ['android', 'windows'] }),
    });
    expect(messagesOf(reportFor(repo))).toContainEqual(
      expect.stringContaining('platforms must be a list drawn from')
    );
  });

  it('reports a summary longer than the limit', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ summary: 'x'.repeat(161) }) });
    expect(messagesOf(reportFor(repo))).toContain('summary is longer than 160 characters');
  });

  it('reports a routes entry no app file resolves', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ routes: ['/app/missing'] }) });
    expect(messagesOf(reportFor(repo))).toContain('route does not exist: /app/missing');
  });

  it('reports a test id that is not in any source file', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ testIds: ['missing-test-id'] }) });
    expect(messagesOf(reportFor(repo))).toContain('test id not found in source: missing-test-id');
  });

  it('reports a settings key with no setting type literal', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ settings: ['nope_key'] }) });
    expect(messagesOf(reportFor(repo))).toContain('setting key does not exist: nope_key');
  });

  it('reports a table that the schema does not define', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ tables: ['ghost_table'] }) });
    expect(messagesOf(reportFor(repo))).toContain('database table does not exist: ghost_table');
  });

  it('reports a required section that is missing', () => {
    const titles = SECTION_TITLES.filter((title) => title !== 'Gotchas');
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({}, sectionsText(titles)) });
    expect(messagesOf(reportFor(repo))).toContain('missing section: ## Gotchas');
  });

  it('reports a required section that is out of order', () => {
    const titles = ['Availability', 'Overview', ...SECTION_TITLES.slice(2)];
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({}, sectionsText(titles)) });
    expect(messagesOf(reportFor(repo))).toContain('section out of order: ## Availability');
  });

  it('reports a markdown link to a file that does not exist', () => {
    const body = sectionsText(SECTION_TITLES, {
      Overview: 'See [the notes](./missing-notes.md) first.',
    });
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({}, body) });
    expect(messagesOf(reportFor(repo))).toContain('broken link: ./missing-notes.md');
  });

  it('reports a related id that names no page', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({ related: ['ghost-feature'] }) });
    expect(messagesOf(reportFor(repo))).toContain(
      'related names an unknown feature: ghost-feature'
    );
  });

  it('reports a duplicate feature id', () => {
    const repo = validRepo({
      [`${FEATURES}/food-a.md`]: page(),
      [`${FEATURES}/food-b.md`]: page({ id: 'food-a' }),
    });
    expect(messagesOf(reportFor(repo))).toContain('duplicate feature id: food-a');
  });

  it('reports an npm run command that is not a package script', () => {
    const body = sectionsText(SECTION_TITLES, {
      Verification: 'Run `npm run ship-it` before merging.',
    });
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page({}, body) });
    expect(messagesOf(reportFor(repo))).toContain('npm script does not exist: ship-it');
  });

  it('reports a runtime platform that the feature is not listed on', () => {
    const repo = validRepo({
      [`${FEATURES}/food-a.md`]: page(
        {
          platforms: ['android', 'ios'],
          runtime: ['web'],
        },
        sectionsText(SECTION_TITLES, {
          'Verification status':
            '- Source: checked\n- Tests: present\n- Runtime: exercised 2026-12-01 in the web build',
        })
      ),
    });
    expect(messagesOf(reportFor(repo))).toContain(
      'runtime lists a platform the feature is not on: web'
    );
  });

  it('checks only the page named in only and skips the others', () => {
    const repo = validRepo({
      [`${FEATURES}/food-a.md`]: page({ area: 'nonsense' }),
      [`${FEATURES}/food-b.md`]: page({ id: 'food-b' }),
    });
    expect(messagesOf(reportFor(repo))).toContainEqual(expect.stringContaining('unknown area'));
    expect(reportFor(repo, { only: ['food-b'] }).errors).toEqual([]);
  });

  it('reports a stale feature index when the README index no longer matches the pages', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page() });
    const stale = lib.memoryRepo({
      ...repo.files.reduce<Record<string, string>>(
        (acc, file) => ({ ...acc, [file]: repo.read(file) }),
        {}
      ),
      [`${FEATURES}/README.md`]: `# Features\n\n${lib.INDEX_START}\n- [old](old.md): stale entry\n${lib.INDEX_END}\n`,
    });
    expect(messagesOf(reportFor(stale))).toContain(
      'feature index is stale; run npm run feature-map:index'
    );
  });

  it('reports a README without the index markers', () => {
    const repo = validRepo({ [`${FEATURES}/food-a.md`]: page() });
    const unmarked = lib.memoryRepo({
      ...repo.files.reduce<Record<string, string>>(
        (acc, file) => ({ ...acc, [file]: repo.read(file) }),
        {}
      ),
      [`${FEATURES}/README.md`]: '# Features\n',
    });
    expect(messagesOf(reportFor(unmarked))).toContain(
      `index markers ${lib.INDEX_START} / ${lib.INDEX_END} are missing`
    );
  });
});

describe('indexBlock and replaceIndexBlock', () => {
  const food = lib.parseFeature(
    `${FEATURES}/food-a.md`,
    page({ keywords: ['logging', 'diary'] })
  ) as Feature;
  const ai = lib.parseFeature(
    `${FEATURES}/ai-a.md`,
    page({ id: 'ai-a', area: 'ai', platforms: ['android', 'web'], status: 'gated', keywords: [] })
  ) as Feature;

  it('groups the index entries under the area titles in config order', () => {
    const block = lib.indexBlock([ai, food], CONFIG);
    expect(block.indexOf('### Food and nutrition')).toBeGreaterThan(-1);
    expect(block.indexOf('### Food and nutrition')).toBeLessThan(
      block.indexOf('### AI, coach and voice')
    );
    expect(block).toContain(
      '- [food-a](food-a.md): Logs one thing for the person. Also: logging, diary.'
    );
  });

  it('notes a platform subset and a non-shipped status in the index entry', () => {
    const block = lib.indexBlock([ai], CONFIG);
    expect(block).toContain(
      '- [ai-a](ai-a.md): Logs one thing for the person. (android + web only; gated)'
    );
  });

  it('replaces only the text between the two markers', () => {
    const readme = `intro\n${lib.INDEX_START}\nold\n${lib.INDEX_END}\noutro`;
    expect(lib.replaceIndexBlock(readme, 'NEW')).toBe('intro\nNEW\noutro');
  });

  it('returns null when the markers are missing', () => {
    expect(lib.replaceIndexBlock('no markers here', 'NEW')).toBeNull();
  });

  it('returns null when the end marker comes before the start marker', () => {
    const readme = `${lib.INDEX_END}\n${lib.INDEX_START}`;
    expect(lib.replaceIndexBlock(readme, 'NEW')).toBeNull();
  });
});

describe('classifyChanges', () => {
  const features = [
    {
      data: {
        id: 'food-a',
        sources: ['utils/a.ts', 'utils/common.ts'],
        tests: ['utils/__tests__/a.test.ts'],
      },
    },
    { data: { id: 'food-b', sources: ['utils/common.ts'] } },
    { data: { id: 'food-c', sources: ['utils/c.ts'] } },
  ];

  it('marks a file matched by one page sources as direct for that page', () => {
    const impact = lib.classifyChanges(['utils/c.ts'], features, CONFIG);
    expect(impact.direct).toEqual({ 'food-c': ['utils/c.ts'] });
  });

  it('marks a file matched by a shared glob as shared', () => {
    const impact = lib.classifyChanges(['lang/locales/en-US/food.json'], features, CONFIG);
    expect(impact.shared).toEqual([{ file: 'lang/locales/en-US/food.json', owners: 0 }]);
    expect(impact.direct).toEqual({});
  });

  it('marks a file matched by more pages than sharedThreshold as shared', () => {
    const impact = lib.classifyChanges(['utils/common.ts'], features, CONFIG);
    expect(impact.shared).toEqual([{ file: 'utils/common.ts', owners: 2 }]);
    expect(impact.direct).toEqual({});
  });

  it('marks a file only under a page tests as testOnly for that page', () => {
    const impact = lib.classifyChanges(['utils/__tests__/a.test.ts'], features, CONFIG);
    expect(impact.testOnly).toEqual({ 'food-a': ['utils/__tests__/a.test.ts'] });
    expect(impact.direct).toEqual({});
  });

  it('ignores a file matching an internal glob', () => {
    const impact = lib.classifyChanges(['docs/guide.md'], features, CONFIG);
    expect(impact.internal).toEqual(['docs/guide.md']);
    expect(impact.unmapped).toEqual([]);
    expect(impact.direct).toEqual({});
  });

  it('reports a source file no page claims as unmapped', () => {
    const impact = lib.classifyChanges(['utils/orphan.ts'], features, CONFIG);
    expect(impact.unmapped).toEqual(['utils/orphan.ts']);
  });

  it('counts a changed file under the features directory as a Feature Map file', () => {
    const file = `${FEATURES}/food-a.md`;
    const impact = lib.classifyChanges([file], features, CONFIG);
    expect(impact.featureMapFiles).toEqual([file]);
    expect(impact.direct).toEqual({});
  });
});

describe('parseDeclaration', () => {
  it('reads a plain updated declaration', () => {
    expect(lib.parseDeclaration('Feature Map: updated')).toEqual({
      kind: 'updated',
      reason: '',
      reasonOk: false,
    });
  });

  it.each([
    ['an em dash', '—'],
    ['an en dash', '–'],
    ['a colon', ':'],
    ['a hyphen', '-'],
  ])('reads a not needed declaration with a reason after %s', (_label, separator) => {
    expect(
      lib.parseDeclaration(`Feature Map: not needed ${separator} the documented behaviour holds`)
    ).toEqual({
      kind: 'not needed',
      reason: 'the documented behaviour holds',
      reasonOk: true,
    });
  });

  it('reads a not needed declaration that has no reason as not reasonable', () => {
    expect(lib.parseDeclaration('Feature Map: not needed')).toEqual({
      kind: 'not needed',
      reason: '',
      reasonOk: false,
    });
  });

  it('finds a declaration on its own line among other lines', () => {
    const body = 'Summary of the change.\nFeature Map: updated\nTests added.';
    expect(lib.parseDeclaration(body)?.kind).toBe('updated');
  });

  it('does not read a declaration written mid-sentence', () => {
    expect(lib.parseDeclaration('Please note Feature Map: updated somewhere')).toBeNull();
  });

  it('returns null when there is no declaration', () => {
    expect(lib.parseDeclaration('Nothing to declare here.')).toBeNull();
    expect(lib.parseDeclaration(null)).toBeNull();
  });
});

describe('enforceImpact', () => {
  const mapped: Impact = {
    direct: { 'food-a': ['utils/a.ts'] },
    shared: [],
    testOnly: {},
    internal: [],
    unmapped: [],
    featureMapFiles: [],
    journeys: [],
  };

  it('passes when Feature Map files changed with the code', () => {
    const impact = { ...mapped, featureMapFiles: [`${FEATURES}/food-a.md`] };
    expect(lib.enforceImpact(impact, '')).toEqual({
      ok: true,
      message: 'Feature Map files changed with the code.',
    });
  });

  it('passes with a valid not needed declaration', () => {
    const result = lib.enforceImpact(
      mapped,
      'Feature Map: not needed — the documented behaviour is unchanged'
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/^Feature Map not needed:/);
  });

  it('fails when a mapped source changed with no declaration', () => {
    const result = lib.enforceImpact(mapped, '');
    expect(result.ok).toBe(false);
    expect(result.message).toContain('Changed files belong to: food-a');
  });

  it('fails a not needed declaration that has no reason', () => {
    expect(lib.enforceImpact(mapped, 'Feature Map: not needed').ok).toBe(false);
  });

  it('fails an updated declaration when no Feature Map file changed', () => {
    expect(lib.enforceImpact(mapped, 'Feature Map: updated').ok).toBe(false);
  });

  it('passes when only internal or test files changed', () => {
    const impact: Impact = { ...mapped, direct: {}, internal: ['docs/guide.md'] };
    expect(lib.enforceImpact(impact, '')).toEqual({
      ok: true,
      message: 'No feature owns a changed file.',
    });
  });
});

describe('undocumentedAdditions', () => {
  const claimed = [{ data: { id: 'food-a', sources: ['utils/foo.ts'], routes: ['/app/food-a'] } }];
  const repo = lib.memoryRepo({
    ...BASE_FILES,
    'app/app/food-b.tsx': 'export default function Screen() { return null; }\n',
    'app/app/test/fixture.tsx': 'export default function Screen() { return null; }\n',
    'components/modals/NewThingModal.tsx': 'export function NewThingModal() { return null; }\n',
    'components/modals/FoodAModal.tsx': 'export function FoodAModal() { return null; }\n',
    'modules/sensor/index.ts': 'export {};\n',
    'modules/sensor/android/Module.kt': 'class Module\n',
  });
  const withModalClaimed = [
    {
      data: {
        id: 'food-a',
        sources: ['utils/foo.ts', 'components/modals/FoodAModal.tsx'],
        routes: ['/app/food-a'],
      },
    },
  ];

  it('flags a new route that no page claims', () => {
    expect(lib.undocumentedAdditions(['app/app/food-b.tsx'], repo, claimed)).toEqual([
      { file: 'app/app/food-b.tsx', kind: 'route' },
    ]);
  });

  it('accepts a new route a page already lists', () => {
    expect(lib.undocumentedAdditions(['app/app/food-a.tsx'], repo, claimed)).toEqual([]);
  });

  it('ignores fixture routes under the test folder', () => {
    expect(lib.undocumentedAdditions(['app/app/test/fixture.tsx'], repo, claimed)).toEqual([]);
  });

  it('flags a new modal component that no page lists as a source', () => {
    expect(
      lib.undocumentedAdditions(['components/modals/NewThingModal.tsx'], repo, withModalClaimed)
    ).toEqual([{ file: 'components/modals/NewThingModal.tsx', kind: 'overlay' }]);
  });

  it('accepts a modal component a page lists as a source', () => {
    expect(
      lib.undocumentedAdditions(['components/modals/FoodAModal.tsx'], repo, withModalClaimed)
    ).toEqual([]);
  });

  it('reports a new native module once however many of its files were added', () => {
    expect(
      lib.undocumentedAdditions(
        ['modules/sensor/index.ts', 'modules/sensor/android/Module.kt'],
        repo,
        claimed
      )
    ).toEqual([{ file: 'modules/sensor/', kind: 'module' }]);
  });

  it('ignores shared modal shells the config lists as overlayIgnore', () => {
    expect(
      lib.undocumentedAdditions(['components/modals/NewThingModal.tsx'], repo, claimed, {
        overlayIgnore: ['components/modals/NewThingModal.tsx'],
      })
    ).toEqual([]);
  });

  it('ignores added files that are neither routes, overlays nor modules', () => {
    expect(lib.undocumentedAdditions(['utils/other.ts'], repo, claimed)).toEqual([]);
  });
});

describe('enforceImpact with new undocumented additions', () => {
  const quiet: Impact = {
    direct: {},
    shared: [],
    testOnly: {},
    internal: [],
    unmapped: [],
    featureMapFiles: [],
    journeys: [],
    undocumented: [{ file: 'app/app/food-b.tsx', kind: 'route' }],
  };

  it('fails when a new route is on no page and nothing explains it', () => {
    const result = lib.enforceImpact(quiet, '');
    expect(result.ok).toBe(false);
    expect(result.message).toContain('route app/app/food-b.tsx');
  });

  it('passes when the new route is explained with a reason', () => {
    expect(
      lib.enforceImpact(quiet, 'Feature Map: not needed — a hidden developer-only screen').ok
    ).toBe(true);
  });

  it('passes when Feature Map files changed in the same PR', () => {
    expect(lib.enforceImpact({ ...quiet, featureMapFiles: [`${FEATURES}/food-b.md`] }, '').ok).toBe(
      true
    );
  });
});
