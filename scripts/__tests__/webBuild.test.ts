import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const webBuild = require('../web-build.js') as {
  STAMP_VERSION: number;
  buildEnv: (mode: string, env: Record<string, string | undefined>) => [string, string][];
  buildScriptsFrom: (packageJson: { scripts?: Record<string, string> }) => Set<string>;
  decide: (
    stamp: Record<string, unknown> | null,
    expected: { mode: string; fingerprint: string; distIndexSha: string | null }
  ) => { current: boolean; reason?: string };
  describeSource: (source: { commit: string; dirtyFiles: number }) => string;
  fingerprintOf: (input: {
    mode: string;
    files: Iterable<[string, string]>;
    env: [string, string][];
  }) => string;
  isBuildInput: (file: string, buildScripts: Set<string>) => boolean;
  readSourceState: (
    mode: string,
    env: Record<string, string>,
    root: string
  ) => { fingerprint: string; dirtyFiles: number };
};

const { resolveDistFile } = require('../dist-server.js') as {
  resolveDistFile: (distPath: string, pathname: string) => string | null;
};

const realPackageJson = require('../../package.json') as { scripts: Record<string, string> };

const NO_SCRIPTS = new Set<string>();
const WITH_WRAPPER = new Set(['scripts/export-web-wrapper.js']);

describe('isBuildInput', () => {
  it('excludes paths under directories the build never reads', () => {
    for (const file of [
      'docs/RESEARCH.md',
      'tests/helpers/x.ts',
      'android/app/build.gradle',
      'ios/Podfile',
      'screenshots/app-store/a.png',
      'services/premium-worker/src/index.ts',
    ]) {
      expect(webBuild.isBuildInput(file, NO_SCRIPTS)).toBe(false);
    }
  });

  it('excludes test files and root markdown', () => {
    expect(webBuild.isBuildInput('utils/__tests__/a.ts', NO_SCRIPTS)).toBe(false);
    expect(webBuild.isBuildInput('utils/x.test.ts', NO_SCRIPTS)).toBe(false);
    expect(webBuild.isBuildInput('AGENTS.md', NO_SCRIPTS)).toBe(false);
  });

  it('excludes the generated public files', () => {
    expect(webBuild.isBuildInput('public/robots.txt', NO_SCRIPTS)).toBe(false);
    expect(webBuild.isBuildInput('public/sitemap.xml', NO_SCRIPTS)).toBe(false);
  });

  it('includes app, util, public asset, package and blog source files', () => {
    expect(webBuild.isBuildInput('app/app/_layout.tsx', NO_SCRIPTS)).toBe(true);
    expect(webBuild.isBuildInput('utils/a.ts', NO_SCRIPTS)).toBe(true);
    expect(webBuild.isBuildInput('public/images/a.png', NO_SCRIPTS)).toBe(true);
    expect(webBuild.isBuildInput('package.json', NO_SCRIPTS)).toBe(true);
    expect(webBuild.isBuildInput('app/(website)/posts/a.md', NO_SCRIPTS)).toBe(true);
  });

  it('includes a scripts file only when the build runs it', () => {
    expect(webBuild.isBuildInput('scripts/x.js', new Set(['scripts/x.js']))).toBe(true);
    expect(webBuild.isBuildInput('scripts/x.js', NO_SCRIPTS)).toBe(false);
  });
});

describe('buildScriptsFrom', () => {
  it('reads the node scripts named in build-android-web', () => {
    const scripts = webBuild.buildScriptsFrom({
      scripts: { 'build-android-web': 'node scripts/a.js && npm run x && node scripts/b-c.js' },
    });
    expect([...scripts].sort()).toEqual(['scripts/a.js', 'scripts/b-c.js']);
  });

  it('returns an empty set when build-android-web is missing', () => {
    expect(webBuild.buildScriptsFrom({ scripts: {} }).size).toBe(0);
  });

  it('finds the export wrapper in the real package.json', () => {
    expect(webBuild.buildScriptsFrom(realPackageJson).has('scripts/export-web-wrapper.js')).toBe(
      true
    );
  });
});

