import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// The script is CommonJS because the workflow runs it directly with Node.
const { affectsWebBuild, decide, isIgnorable, readChangedFiles } = require('../ci-web-changes');

const ROOT = resolve(__dirname, '../..');

describe('affectsWebBuild', () => {
  it.each([
    'docs/FIXES.md',
    'README.md',
    'AGENTS.md',
    '.agents/skills/verify-musclog/references/features/home.md',
    '.claude/settings.json',
    '.github/workflows/build-android-aab.yml',
    '.github/actions/setup-android-build/action.yml',
    'android/app/build.gradle',
    'ios/MusclogLiftLogRepeat/Info.plist',
    'services/premium-worker/src/index.ts',
    'infra/premium/main.tf',
    'gameboy/src/main.c',
    'tiny-decision-model/README.md',
    'utils/__tests__/nutritionCalculator.test.ts',
    'components/website/__tests__/WebsitePreferences.test.ts',
    '__mocks__/expo-router.js',
    'jest.config.js',
    'jest.setup.jsdom.js',
    'eslint.config.js',
    'eslint-rules/index.js',
  ])('does not reach the web build: %s', (file) => {
    expect(isIgnorable(file)).toBe(true);
    expect(affectsWebBuild([file])).toBe(false);
  });

  it.each([
    'app/(website)/posts/2026/12/new-post.md',
    'app/(website)/[locale]/index.web.tsx',
    'app/app/(tabs)/index.tsx',
    'app/__tests__/oddlyPlaced.test.ts',
    'components/website/WebsiteWrapper.web.tsx',
    'components/modals/AddFoodModal.tsx',
    'hooks/useSettings.ts',
    'database/seeders/prod.ts',
    'lang/locales/en-us/website.json',
    'data/exercisesData.json',
    'public/images/blog/2026/12/photo.webp',
    'public/robots.txt',
    'assets/phone-wrapper.png',
    'screenshots/google-play/phone/en-US/01-home.png',
    'package.json',
    'package-lock.json',
    'app.json',
    'metro.config.js',
    'babel.config.js',
    'tsconfig.json',
    'scripts/generate-web-seo-files.js',
    'scripts/ci-web-changes.js',
    'tests/upgrade-compatibility.spec.ts',
    'playwright.config.ts',
    '.github/workflows/pr-checks.yml',
    'widgets/nutritionWidget.tsx',
    'plugins/withLlamaRn.js',
  ])('reaches the web build: %s', (file) => {
    expect(isIgnorable(file)).toBe(false);
    expect(affectsWebBuild([file])).toBe(true);
  });

  it('runs when a single relevant file sits among ignorable ones', () => {
    expect(affectsWebBuild(['docs/FIXES.md', 'README.md', 'components/Button.tsx'])).toBe(true);
  });

  it('runs on an empty diff, because nothing proves the build is unaffected', () => {
    expect(affectsWebBuild([])).toBe(true);
  });

  it('treats every script of the web build chain as a web input', () => {
    const buildScript: string = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
      .scripts['build-android-web'];
    const chain = [...buildScript.matchAll(/node (scripts\/[\w-]+\.js)/g)].map((match) => match[1]);

    expect(chain.length).toBeGreaterThanOrEqual(8);
    for (const file of chain) {
      expect({ file, runs: affectsWebBuild([file]) }).toEqual({ file, runs: true });
    }
  });
});

describe('decide', () => {
  const docsOnly = () => ['docs/FIXES.md', 'AGENTS.md'];

  it('skips a pull request that only touches paths the web build never reads', () => {
    const result = decide({
      eventName: 'pull_request',
      baseSha: 'abc',
      readChangedFiles: docsOnly,
    });

    expect(result.web).toBe(false);
    expect(result.reason).toContain('2 changed files');
  });

  it('names the first file that makes it run', () => {
    const result = decide({
      eventName: 'pull_request',
      baseSha: 'abc',
      readChangedFiles: () => ['docs/FIXES.md', 'app/(website)/posts/2026/12/new-post.md'],
    });

    expect(result.web).toBe(true);
    expect(result.reason).toContain('app/(website)/posts/2026/12/new-post.md');
  });

  it.each(['workflow_dispatch', 'push', undefined])('always runs for a %s event', (eventName) => {
    expect(decide({ eventName, baseSha: 'abc', readChangedFiles: docsOnly }).web).toBe(true);
  });

  it('runs when there is no base commit to compare with', () => {
    expect(decide({ eventName: 'pull_request', baseSha: '', readChangedFiles: docsOnly }).web).toBe(
      true
    );
  });

  it('runs when the diff cannot be read', () => {
    const result = decide({
      eventName: 'pull_request',
      baseSha: 'abc',
      readChangedFiles: () => {
        throw new Error('fatal: bad object abc\nmore detail');
      },
    });

    expect(result.web).toBe(true);
    expect(result.reason).toContain('fatal: bad object abc');
    expect(result.reason).not.toContain('more detail');
  });

  it('runs on an empty diff', () => {
    expect(
      decide({ eventName: 'pull_request', baseSha: 'abc', readChangedFiles: () => [] }).web
    ).toBe(true);
  });
});

