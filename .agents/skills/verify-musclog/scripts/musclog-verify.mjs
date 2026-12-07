#!/usr/bin/env node
// Drives the exported web build of Musclog headlessly and reads its local database.
// State, browser profile and evidence live in test-results/verify-musclog/ (git-ignored).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const STATE_DIR = path.join(ROOT, 'test-results', 'verify-musclog');
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const PROFILE_DIR = path.join(STATE_DIR, 'profile');
const EVIDENCE_DIR = path.join(STATE_DIR, 'evidence');
const DEFAULT_PORT = 8765;
const DEFAULT_DIST = 'dist';
const LOKI_AUTOSAVE_MS = 1500;
const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
};
const FRESHNESS_PATHS = ['app', 'components', 'hooks', 'services', 'utils', 'database', 'constants', 'context', 'lang', 'data'];

const require = createRequire(import.meta.url);

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function probe(port, route = '/app') {
  return new Promise((resolve) => {
    http
      .get({ host: '127.0.0.1', port, path: route, timeout: 3000 }, (response) => {
        response.resume();
        resolve(response.statusCode);
      })
      .on('error', () => resolve(0))
      .on('timeout', function onTimeout() {
        this.destroy();
        resolve(0);
      });
  });
}

function parseFlags(argv) {
  const flags = {};
  const rest = [];
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg.startsWith('--')) {
      const next = argv[index + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[arg.slice(2)] = next;
        index += 1;
      } else {
        flags[arg.slice(2)] = true;
      }
    } else {
      rest.push(arg);
    }
  }

  return { flags, rest };
}

function serveForever(port, distDir) {
  const dist = path.resolve(distDir);
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, `http://127.0.0.1:${port}`);
    const target = path.join(dist, decodeURIComponent(url.pathname));
    const withinDist = target === dist || target.startsWith(`${dist}${path.sep}`);
    const exported = [`${target}.html`, path.join(target, 'index.html')].find(
      (candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile()
    );
    const file = !withinDist
      ? null
      : fs.existsSync(target) && fs.statSync(target).isFile()
        ? target
        : (exported ?? path.join(dist, 'index.html'));
    if (!file || !fs.existsSync(file)) {
      response.writeHead(404);
      response.end('Not Found');
      return;
    }

    response.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  server.listen(port, '127.0.0.1');
}

async function serve({ port, dist }) {
  const state = readState();
  if (state && alive(state.pid) && (await probe(state.port)) === 200) {
    console.log(`already serving ${state.dist} at http://127.0.0.1:${state.port}/app (pid ${state.pid})`);
    return 0;
  }

  if (!fs.existsSync(path.join(ROOT, dist, 'index.html'))) {
    console.error(`no web export at ${dist}/index.html; build one with: npm run screenshots:build`);
    return 1;
  }

  if ((await probe(port)) !== 0) {
    console.error(`port ${port} already answers and this tool did not start it; pick another with --port`);
    return 1;
  }

  fs.mkdirSync(STATE_DIR, { recursive: true });
  const log = fs.openSync(path.join(STATE_DIR, 'serve.log'), 'a');
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '_serve', String(port), path.join(ROOT, dist)], {
    detached: true,
    stdio: ['ignore', log, log],
  });
  child.unref();
  for (let attempt = 0; attempt < 30; attempt++) {
    if ((await probe(port)) === 200) {
      fs.writeFileSync(STATE_FILE, JSON.stringify({ pid: child.pid, port, dist, startedAt: new Date().toISOString() }));
      console.log(`serving ${dist} at http://127.0.0.1:${port}/app (pid ${child.pid})`);
      return 0;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.error('the server did not become ready; see test-results/verify-musclog/serve.log');
  return 1;
}

function stop() {
  const state = readState();
  if (state && alive(state.pid)) {
    process.kill(state.pid);
    console.log(`stopped pid ${state.pid}`);
  } else {
    console.log('nothing of ours is running');
  }

  fs.rmSync(STATE_FILE, { force: true });
  return 0;
}

function reset() {
  fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
  console.log('removed the browser profile (all app data in it); evidence kept');
  return 0;
}

function newestSourceCommit() {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%ct', '--', ...FRESHNESS_PATHS], { cwd: ROOT, encoding: 'utf8' });
    return Number(out.trim()) * 1000;
  } catch {
    return 0;
  }
}

async function doctor({ dist }) {
  let failed = false;
  const say = (level, text) => {
    failed ||= level === 'FAIL';
    console.log(`${level.padEnd(4)} ${text}`);
  };
  const index = path.join(ROOT, dist, 'index.html');
  if (fs.existsSync(index)) {
    const built = fs.statSync(index).mtimeMs;
    const commit = newestSourceCommit();
    say(built >= commit ? 'OK' : 'WARN', `${dist}/ built ${new Date(built).toISOString()}; newest app-source commit ${commit ? new Date(commit).toISOString() : 'unknown'}${built >= commit ? '' : ' (STALE: rebuild with npm run screenshots:build before judging recent changes)'}`);
    say(fs.existsSync(path.join(ROOT, dist, 'app', 'test', 'modals.html')) ? 'OK' : 'WARN', 'fixture routes (/app/test/*) present in the export');
  } else {
    say('FAIL', `no web export at ${dist}/index.html (npm run screenshots:build)`);
  }

  const state = readState();
  if (state && alive(state.pid)) {
    const status = await probe(state.port);
    say(status === 200 ? 'OK' : 'FAIL', `our server pid ${state.pid} on port ${state.port} answers ${status}`);
  } else {
    say('WARN', 'no server of ours is running (run: serve)');
  }

  try {
    const { chromium } = require('playwright-core');
    const executable = process.env.MUSCLOG_CHROMIUM_PATH || chromium.executablePath();
    say(fs.existsSync(executable) ? 'OK' : 'FAIL', `browser ${executable}`);
  } catch (error) {
    say('FAIL', `playwright-core is not installed (${error.message})`);
  }

  say(fs.existsSync(PROFILE_DIR) ? 'OK' : 'WARN', fs.existsSync(PROFILE_DIR) ? 'browser profile exists (data persists between commands)' : 'no browser profile yet (first command creates it; run: seed)');
  return failed ? 1 : 0;
}

