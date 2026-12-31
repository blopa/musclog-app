#!/usr/bin/env node
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const NEVER_REACHES_WEB_BUILD = [
  /^docs\//,
  /^[^/]+\.md$/,
  /^\.(agents|claude|codex)\//,
  /^\.github\/(?!workflows\/pr-checks\.yml$)/,
  /^(android|ios)\//,
  /^(services\/premium-worker|services\/cloud-worker|infra|gameboy|tiny-decision-model|coach-context-model|spikes)\//,
  /(^|\/)__tests__\//,
  /^__mocks__\//,
  /^jest\.(config|setup|setup\.jsdom)\.js$/,
  /^eslint\.config\.js$/,
  /^eslint-rules\//,
];

function isIgnorable(file) {
  return !file.startsWith('app/') && NEVER_REACHES_WEB_BUILD.some((pattern) => pattern.test(file));
}

function firstRelevantFile(files) {
  return files.find((file) => !isIgnorable(file));
}

function affectsWebBuild(files) {
  return files.length === 0 || firstRelevantFile(files) !== undefined;
}

function decide({ eventName, baseSha, readChangedFiles }) {
  if (eventName !== 'pull_request') {
    return { web: true, reason: `a ${eventName || 'manual'} run always builds the web export` };
  }

  if (!baseSha) {
    return { web: true, reason: 'the pull request has no base commit to compare with' };
  }

  let files;
  try {
    files = readChangedFiles(baseSha);
  } catch (error) {
    return { web: true, reason: `the diff could not be read (${error.message.split('\n')[0]})` };
  }

  const relevant = firstRelevantFile(files);
  if (files.length === 0) {
    return {
      web: true,
      reason: 'the diff is empty, so nothing proves the web build is unaffected',
    };
  }

  return relevant === undefined
    ? { web: false, reason: `none of the ${files.length} changed files reach the web build` }
    : { web: true, reason: `${relevant} reaches the web build (${files.length} files changed)` };
}

function readChangedFiles(baseSha) {
  return execFileSync('git', ['diff', '--name-only', '-z', baseSha, 'HEAD'], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  })
    .split('\0')
    .filter(Boolean);
}

function main() {
  const { web, reason } = decide({
    eventName: process.env.EVENT_NAME,
    baseSha: process.env.BASE_SHA,
    readChangedFiles,
  });

  console.log(`web=${web}: ${reason}`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `web=${web}\n`);
  }
}

if (require.main === module) {
  main();
}

module.exports = { affectsWebBuild, decide, isIgnorable, readChangedFiles };
