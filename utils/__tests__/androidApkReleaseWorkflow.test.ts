import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const workflow = read('.github/workflows/release-android-apk.yml');

function job(name: string): string {
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n'));
  const match = jobs.match(new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  \\w+:\\n|$)`));
  if (!match) {
    throw new Error(`No job named ${name}`);
  }

  return match[1];
}

function script(stepName: string): string {
  const step = workflow.split(`- name: ${stepName}\n`)[1]?.split('\n      - name: ')[0];
  const block = step?.split(/^\s+run: \|\n/m)[1];
  if (!block) {
    throw new Error(`No script in step ${stepName}`);
  }

  const lines = block.split('\n');
  const end = lines.findIndex((line) => line.trim() !== '' && !line.startsWith('          '));

  return lines
    .slice(0, end === -1 ? undefined : end)
    .map((line) => line.slice(10))
    .join('\n');
}

let sandbox: string;

beforeEach(() => {
  sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'apk-release-'));
});

afterEach(() => {
  fs.rmSync(sandbox, { recursive: true, force: true });
});

// GitHub runs a `run` step with `bash -e`.
function runScript(source: string, cwd: string, env: Record<string, string>) {
  return spawnSync('bash', ['-e', '-c', source], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

describe('release-android-apk workflow', () => {
  it('only runs by hand, and only on main', () => {
    expect(workflow).toContain('\non:\n  workflow_dispatch:\n\npermissions:');
    expect(job('version')).toContain("if: github.ref != 'refs/heads/main'");
  });

  describe('looking for the tag', () => {
    let clone: string;

    const git = (cwd: string, ...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
        cwd,
        env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
        stdio: 'pipe',
      });

    beforeEach(() => {
      const remote = path.join(sandbox, 'remote');
      clone = path.join(sandbox, 'clone');
      fs.mkdirSync(remote);
      fs.mkdirSync(clone);
      git(remote, 'init', '-q');
      git(remote, 'commit', '-q', '--allow-empty', '-m', 'one');
      git(remote, 'tag', '2.18.10');
      git(clone, 'init', '-q');
      git(clone, 'remote', 'add', 'origin', remote);
    });

    const lookFor = (version: string, apiResponse = 'HTTP/2 404 Not Found') => {
      const bin = path.join(sandbox, 'bin');
      fs.mkdirSync(bin, { recursive: true });
      fs.writeFileSync(path.join(bin, 'gh'), '#!/bin/sh\nprintf \'%s\\n\' "$MOCK_GH_RESPONSE"\n', {
        mode: 0o755,
      });
      const output = path.join(sandbox, 'output');
      const result = runScript(script("Look for the version's tag"), clone, {
        VERSION: version,
        GITHUB_OUTPUT: output,
        GH_TOKEN: 'test-token',
        GH_REPO: 'owner/repo',
        MOCK_GH_RESPONSE: apiResponse,
        PATH: `${bin}:${process.env.PATH}`,
      });

      return {
        status: result.status,
        output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8').trim() : '',
      };
    };

    it('skips the build when the tag already has a release', () => {
      expect(lookFor('2.18.10', 'HTTP/2 200 OK')).toEqual({
        status: 0,
        output: 'tag_exists=true\nrelease_exists=true',
      });
    });

    it('builds when the tag exists but has no release', () => {
      expect(lookFor('2.18.10')).toEqual({
        status: 0,
        output: 'tag_exists=true\nrelease_exists=false',
      });
    });

    it('goes on for an untagged version, even one that is a prefix of a tag', () => {
      expect(lookFor('2.18.1')).toEqual({
        status: 0,
        output: 'tag_exists=false\nrelease_exists=false',
      });
    });

    it('fails, rather than building, when the tags cannot be listed', () => {
      git(clone, 'remote', 'set-url', 'origin', path.join(sandbox, 'missing'));

      const { status, output } = lookFor('2.18.10');

      expect(status).not.toBe(0);
      expect(output).toBe('');
    });

    it('fails, rather than assuming no release, when the release lookup fails', () => {
      const { status, output } = lookFor('2.18.10', 'HTTP/2 500 Internal Server Error');

      expect(status).not.toBe(0);
      expect(output).toBe('');
    });
  });

  it('builds the APK profile only when no release exists', () => {
    expect(job('build')).toContain("if: needs.version.outputs.release_exists != 'true'");
    expect(job('build')).toContain('--profile production-apk');
    expect(JSON.parse(read('eas.json')).build['production-apk'].android.buildType).toBe('apk');
  });

  it('builds an existing tag as tagged, and checks the version it got', () => {
    expect(job('build')).toContain("format('refs/tags/{0}', needs.version.outputs.version)");
    expect(job('build')).toContain('Check the checkout matches the version');
  });

  describe('publishing the release', () => {
    const version = '2.18.10';
    let repo: string;
    let builtSha: string;
    let dispatchSha: string;

    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
        cwd: repo,
        env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
        stdio: 'pipe',
        encoding: 'utf8',
      }).trim();

    beforeEach(() => {
      repo = path.join(sandbox, 'owner/repo.git');
      fs.mkdirSync(repo, { recursive: true });
      git('init', '-q');
      git('commit', '-q', '--allow-empty', '-m', 'built');
      builtSha = git('rev-parse', 'HEAD');
      git('commit', '-q', '--allow-empty', '-m', 'dispatch');
      dispatchSha = git('rev-parse', 'HEAD');
    });

    const publish = (
      apiResponse = 'HTTP/2 404 Not Found',
      tagExistedAtStart = 'true',
      overrides: Record<string, string> = {}
    ) => {
      const bin = path.join(sandbox, 'bin');
      fs.mkdirSync(bin, { recursive: true });
      fs.writeFileSync(
        path.join(bin, 'gh'),
        `#!/bin/sh
if [ "$1" = "api" ]; then
  endpoint="$2"
  if [ "$endpoint" = "--include" ]; then endpoint="$3"; fi
  case "$endpoint" in
    */releases/tags/*) printf '%s\\n' "$MOCK_GH_RESPONSE" ;;
    */releases/generate-notes) printf '%s\\n' "$*" >> "$GH_CALLS"; printf 'Generated notes\\n' ;;
  esac