export async function withApp(task, options = {}) {
  const state = readState();
  const port = options.port ?? state?.port ?? DEFAULT_PORT;
  if ((await probe(port)) !== 200) {
    throw new Error(`nothing serves the app on port ${port}; run: serve`);
  }

  const { chromium } = require('playwright-core');
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: !options.headed,
    executablePath: process.env.MUSCLOG_CHROMIUM_PATH || undefined,
    viewport: options.viewport ?? { width: 390, height: 844 },
    locale: options.locale ?? 'en-US',
    reducedMotion: 'reduce',
  });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    const baseUrl = `http://127.0.0.1:${port}`;
    const app = {
      page,
      context,
      baseUrl,
      appUrl: `${baseUrl}/app`,
      evidenceDir: EVIDENCE_DIR,
      async goto(route) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => undefined);
      },
      async rows(table) {
        await page.waitForTimeout(LOKI_AUTOSAVE_MS);
        return readRows(page, table);
      },
      async shot(name) {
        const file = path.isAbsolute(name) ? name : path.join(EVIDENCE_DIR, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file });
        return file;
      },
    };
    return await task(app);
  } finally {
    await context.close();
  }
}

async function readRows(page, table) {
  const entries = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('loki.db');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      if (!db.objectStoreNames.contains('LokiIncrementalData')) {
        return [];
      }

      return await new Promise((resolve, reject) => {
        const request = db.transaction('LokiIncrementalData').objectStore('LokiIncrementalData').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  });
  return entries
    .filter((entry) => entry.key.startsWith(`${table}.chunk.`))
    .flatMap((entry) => JSON.parse(entry.value))
    .filter((row) => row._status !== 'deleted' && row.deleted_at == null);
}

async function seed(options) {
  return withApp(async (app) => {
    await app.page.goto(`${app.appUrl}/onboarding/landing?demoModeEnabled=true`, { timeout: 60000 });
    await app.page.waitForURL(/\/app\/?$/, { timeout: 120000 });
    await app.page.waitForTimeout(2000);
    const logs = await app.rows('nutrition_logs');
    const metrics = await app.rows('user_metrics');
    console.log(`seeded demo data: ${logs.length} nutrition logs, ${metrics.length} metrics; now at ${app.page.url()}`);
    return 0;
  }, options);
}

async function shot(route, name, options) {
  return withApp(async (app) => {
    await app.goto(route);
    await app.page.waitForTimeout(1000);
    console.log(await app.shot(name ?? `${route.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'}.png`));
    return 0;
  }, options);
}

async function printRows(table, options) {
  return withApp(async (app) => {
    await app.goto('/app');
    console.log(JSON.stringify(await app.rows(table), null, 2));
    return 0;
  }, options);
}

async function runScript(file, options) {
  const task = (await import(pathToFileURL(path.resolve(file)).href)).default;
  return withApp(async (app) => (await task(app)) ?? 0, options);
}

const HELP = `musclog-verify: drive the exported web build of Musclog and read its local database.

  doctor [--dist dist]            is this setup worth driving? (read-only)
  serve  [--port N] [--dist dist] serve the export on 127.0.0.1 (default ${DEFAULT_PORT}), detached
  stop                            stop the server this tool started
  seed                            load the demo data and land on Home (the readiness gate)
  shot <route> [name.png]         open a route (e.g. /app/notes) and save a screenshot
  rows <table>                    print the live rows of a database table (e.g. notes)
  run <script.mjs>                run a script whose default export is async (app) => {...}
  reset                           delete the browser profile (and with it all app data)

Flags: --headed (show the browser), --port N. Evidence: test-results/verify-musclog/evidence/.
App data lives in the browser profile and survives between commands; reset clears it.
A script gets { page, context, baseUrl, appUrl, evidenceDir, goto(route), rows(table), shot(name) }.`;

async function main() {
  const [command, ...tail] = process.argv.slice(2);
  const { flags, rest } = parseFlags(tail);
  const port = Number(flags.port ?? DEFAULT_PORT);
  const dist = typeof flags.dist === 'string' ? flags.dist : DEFAULT_DIST;
  const options = { headed: Boolean(flags.headed), port: flags.port ? port : undefined };
  const commands = {
    doctor: () => doctor({ dist }),
    serve: () => serve({ port, dist }),
    stop: async () => stop(),
    reset: async () => reset(),
    seed: () => seed(options),
    shot: () => shot(rest[0] ?? '/app', rest[1], options),
    rows: () => printRows(rest[0], options),
    run: () => runScript(rest[0], options),
    _serve: async () => {
      serveForever(Number(tail[0]), tail[1]);
      return new Promise(() => undefined);
    },
  };
  if (!command || !commands[command]) {
    console.log(HELP);
    return command ? 2 : 0;
  }

  return commands[command]();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code ?? 0),
    (error) => {
      console.error(error.message);
      process.exit(1);
    }
  );
}
