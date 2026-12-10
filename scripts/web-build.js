#!/usr/bin/env node
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
/* global Buffer, __dirname */
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const STAMP_PATH = path.join(ROOT, 'node_modules', '.cache', 'musclog', 'web-build.json');
const STAMP_VERSION = 1;
const BUILD_SCRIPT = 'build-android-web';
const ENV_FILES = ['.env', '.env.local', '.env.production', '.env.production.local'];

const MODES = {
  screenshot: { EXPO_PUBLIC_SCREENSHOT_MODE: '1' },
  production: {},
};

const IGNORED_PREFIXES = [
  '.agents/',
  '.claude/',
  '.codex/',
  '.github/',
  '.vscode/',
  '__mocks__/',
  'android/',
  'coach-context-model/',
  'docs/',
  'eslint-rules/',
  'examples/',
  'gameboy/',
  'infra/',
  'ios/',
  'screenshots/',
  'services/premium-worker/',
  'spikes/',
  'tests/',
  'tiny-decision-model/',
  'tools/',
  'training-data/',
];

const GENERATED_BY_BUILD = new Set([
  'public/data/exercises/v1.json',
  'public/schemas/workout-plan/v1.example.json',
  'public/schemas/workout-plan/v1.json',
  'public/llms.txt',
  'public/robots.txt',
  'public/sitemap.xml',
  'public/zxing_reader.wasm',
]);

function buildScriptsFrom(packageJson) {
  const command = packageJson.scripts?.[BUILD_SCRIPT] ?? '';
  return new Set([...command.matchAll(/node (scripts\/[\w.-]+\.js)/g)].map((match) => match[1]));
}

function isBuildInput(file, buildScripts) {
  if (IGNORED_PREFIXES.some((prefix) => file.startsWith(prefix))) {
    return false;
  }

  if (file.startsWith('scripts/')) {
    return buildScripts.has(file);
  }

  if (GENERATED_BY_BUILD.has(file)) {
    return false;
  }

  if (/(^|\/)__tests__\//.test(file) || /\.test\.[jt]sx?$/.test(file)) {
    return false;
  }

  return !/^[^/]+\.md$/.test(file);
}

function buildEnv(mode, env) {
  const merged = { ...env, ...MODES[mode] };
  return Object.keys(merged)
    .filter((key) => key.startsWith('EXPO_PUBLIC_'))
    .sort()
    .map((key) => [key, merged[key]]);
}

function fingerprintOf({ mode, files, env }) {
  const hash = crypto.createHash('sha256');
  hash.update(`musclog-web-build ${STAMP_VERSION}\nmode ${mode}\n`);
  for (const [key, value] of env) {
    hash.update(`env ${key}=${value}\n`);
  }

  for (const [file, blob] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    hash.update(`file ${file} ${blob}\n`);
  }

  return hash.digest('hex');
}

function decide(stamp, expected) {
  if (!stamp) {
    return { current: false, reason: 'there is no record of what dist/ was built from' };
  }

  if (stamp.version !== STAMP_VERSION) {
    return {
      current: false,
      reason: 'the build record was written by an older version of this script',
    };
  }

  if (!expected.distIndexSha) {
    return { current: false, reason: 'dist/ has no index.html' };
  }

  if (stamp.distIndexSha !== expected.distIndexSha) {
    return { current: false, reason: 'dist/ was replaced by another build since it was recorded' };
  }

  if (stamp.mode !== expected.mode) {
    return { current: false, reason: `dist/ is a ${stamp.mode} build, not a ${expected.mode} one` };
  }

  if (stamp.fingerprint !== expected.fingerprint) {
    return {
      current: false,
      reason: `sources changed since it was built from ${describeSource(stamp)}`,
    };
  }

  return { current: true };
}

function describeSource(stamp) {
  const commit = stamp.commit.slice(0, 9);
  if (!stamp.dirtyFiles) {
    return `commit ${commit}`;
  }

  return `commit ${commit} plus ${stamp.dirtyFiles} uncommitted file${stamp.dirtyFiles === 1 ? '' : 's'}`;
}

function describeStamp(stamp) {
  return `${stamp.mode} build of ${describeSource(stamp)} (${stamp.subject}), built ${stamp.builtAt} in ${Math.round(stamp.seconds)} s`;
}

const splitNul = (output) => output.split('\0').filter(Boolean);

function git(root, args) {
  return execFileSync('git', args, { cwd: root, maxBuffer: 512 * 1024 * 1024 }).toString();
}

// The same id git gives the content, so committing an edit does not look like a change.
function workTreeHash(root, file) {
  const full = path.join(root, file);
  const content = fs.lstatSync(full).isSymbolicLink()
    ? Buffer.from(fs.readlinkSync(full))
    : fs.readFileSync(full);
  return crypto.createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
}