elif [ "$1" = "release" ] && [ "$2" = "create" ]; then
  printf '%s\\n' "$*" >> "$GH_CALLS"
fi
`,
        { mode: 0o755 }
      );
      const apk = 'musclog-2.18.10-123.apk';
      fs.writeFileSync(path.join(sandbox, apk), '');
      const calls = path.join(sandbox, 'gh-calls');
      const result = runScript(script('Create the tag and the release'), sandbox, {
        APK: apk,
        BUILD_NUMBER: '1',
        BUILT_SHA: builtSha,
        GH_CALLS: calls,
        GH_REPO: 'owner/repo',
        GH_TOKEN: 'test-token',
        GITHUB_SERVER_URL: sandbox,
        GITHUB_SHA: dispatchSha,
        MOCK_GH_RESPONSE: apiResponse,
        TAG_EXISTED_AT_START: tagExistedAtStart,
        VERSION: version,
        VERSION_CODE: '123',
        PATH: `${bin}:${process.env.PATH}`,
        ...overrides,
      });

      const commands = fs.existsSync(calls)
        ? fs.readFileSync(calls, 'utf8').trim().split('\n')
        : [];
      return {
        status: result.status,
        stdout: result.stdout,
        notes: commands.find((command) => command.startsWith('api ')),
        release: commands.find((command) => command.startsWith('release create ')),
      };
    };

    it.each(['lightweight', 'annotated'])(
      'verifies and reuses an existing %s tag without passing the newer dispatch commit',
      (type) => {
        if (type === 'annotated') {
          git('tag', '-a', version, '-m', version, builtSha);
        } else {
          git('tag', version, builtSha);
        }

        const result = publish();

        expect(result.status).toBe(0);
        expect(result.notes).toContain(`target_commitish=${builtSha}`);
        expect(result.release).toContain(
          'release create 2.18.10 musclog-2.18.10-123.apk --verify-tag'
        );
        expect(result.release).not.toContain('--target');
        expect(result.release).not.toContain(dispatchSha);
      }
    );

    it('targets the built commit only when the tag is new', () => {
      git('tag', `${version}0`, dispatchSha);
      const result = publish(undefined, 'false', { BUILT_SHA: dispatchSha });

      expect(result.status).toBe(0);
      expect(result.release).toContain(`--target ${dispatchSha}`);
      expect(result.release).not.toContain('--verify-tag');
    });

    it('uses the existing tag path if a matching tag appeared during the build', () => {
      git('tag', version, builtSha);
      expect(publish(undefined, 'false').release).toContain('--verify-tag');
    });

    it.each(['true', 'false'])(
      'refuses a tag that points at another commit (existed: %s)',
      (existed) => {
        git('tag', version, dispatchSha);
        const result = publish(undefined, existed);

        expect(result.status).not.toBe(0);
        expect(result.stdout).toContain('Refusing to publish');
        expect(result.release).toBeUndefined();
      }
    );

    it('does not recreate a tag that disappeared', () => {
      const result = publish();

      expect(result.status).not.toBe(0);
      expect(result.stdout).toContain('Refusing to recreate');
      expect(result.release).toBeUndefined();
    });

    it('fails closed on a tag lookup error', () => {
      const result = publish(undefined, 'false', { GH_REPO: 'owner/missing' });

      expect(result.status).not.toBe(0);
      expect(result.stdout).toContain('Could not verify tag');
      expect(result.release).toBeUndefined();
    });

    it('does not create a duplicate release if one appeared during the build', () => {
      const result = publish('HTTP/2 200 OK');

      expect(result.status).toBe(0);
      expect(result.release).toBeUndefined();
    });
  });

  describe('signature check', () => {
    const check = (signerLine: string) => {
      const tools = path.join(sandbox, 'sdk/build-tools/37.0.0');
      fs.mkdirSync(tools, { recursive: true });
      fs.writeFileSync(path.join(tools, 'apksigner'), `#!/bin/sh\necho '${signerLine}'\n`, {
        mode: 0o755,
      });
      fs.mkdirSync(path.join(sandbox, 'out'), { recursive: true });
      fs.writeFileSync(path.join(sandbox, 'out/app.apk'), '');

      return runScript(script('Check the APK is release-signed'), sandbox, {
        ANDROID_HOME: path.join(sandbox, 'sdk'),
        RUNNER_TEMP: sandbox,
        APK: 'app.apk',
      }).status;
    };

    it.each([
      'Signer #1 certificate DN: CN=Musclog, O=Jubinganga',
      'V2 Signer: certificate DN: CN=Musclog, O=Jubinganga',
    ])('accepts a release key (%s)', (line) => {
      expect(check(line)).toBe(0);
    });

    it.each([
      'Signer #1 certificate DN: C=US, O=Android, CN=Android Debug',
      'V2 Signer: certificate DN: CN=Android Debug, OU=Android, O=Unknown',
      'Verified using v2 scheme: false',
    ])('refuses a debug key or no signer (%s)', (line) => {
      expect(check(line)).not.toBe(0);
    });
  });

  it('publishes against an existing tag without trying to recreate it', () => {
    expect(workflow.match(/contents: write/g)).toHaveLength(1);
    expect(job('release')).toContain('contents: write');
    expect(job('release')).toContain('needs: [version, build]');
    expect(job('build')).toContain('built_sha: ${{ steps.checkout.outputs.commit }}');
    expect(job('release')).toContain('BUILT_SHA: ${{ needs.build.outputs.built_sha }}');
    expect(script('Create the tag and the release')).toContain('release_target=(--verify-tag)');
    expect(`${job('version')}${job('build')}`).not.toMatch(
      /git tag |git push|gh release create|git\/refs/
    );
  });
});
