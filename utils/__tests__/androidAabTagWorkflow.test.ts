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
  it('tags only from main, after the build, in the one job that can write', () => {
    expect(tagJob).toContain('needs: build');
    expect(tagJob).toContain("if: github.ref == 'refs/heads/main'");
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