describe('readChangedFiles with a real repository', () => {
  let repo: string;
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'musclog-ci-web-'));
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'ci@example.test');
    git('config', 'user.name', 'CI');
    git('config', 'commit.gpgsign', 'false');
    writeFileSync(join(repo, 'README.md'), 'base\n');
    git('add', '.');
    git('commit', '-q', '-m', 'base');
  });

  afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
  });

  function changedSinceBase(): string[] {
    const base = git('rev-parse', 'HEAD~1');
    const previous = process.cwd();
    process.chdir(repo);
    try {
      return readChangedFiles(base);
    } finally {
      process.chdir(previous);
    }
  }

  it('reads blog post paths with parentheses, spaces and accents unquoted', () => {
    const post = 'app/(website)/posts/2026/12/héllo wörld.md';
    mkdirSync(join(repo, 'app/(website)/posts/2026/12'), { recursive: true });
    writeFileSync(join(repo, post), '# post\n');
    git('add', '.');
    git('commit', '-q', '-m', 'post');

    const files = changedSinceBase();

    expect(files).toEqual([post]);
    expect(affectsWebBuild(files)).toBe(true);
  });

  it('sees a docs-only change as ignorable', () => {
    mkdirSync(join(repo, 'docs'));
    writeFileSync(join(repo, 'docs/FIXES.md'), 'note\n');
    git('add', '.');
    git('commit', '-q', '-m', 'docs');

    expect(affectsWebBuild(changedSinceBase())).toBe(false);
  });
});

describe('pr-checks workflow wiring', () => {
  const workflow = readFileSync(join(ROOT, '.github/workflows/pr-checks.yml'), 'utf8');
  const jobBlock = (name: string): string => {
    const start = workflow.indexOf(`\n  ${name}:\n`);
    const after = workflow.slice(start + 1).search(/\n {2}[a-z-]+:\n/);

    return workflow.slice(start, after === -1 ? undefined : start + 1 + after);
  };

  it('computes the web flag from the pull request base with a shallow merge-commit checkout', () => {
    const changes = jobBlock('changes');

    expect(changes).toContain('fetch-depth: 2');
    expect(changes).toContain('BASE_SHA: ${{ github.event.pull_request.base.sha }}');
    expect(changes).toContain('node scripts/ci-web-changes.js');
    expect(changes).toContain('web: ${{ steps.paths.outputs.web }}');
  });

  it('runs the web job only when that flag says the web build is affected', () => {
    const web = jobBlock('web');

    expect(web).toContain('needs: changes');
    expect(web).toContain("if: ${{ needs.changes.outputs.web == 'true' }}");
  });

  describe('Metro cache', () => {
    const web = jobBlock('web');
    const key = web.match(/^\s+key: (metro-web-.*)$/m)?.[1] ?? '';

    it('restores the directory Expo writes its Metro cache to, before the build', () => {
      const restore = web.indexOf('actions/cache@');
      const build = web.indexOf('npm run build-android-web');

      expect(web).toContain('path: /tmp/metro-cache');
      expect(restore).toBeGreaterThan(web.indexOf('npm ci'));
      expect(restore).toBeLessThan(build);
    });

    it('starts a new entry only when the lockfile or the Babel or Metro config change', () => {
      expect(key).toContain("hashFiles('package-lock.json', 'babel.config.js', 'metro.config.js')");
      expect(key).not.toMatch(/github\.(sha|run_id|run_number|ref)/);
      expect(web).toContain('restore-keys: |\n            metro-web-${{ runner.os }}-');
    });
  });
});
