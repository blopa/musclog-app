import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const workflow = fs.readFileSync(
  path.resolve(__dirname, '../../.github/workflows/build-android-aab.yml'),
  'utf8'
);
const tagJob = workflow.slice(workflow.indexOf('\n  tag:\n'));
const script = tagJob
  .split(/^\s+run: \|\n/m)[1]
  .split('\n')
  .map((line) => line.slice(10))
  .join('\n');

let sandbox: string;

beforeEach(() => {
  sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'aab-tag-'));
});

afterEach(() => {
  fs.rmSync(sandbox, { recursive: true, force: true });
});

const run = (found: string) => {
  const calls = path.join(sandbox, 'gh-calls');
  fs.writeFileSync(
    path.join(sandbox, 'gh'),
    `#!/bin/sh
case "$2" in
  */git/matching-refs/tags/*) printf '%s\\n' "$MOCK_FOUND" ;;
  *) printf '%s\\n' "$*" >> "$GH_CALLS" ;;
esac
`,
    { mode: 0o755 }
  );
  const result = spawnSync('bash', ['-e', '-c', script], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GH_CALLS: calls,
      GH_REPO: 'owner/repo',
      GITHUB_SHA: 'commit-sha',
      MOCK_FOUND: found,
      VERSION: '2.18.10',
      PATH: `${sandbox}:${process.env.PATH}`,
    },
  });

  return {
    status: result.status,
    calls: fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim() : '',
  };
};

describe('build-android-aab workflow tag', () => {
  it('tags after a successful Play submission, in the one job that can write', () => {
    expect(tagJob).toContain('needs: build');
    expect(tagJob).toContain("if: inputs.submit_to != 'none'");
    expect(tagJob).toContain('contents: write');
    expect(workflow.match(/contents: write/g)).toHaveLength(1);
    expect(workflow).not.toContain('gh release');
  });

  it('tags the built commit when the version has no tag', () => {
    expect(run('0')).toEqual({
      status: 0,
      calls: 'api repos/owner/repo/git/refs -f ref=refs/tags/2.18.10 -f sha=commit-sha',
    });
  });

  it('leaves an existing tag alone', () => {
    expect(run('1')).toEqual({ status: 0, calls: '' });
  });
});

const stepScript = (name: string) =>
  workflow
    .slice(workflow.indexOf(`- name: ${name}\n`))
    .split(/^\s+run: \|\n/m)[1]
    .split(/\n\n\s+(?=- name:|#)/)[0]
    .split('\n')
    .map((line) => line.slice(10))
    .join('\n');

const bash = (name: string, env: Record<string, string>) =>
  spawnSync('bash', ['-e', '-c', stepScript(name)], {
    cwd: sandbox,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

describe('build-android-aab workflow submission', () => {
  const submit = (track: string) => {
    fs.mkdirSync(path.join(sandbox, 'scripts'));
    fs.writeFileSync(
      path.join(sandbox, 'scripts/release-android.sh'),
      `#!/bin/sh\nprintf '%s ' "$@"\n`,
      { mode: 0o755 }
    );

    return bash('Submit to Google Play', {
      TRACK: track,
      ROLLOUT: '0.1',
      AAB: '/out/app.aab',
    }).stdout.trim();
  };

  const check = (submitTo: string, ref: string) =>
    bash('Check the run can go ahead', {
      SUBMIT_TO: submitTo,
      GITHUB_REF: ref,
      EXPO_TOKEN_SECRET: 'token',
      PLAY_SERVICE_ACCOUNT_JSON_SECRET: 'key',
    }).status;

  it('defaults to building only', () => {
    expect(workflow).toMatch(/submit_to:\n(?: {8}.*\n| {10}.*\n)*? {8}default: none\n/);
  });

  it('uploads to internal testing without a rollout or harness confirmation', () => {
    expect(submit('internal')).toBe('upload --track internal --skip-build --file /out/app.aab');
  });

  it('uploads to production with the chosen rollout', () => {
    expect(submit('production')).toBe(
      'upload --track production --skip-build --file /out/app.aab --rollout 0.1 --confirm-not-harness'
    );
  });

  it('builds what it submits with the production EAS profile', () => {
    expect(workflow).toContain('EAS_BUILD_PROFILE: production');
  });

  it('refuses a production release outside main', () => {
    expect(check('production', 'refs/heads/dev')).toBe(1);
    expect(check('production', 'refs/heads/main')).toBe(0);
    expect(check('internal', 'refs/heads/dev')).toBe(0);
  });
});