function readSourceState(mode, env = process.env, root = ROOT) {
  const buildScripts = buildScriptsFrom(
    JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  );
  const isInput = (file) => isBuildInput(file, buildScripts);

  const indexed = new Map();
  for (const entry of splitNul(git(root, ['ls-files', '-s', '-z']))) {
    const tab = entry.indexOf('\t');
    indexed.set(entry.slice(tab + 1), entry.slice(0, tab).split(' ')[1]);
  }

  const deleted = new Set(splitNul(git(root, ['ls-files', '--deleted', '-z'])));
  const unstaged = splitNul(git(root, ['diff', '--name-only', '-z'])).filter(
    (file) => !deleted.has(file)
  );
  const untracked = splitNul(git(root, ['ls-files', '--others', '--exclude-standard', '-z']));
  const staged = splitNul(git(root, ['diff', '--cached', '--name-only', '-z']));

  const workTreeBlobs = new Map(
    [...unstaged, ...untracked].filter(isInput).map((file) => [file, workTreeHash(root, file)])
  );

  const files = new Map();
  for (const file of [...indexed.keys(), ...untracked]) {
    if (!deleted.has(file) && isInput(file)) {
      files.set(file, workTreeBlobs.get(file) ?? indexed.get(file));
    }
  }

  // Expo inlines EXPO_PUBLIC_* values from these, and git ignores them.
  for (const file of ENV_FILES) {
    if (fs.existsSync(path.join(root, file))) {
      files.set(file, workTreeHash(root, file));
    }
  }

  const dirtyFiles = new Set([...staged, ...unstaged, ...untracked, ...deleted].filter(isInput))
    .size;
  const [commit, subject] = git(root, ['log', '-1', '--format=%H%x00%s']).trim().split('\0');

  return {
    commit,
    subject,
    dirtyFiles,
    fingerprint: fingerprintOf({ mode, files: files.entries(), env: buildEnv(mode, env) }),
  };
}

function distIndexSha() {
  const index = path.join(DIST, 'index.html');
  if (!fs.existsSync(index)) {
    return null;
  }

  return crypto.createHash('sha256').update(fs.readFileSync(index)).digest('hex');
}

function readStamp() {
  try {
    return JSON.parse(fs.readFileSync(STAMP_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function inspect(mode) {
  const stamp = readStamp();
  const source = readSourceState(mode);
  const decision = decide(stamp, {
    mode,
    fingerprint: source.fingerprint,
    distIndexSha: distIndexSha(),
  });
  return { stamp, source, decision };
}

function build(mode) {
  const startedAt = Date.now();
  const source = readSourceState(mode);
  fs.rmSync(STAMP_PATH, { force: true });

  const result = spawnSync('npm', ['run', BUILD_SCRIPT], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...MODES[mode] },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  const stamp = {
    version: STAMP_VERSION,
    mode,
    fingerprint: source.fingerprint,
    commit: source.commit,
    subject: source.subject,
    dirtyFiles: source.dirtyFiles,
    builtAt: new Date().toISOString(),
    seconds: (Date.now() - startedAt) / 1000,
    distIndexSha: distIndexSha(),
  };
  fs.mkdirSync(path.dirname(STAMP_PATH), { recursive: true });
  fs.writeFileSync(STAMP_PATH, `${JSON.stringify(stamp, null, 2)}\n`);
  console.log(`[web-build] Recorded: ${describeStamp(stamp)}`);

  if (readSourceState(mode).fingerprint !== source.fingerprint) {
    console.warn(
      '[web-build] Sources changed while it was building, so the next run builds again.'
    );
  }
}

function parseArgs(argv) {
  const [command = 'status', ...rest] = argv;
  const option = (name) => rest.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
  const mode = option('mode') ?? 'screenshot';
  if (!(mode in MODES)) {
    throw new Error(`--mode must be one of ${Object.keys(MODES).join(', ')}, got "${mode}"`);
  }

  return { command, mode, force: rest.includes('--force'), port: Number(option('port') ?? 8081) };
}

function main() {
  const { command, mode, force, port } = parseArgs(process.argv.slice(2));

  if (command === 'ensure') {
    const { stamp, decision } = inspect(mode);
    if (decision.current && !force) {
      console.log(`[web-build] dist/ is current, not rebuilding: ${describeStamp(stamp)}`);
      return;
    }

    console.log(`[web-build] Building, because ${force ? '--force was given' : decision.reason}.`);
    build(mode);
    return;
  }

  if (command === 'status') {
    const { stamp, decision } = inspect(mode);
    console.log(stamp ? `dist/ holds: ${describeStamp(stamp)}` : 'dist/ has no build record.');
    console.log(decision.current ? 'It is current.' : `It is stale: ${decision.reason}.`);
    process.exit(decision.current ? 0 : 1);
  }

  if (command === 'serve') {
    const { createDistServer } = require('./dist-server');
    const { stamp, decision } = inspect(mode);
    if (!decision.current) {
      console.warn(`[web-build] Serving a stale dist/: ${decision.reason}.`);
    }

    createDistServer(DIST, { buildId: stamp?.fingerprint.slice(0, 12) }).listen(port, () => {
      console.log(
        `[web-build] Serving dist/ on http://localhost:${port} (${stamp ? describeStamp(stamp) : 'no build record'})`
      );
    });
    return;
  }

  throw new Error(`Unknown command "${command}". Use ensure, status or serve.`);
}

if (require.main === module) {
  main();
}

module.exports = {
  STAMP_VERSION,
  buildEnv,
  buildScriptsFrom,
  decide,
  describeSource,
  describeStamp,
  fingerprintOf,
  inspect,
  isBuildInput,
  readSourceState,
};