describe('fingerprintOf', () => {
  const env = [['EXPO_PUBLIC_X', '1']] as [string, string][];
  const files: [string, string][] = [
    ['a.ts', 'h1'],
    ['b.ts', 'h2'],
  ];

  it('does not depend on the order of files', () => {
    const forward = webBuild.fingerprintOf({ mode: 'production', files, env });
    const reversed = webBuild.fingerprintOf({
      mode: 'production',
      files: [...files].reverse(),
      env,
    });
    expect(reversed).toBe(forward);
  });

  it('changes when a file hash changes', () => {
    const base = webBuild.fingerprintOf({ mode: 'production', files, env });
    const changed = webBuild.fingerprintOf({
      mode: 'production',
      files: [
        ['a.ts', 'h9'],
        ['b.ts', 'h2'],
      ],
      env,
    });
    expect(changed).not.toBe(base);
  });

  it('changes when the mode changes', () => {
    const production = webBuild.fingerprintOf({ mode: 'production', files, env });
    const screenshot = webBuild.fingerprintOf({ mode: 'screenshot', files, env });
    expect(screenshot).not.toBe(production);
  });

  it('changes when an env value changes', () => {
    const base = webBuild.fingerprintOf({ mode: 'production', files, env });
    const changed = webBuild.fingerprintOf({
      mode: 'production',
      files,
      env: [['EXPO_PUBLIC_X', '2']],
    });
    expect(changed).not.toBe(base);
  });
});

describe('buildEnv', () => {
  it('keeps only EXPO_PUBLIC_ keys, sorted', () => {
    expect(
      webBuild.buildEnv('production', {
        Z_OTHER: 'x',
        EXPO_PUBLIC_B: 'b',
        EXPO_PUBLIC_A: 'a',
      })
    ).toEqual([
      ['EXPO_PUBLIC_A', 'a'],
      ['EXPO_PUBLIC_B', 'b'],
    ]);
  });

  it('adds EXPO_PUBLIC_SCREENSHOT_MODE in screenshot mode', () => {
    expect(webBuild.buildEnv('screenshot', {})).toEqual([['EXPO_PUBLIC_SCREENSHOT_MODE', '1']]);
  });

  it('does not add EXPO_PUBLIC_SCREENSHOT_MODE in production mode', () => {
    expect(webBuild.buildEnv('production', {})).toEqual([]);
  });
});

describe('decide', () => {
  const expected = { mode: 'production', fingerprint: 'fp', distIndexSha: 'sha' };
  const stamp = {
    version: webBuild.STAMP_VERSION,
    mode: 'production',
    fingerprint: 'fp',
    distIndexSha: 'sha',
    commit: 'abcdef1234567',
    dirtyFiles: 0,
  };

  it('is stale with a reason when there is no stamp', () => {
    const decision = webBuild.decide(null, expected);
    expect(decision.current).toBe(false);
    expect(decision.reason).toEqual(expect.any(String));
  });

  it('is stale when the stamp was written by another version', () => {
    expect(
      webBuild.decide({ ...stamp, version: webBuild.STAMP_VERSION + 1 }, expected).current
    ).toBe(false);
  });

  it('is stale when dist has no index.html', () => {
    expect(webBuild.decide(stamp, { ...expected, distIndexSha: null }).current).toBe(false);
  });

  it('is stale when dist was replaced by another build', () => {
    expect(webBuild.decide({ ...stamp, distIndexSha: 'other' }, expected).current).toBe(false);
  });

  it('is stale for a different mode', () => {
    expect(webBuild.decide({ ...stamp, mode: 'screenshot' }, expected).current).toBe(false);
  });

  it('is stale for a different fingerprint', () => {
    const decision = webBuild.decide({ ...stamp, fingerprint: 'old' }, expected);
    expect(decision.current).toBe(false);
    expect(decision.reason).toContain('abcdef123');
  });

  it('is current when everything matches', () => {
    expect(webBuild.decide(stamp, expected).current).toBe(true);
  });
});

