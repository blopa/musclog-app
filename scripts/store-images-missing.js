#!/usr/bin/env node
/* eslint-disable no-undef */

// Generates only the store images that do not exist yet, for every language the Play and App Store
// listings carry. Nothing is uploaded.
//
//   npm run screenshots:store-missing -- --list         what would run, and nothing else
//   npm run screenshots:store-missing                   run it
//   npm run screenshots:store-missing -- --rerender es-ES,ru
//                                                       also render those languages' framed phone
//                                                       screenshots again (editor codes, as in the
//                                                       .osg.json designs)
//   --skip-build                                        capture from the existing dist/
//
// In order: raw captures that are missing (one web build, then Playwright), the iPad set copied into
// ios/appstore, the framed phone screenshots of both stores (one language per run, so a stopped run
// picks up where it left off) and the Play feature graphics.
const childProcess = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');

const { APP_STORE_LOCALES, PLAY_LOCALES } = require('./google-play-phone-screenshots');

const ROOT = path.join(__dirname, '..');
// The port tests/run-tests.js serves dist/ on. A second capture run would reuse the first one's
// server and lose it halfway, when the first run ends.
const SERVER_PORT = Number(process.env.MUSCLOG_TEST_PORT ?? 8081);

const PHONE_COUNT = 8;
const IPAD_COUNT = 4;

const CAPTURES = {
  playPhone: {
    script: 'screenshots:google-play-phone:capture',
    dir: path.join('screenshots', 'google-play', 'phone'),
    count: PHONE_COUNT,
  },
  iphone: {
    script: 'screenshots:app-store-iphone:capture',
    dir: path.join('screenshots', 'app-store-listing', 'iphone'),
    count: PHONE_COUNT,
  },
  ipad: {
    script: 'screenshots:app-store-ipad:run',
    dir: path.join('screenshots', 'app-store-listing', 'ipad'),
    count: IPAD_COUNT,
  },
};

function countPngs(dir) {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((name) => name.endsWith('.png')).length
    : 0;
}

/**
 * What `root` still lacks. Captures are listed by app locale (`ru-RU`), renders by the designs'
 * editor codes (`ru`). A render's captures are only needed when that language is being rendered; the
 * iPad set is the captures themselves, so a missing capture counts on its own.
 */
function missingWork(root = ROOT, rerender = []) {
  const has = (parts, count) => countPngs(path.join(root, ...parts)) >= count;
  const codes = Object.keys(PLAY_LOCALES);
  const lacksPlay = (code) =>
    !has(
      ['android', 'play', 'metadata', PLAY_LOCALES[code], 'images', 'phoneScreenshots'],
      PHONE_COUNT
    );
  const lacksIphone = (code) =>
    !has(['ios', 'appstore', 'screenshots', APP_STORE_LOCALES[code], 'iphone'], PHONE_COUNT);
  const renderPlay = codes.filter((code) => rerender.includes(code) || lacksPlay(code));
  const renderIphone = codes.filter((code) => rerender.includes(code) || lacksIphone(code));
  const lacksCapture = (kind, locale) => !has([CAPTURES[kind].dir, locale], CAPTURES[kind].count);
  const playLocales = (list) => list.map((code) => PLAY_LOCALES[code]);
  const ipadSync = codes.filter(
    (code) => !has(['ios', 'appstore', 'screenshots', APP_STORE_LOCALES[code], 'ipad'], IPAD_COUNT)
  );
  const captures = {
    playPhone: playLocales(renderPlay).filter((locale) => lacksCapture('playPhone', locale)),
    iphone: playLocales(renderIphone).filter((locale) => lacksCapture('iphone', locale)),
    ipad: playLocales(codes).filter((locale) => lacksCapture('ipad', locale)),
  };

  return {
    captures,
    // The sync copies every language, so it runs when any set is missing or was just recaptured.
    syncIpad: ipadSync.length > 0 || captures.ipad.length > 0,
    renderPlay,
    renderIphone,
    banners: Object.values(PLAY_LOCALES).filter(
      (locale) =>
        !fs.existsSync(
          path.join(root, 'android', 'play', 'metadata', locale, 'images', 'featureGraphic.png')
        )
    ),
  };
}

/** The npm runs that do `work`, in order: each is the argument list after `npm run`. */
function plannedSteps(work, { skipBuild = false } = {}) {
  const steps = [];
  const capturing = Object.entries(work.captures).filter(([, locales]) => locales.length > 0);
  if (capturing.length > 0 && !skipBuild) {
    steps.push(['screenshots:build']);
  }

  for (const [kind, locales] of capturing) {
    steps.push([CAPTURES[kind].script, '--', '-g', `screens in (${locales.join('|')})`]);
  }

  if (work.syncIpad) {
    steps.push(['screenshots:app-store-ipad:sync']);
  }

  for (const code of work.renderPlay) {
    steps.push(['screenshots:google-play-phone:render', '--', '--locales', code]);
  }

  for (const code of work.renderIphone) {
    steps.push(['screenshots:app-store-iphone:render', '--', '--locales', code]);
  }

  if (work.banners.length > 0) {
    steps.push(['generate-banners', '--', ...work.banners]);
    steps.push(['generate-banners:sync', '--', ...work.banners]);
  }

  return steps;
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: 'localhost' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

function fail(message) {
  console.error(`store-images-missing: ${message}`);
  process.exit(1);
}

async function main(args) {
  const at = args.indexOf('--rerender');
  const rerender = at >= 0 ? (args[at + 1] ?? '').split(',').filter(Boolean) : [];
  const unknown = rerender.filter((code) => !PLAY_LOCALES[code]);
  if (unknown.length > 0 || (at >= 0 && rerender.length === 0)) {
    fail(`--rerender takes any of ${Object.keys(PLAY_LOCALES).join(',')}`);
  }

  const work = missingWork(ROOT, rerender);
  const steps = plannedSteps(work, { skipBuild: args.includes('--skip-build') });
  if (steps.length === 0) {
    console.log('Nothing is missing.');
    return;
  }

  console.log('Steps:');
  for (const step of steps) {
    console.log(
      `  npm run ${step.map((part) => (/[ |()]/.test(part) ? `"${part}"` : part)).join(' ')}`
    );
  }

  if (args.includes('--list')) {
    return;
  }

  const captures = Object.values(work.captures).some((locales) => locales.length > 0);
  if (captures && (await portInUse(SERVER_PORT))) {
    fail(
      `something is already serving port ${SERVER_PORT} (another screenshot run or a dev server). Stop it, then run this again.`
    );
  }

  for (const [index, step] of steps.entries()) {
    console.log(`\n[${index + 1}/${steps.length}] npm run ${step.join(' ')}`);
    const result = childProcess.spawnSync(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      ['run', ...step],
      { cwd: ROOT, stdio: 'inherit' }
    );
    if (result.status !== 0) {
      fail(`step ${index + 1} failed. Run the same command again to continue from what is left.`);
    }
  }

  console.log(
    '\nDone. Look at the new images, then upload them (docs/GOOGLE_PLAY.md, docs/APP_STORE.md).'
  );
}

module.exports = { missingWork, plannedSteps };

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => fail(error.stack ?? error.message));
}
