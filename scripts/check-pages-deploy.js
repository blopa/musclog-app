#!/usr/bin/env node
/* eslint-disable no-undef */

const fs = require('node:fs');
const path = require('node:path');

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILE_COUNT = 20000;
const REQUIRED_FILES = [
  'index.html',
  '404.html',
  '_headers',
  '.well-known/assetlinks.json',
  '.well-known/apple-app-site-association',
];

function listFiles(directory, prefix = '') {
  const files = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(entryPath, relative));
    } else if (entry.isFile()) {
      files.push({ path: relative, size: fs.statSync(entryPath).size });
    }
  }

  return files;
}

const SKIPPED_ANYWHERE = new Set(['node_modules', '.git', '.DS_Store']);
const SKIPPED_AT_TOP = new Set([
  'functions',
  '.wrangler',
  '_worker.js',
  '_redirects',
  '_routes.json',
]);

function isSkippedByWrangler(filePath) {
  const segments = filePath.split('/');

  return (
    segments.some((segment) => SKIPPED_ANYWHERE.has(segment)) || SKIPPED_AT_TOP.has(segments[0])
  );
}

function describeBytes(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function deployProblems(files) {
  const problems = [];
  const paths = new Set(files.map((file) => file.path));
  const oversized = files.filter((file) => file.size > MAX_FILE_BYTES);

  if (files.length > MAX_FILE_COUNT) {
    problems.push(
      `${files.length} files, Cloudflare Pages allows ${MAX_FILE_COUNT} on the free plan`
    );
  }

  for (const file of oversized.slice(0, 5)) {
    problems.push(
      `${file.path} is ${describeBytes(file.size)}, Cloudflare Pages allows ${describeBytes(MAX_FILE_BYTES)} per file`
    );
  }

  if (oversized.length > 5) {
    problems.push(`${oversized.length - 5} more files are over the per-file limit`);
  }

  const skipped = files.filter((file) => isSkippedByWrangler(file.path));
  for (const file of skipped.slice(0, 5)) {
    problems.push(
      `${file.path} is never uploaded by wrangler pages deploy (it skips node_modules, .git, .DS_Store, .wrangler, functions, _worker.js, _redirects and _routes.json), so the site would answer 404 for it`
    );
  }

  if (skipped.length > 5) {
    problems.push(`${skipped.length - 5} more files would not be uploaded`);
  }

  for (const required of REQUIRED_FILES) {
    if (!paths.has(required)) {
      problems.push(`${required} is missing from the export`);
    }
  }

  return problems;
}

function checkPagesDeploy({ distDir, log = () => {} }) {
  const files = listFiles(distDir);
  const problems = deployProblems(files);
  if (problems.length > 0) {
    throw new Error(`dist is not ready for Cloudflare Pages:\n- ${problems.join('\n- ')}`);
  }

  const largest = files.reduce((max, file) => (file.size > max.size ? file : max));
  log(
    `check-pages-deploy: ${files.length} of ${MAX_FILE_COUNT} files, largest ${largest.path} ` +
      `(${describeBytes(largest.size)} of ${describeBytes(MAX_FILE_BYTES)})`
  );

  return { fileCount: files.length, largest };
}

function main() {
  try {
    checkPagesDeploy({ distDir: path.join(__dirname, '..', 'dist'), log: console.log });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  MAX_FILE_BYTES,
  MAX_FILE_COUNT,
  REQUIRED_FILES,
  checkPagesDeploy,
  deployProblems,
  isSkippedByWrangler,
  listFiles,
};
