#!/usr/bin/env node
const { spawn } = require('child_process');
const http = require('http');
/* global __dirname */
const fs = require('fs');
const path = require('path');

const { BASE_PATH, BUILD_HEADER, createDistServer } = require('../scripts/dist-server');
const { describeStamp, inspect } = require('../scripts/web-build');

const PORT = Number(process.env.MUSCLOG_TEST_PORT ?? 8081);
const DIST_PATH = path.join(__dirname, '..', 'dist');

function probeServer() {
  return new Promise((resolve) => {
    http
      .get(`http://localhost:${PORT}${BASE_PATH}/`, (res) => {
        res.resume();
        resolve({ up: res.statusCode === 200, staticBuild: BUILD_HEADER in res.headers });
      })
      .on('error', () => {
        resolve({ up: false, staticBuild: false });
      });
  });
}

function runPlaywright() {
  return new Promise((resolve, reject) => {
    const args = process.argv.slice(2);
    console.log(`Running: npx playwright test ${args.join(' ')}`);

    const pw = spawn('npx', ['playwright', 'test', ...args], {
      stdio: 'inherit',
      shell: false,
    });

    pw.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Playwright exited with code ${code}`));
      }
    });
  });
}

function reportBuild() {
  try {
    const { stamp, decision } = inspect(process.env.MUSCLOG_WEB_BUILD_MODE ?? 'screenshot');
    console.log(stamp ? `dist/ holds: ${describeStamp(stamp)}` : 'dist/ has no build record.');
    if (!decision.current) {
      console.warn(`Warning: dist/ is stale (${decision.reason}). Run npm run screenshots:build.`);
    }

    return stamp?.fingerprint.slice(0, 12);
  } catch (error) {
    console.warn(`Could not read the build record: ${error.message}`);
    return undefined;
  }
}

async function run() {
  const existing = await probeServer();

  if (existing.up) {
    console.log(`Server already running on port ${PORT}, reusing it.`);
    if (!existing.staticBuild) {
      console.warn(
        `Warning: port ${PORT} is not served by the static dist/ server (a dev server?). ` +
          'Runs against a dev server are much slower; stop it or set MUSCLOG_TEST_PORT.'
      );
    }

    try {
      await runPlaywright();
    } catch (e) {
      console.error('Tests failed:', e.message);
      process.exit(1);
    }

    return;
  }

  const distIndex = path.join(DIST_PATH, 'index.html');
  if (!fs.existsSync(distIndex)) {
    console.error(`No built app found at ${distIndex}.\nMake sure you have run the build command.`);
    process.exit(1);
  }

  const server = createDistServer(DIST_PATH, { buildId: reportBuild() });
  console.log('Starting built-in Node server...');
  server.listen(PORT, async () => {
    console.log(`Server listening on port ${PORT} at ${BASE_PATH}`);

    let retries = 0;
    while (retries < 20) {
      if ((await probeServer()).up) {
        break;
      }

      await new Promise((r) => setTimeout(r, 1000));
      retries++;
    }

    if (retries === 20) {
      console.error('Server failed to start');
      process.exit(1);
    }

    console.log('Server is up. Running Playwright tests...');
    try {
      await runPlaywright();
    } catch (e) {
      console.error('Tests failed:', e.message);
      process.exit(1);
    } finally {
      console.log('Shutting down server...');
      server.close();
    }
  });
}

run();