describe('describeSource', () => {
  it('names the first nine characters of the commit', () => {
    expect(webBuild.describeSource({ commit: 'abcdef1234567', dirtyFiles: 0 })).toBe(
      'commit abcdef123'
    );
  });

  it('says how many uncommitted files there were', () => {
    expect(webBuild.describeSource({ commit: 'abcdef1234567', dirtyFiles: 2 })).toBe(
      'commit abcdef123 plus 2 uncommitted files'
    );
  });
});

describe('resolveDistFile', () => {
  let dir: string;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-build-dist-'));
    fs.writeFileSync(path.join(dir, 'index.html'), 'index');
    fs.writeFileSync(path.join(dir, 'a.html'), 'a');
    fs.mkdirSync(path.join(dir, 'b'));
    fs.writeFileSync(path.join(dir, 'b', 'index.html'), 'b');
    fs.writeFileSync(path.join(dir, 'c.js'), 'c');
  });

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('serves the index for the root', () => {
    expect(resolveDistFile(dir, '/')).toBe(path.join(dir, 'index.html'));
    expect(resolveDistFile(dir, '')).toBe(path.join(dir, 'index.html'));
  });

  it('prefers a flat exported html file', () => {
    expect(resolveDistFile(dir, '/a')).toBe(path.join(dir, 'a.html'));
  });

  it('serves a directory index', () => {
    expect(resolveDistFile(dir, '/b')).toBe(path.join(dir, 'b', 'index.html'));
  });

  it('serves a plain file', () => {
    expect(resolveDistFile(dir, '/c.js')).toBe(path.join(dir, 'c.js'));
  });

  it('strips the base path', () => {
    expect(resolveDistFile(dir, '/musclog-app/a')).toBe(path.join(dir, 'a.html'));
  });

  it('falls back to index.html for an unknown path', () => {
    expect(resolveDistFile(dir, '/unknown/page')).toBe(path.join(dir, 'index.html'));
  });

  it('never resolves a path outside the dist directory', () => {
    const result = resolveDistFile(dir, '/../../etc/passwd');
    expect(result === null || result.startsWith(dir + path.sep)).toBe(true);
  });
});

describe('readSourceState', () => {
  let root: string;
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
      cwd: root,
    });
  const write = (file: string, content: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  };
  const state = () => webBuild.readSourceState('screenshot', {}, root);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'web-build-src-'));
    git('init', '-q');
    write('package.json', JSON.stringify({ scripts: {} }));
    write('.gitignore', '.env\n');
    write('app/screen.tsx', 'one');
    git('add', '-A');
    git('commit', '-qm', 'first');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('changes with an edit and stays the same once that edit is committed', () => {
    const clean = state();

    write('app/screen.tsx', 'two');
    const edited = state();
    git('commit', '-qam', 'second');
    const committed = state();

    expect(edited.fingerprint).not.toBe(clean.fingerprint);
    expect(edited.dirtyFiles).toBe(1);
    expect(committed.fingerprint).toBe(edited.fingerprint);
    expect(committed.dirtyFiles).toBe(0);
  });

  it('counts new and deleted files', () => {
    const clean = state();

    write('app/new.tsx', 'new');
    const added = state();
    fs.rmSync(path.join(root, 'app/new.tsx'));
    fs.rmSync(path.join(root, 'app/screen.tsx'));

    expect(added.fingerprint).not.toBe(clean.fingerprint);
    expect(state().fingerprint).not.toBe(clean.fingerprint);
  });

  it('ignores a document', () => {
    const clean = state();

    write('docs/notes.md', 'text');

    expect(state().fingerprint).toBe(clean.fingerprint);
  });

  it('notices an ignored env file', () => {
    const clean = state();

    write('.env', 'EXPO_PUBLIC_FLAG=1');

    expect(state().fingerprint).not.toBe(clean.fingerprint);
  });
});
