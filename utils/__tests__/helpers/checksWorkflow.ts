import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');

const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

interface ChecksWorkflow {
  workflow: string;
  packageDir: string;
  infraDir: string;
  deployScript: string;
  shellchecked: string[];
  triggerPaths: string[];
  forbidden: [string, RegExp][];
}

export function readWorkflowCode(workflow: string): string {
  return read(workflow)
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .map((line) => line.replace(/\s+#\s.*$/, ''))
    .join('\n');
}

export function scriptInvocations(code: string, script: string): string[] {
  const pattern = new RegExp(`${path.basename(script).replace('.', '\\.')}\\s+\\S+`);

  return code.split('\n').filter((line) => pattern.test(line) && /run:\s+scripts\//.test(line));
}

export function itKeepsChecksOnly({
  workflow,
  packageDir,
  infraDir,
  deployScript,
  shellchecked,
  triggerPaths,
  forbidden,
}: ChecksWorkflow): void {
  const code = readWorkflowCode(workflow);
  const scriptName = path.basename(deployScript);
  const withoutScriptName = code.split(scriptName).join('');

  it.each<[string, RegExp]>([
    ['apply', /apply/i],
    ['deploy', /deploy/i],
    ['a secrets context', /secrets\./i],
    ['Cloudflare', /CLOUDFLARE/i],
    ['pull_request_target', /pull_request_target/],
    ...forbidden,
  ])('never mentions %s', (_name, pattern) => {
    expect(withoutScriptName).not.toMatch(pattern);
  });

  it(`runs ${deployScript} only as a dry run`, () => {
    const invocations = scriptInvocations(code, deployScript);

    expect(invocations.length).toBeGreaterThanOrEqual(2);
    expect(invocations.every((line) => line.includes('--dry-run'))).toBe(true);
    expect(invocations.some((line) => line.includes(' staging '))).toBe(true);
    expect(invocations.some((line) => line.includes(' production '))).toBe(true);
  });

  it('shellchecks its scripts at warning severity', () => {
    expect(code).toContain(`shellcheck --severity=warning ${shellchecked.join(' ')}`);
  });

  it('pins every action by a full commit SHA', () => {
    const uses = [...code.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)/gm)].map((match) => match[1]);

    expect(uses.length).toBeGreaterThan(0);
    for (const ref of uses) {
      expect(ref).toMatch(/^[\w.-]+\/[\w.-]+(\/[\w./-]+)?@[0-9a-f]{40}$/);
    }
  });

  it('is read-only and cancels superseded runs', () => {
    expect(code).toMatch(/^permissions:\n {2}contents: read\n/m);
    expect(code.match(/permissions:/g)).toHaveLength(1);
    expect(code).toMatch(/^concurrency:[\s\S]*?cancel-in-progress: true/m);
    expect(code).toContain('persist-credentials: false');
  });

  it('runs on the files its Worker owns or bundles', () => {
    for (const trigger of ['pull_request:', 'push:']) {
      expect(code).toContain(trigger);
    }
    for (const filePath of [...triggerPaths, workflow]) {
      expect(code.split(`'${filePath}'`)).toHaveLength(3);
    }
  });

  it('runs the worker checks and the OpenTofu checks without a backend', () => {
    for (const command of [
      `npm --prefix ${packageDir} ci`,
      `npm --prefix ${packageDir} test`,
      `npm --prefix ${packageDir} run typecheck`,
      `tofu -chdir=${infraDir} init -backend=false`,
      `tofu -chdir=${infraDir} fmt -check`,
      `tofu -chdir=${infraDir} validate`,
    ]) {
      expect(code).toContain(command);
    }
  });

  it('uses the Node version eas.json pins', () => {
    const { build } = JSON.parse(read('eas.json')) as { build: Record<string, { node?: string }> };
    const easNode = build.base.node;
    const versions = [...code.matchAll(/node-version:\s*'?([\w.]+)'?/g)].map((match) => match[1]);

    expect(easNode).toMatch(/^\d+\.\d+\.\d+$/);
    expect(versions.length).toBeGreaterThan(0);
    for (const version of versions) {
      expect(version).toBe(easNode);
    }
  });

  it(`uses an OpenTofu version ${infraDir} accepts`, () => {
    const required = read(`${infraDir}/versions.tf`).match(
      /required_version\s*=\s*"~>\s*(\d+)\.(\d+)"/
    );
    const versions = [...code.matchAll(/tofu_version:\s*'?([\w.]+)'?/g)].map((match) => match[1]);

    expect(required).not.toBeNull();
    expect(versions.length).toBeGreaterThan(0);
    for (const version of versions) {
      const [major, minor] = version.split('.').map(Number);
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(major).toBe(Number(required![1]));
      expect(minor).toBeGreaterThanOrEqual(Number(required![2]));
    }
  });
}
