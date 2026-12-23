#!/usr/bin/env node
/* eslint-disable no-undef */
/**
 * `wrangler pages deploy` silently skips every path with a `node_modules` segment, and the Expo
 * export puts the assets of packages (the Material Icons font, the expo-router navigation images)
 * under `assets/node_modules/<package>/…`. They would answer 404 on Cloudflare Pages. After the
 * export the folder is renamed and every reference to it is rewritten, which works on any host.
 */
const fs = require('node:fs');
const path = require('node:path');

const FROM_DIRECTORY = 'node_modules';
const TO_DIRECTORY = 'vendor';
const REFERENCE_FROM = `assets/${FROM_DIRECTORY}/`;
const REFERENCE_TO = `assets/${TO_DIRECTORY}/`;
const TEXT_EXTENSIONS = new Set(['.html', '.js', '.css', '.json', '.txt', '.xml', '.webmanifest']);

function rewriteReferences(source) {
  return source.split(REFERENCE_FROM).join(REFERENCE_TO);
}

function walk(directory, visit, prefix = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(entryPath, visit, relative);
    } else if (entry.isFile()) {
      visit(entryPath, relative);
    }
  }
}

function listTextFiles(distDir) {
  const files = [];
  walk(distDir, (entryPath) => {
    if (TEXT_EXTENSIONS.has(path.extname(entryPath))) {
      files.push(entryPath);
    }
  });

  return files;
}

function findNodeModulesPaths(distDir) {
  const found = [];
  walk(distDir, (_entryPath, relative) => {
    if (relative.split('/').includes(FROM_DIRECTORY)) {
      found.push(relative);
    }
  });

  return found;
}

function renameNodeModulesAssets({ distDir, log = () => {} }) {
  const from = path.join(distDir, 'assets', FROM_DIRECTORY);
  const to = path.join(distDir, 'assets', TO_DIRECTORY);
  let moved = 0;

  if (fs.existsSync(from)) {
    if (fs.existsSync(to)) {
      throw new Error(
        `rename-node-modules-assets: ${to} already exists, refusing to merge into it`
      );
    }

    walk(from, () => {
      moved += 1;
    });
    fs.renameSync(from, to);
  }

  let rewritten = 0;
  const leftovers = [];
  for (const file of listTextFiles(distDir)) {
    const source = fs.readFileSync(file, 'utf8');
    const next = rewriteReferences(source);
    if (next !== source) {
      fs.writeFileSync(file, next);
      rewritten += 1;
    }

    if (next.includes(`assets/${FROM_DIRECTORY}`)) {
      leftovers.push(path.relative(distDir, file));
    }
  }

  const stillThere = findNodeModulesPaths(distDir);
  if (leftovers.length > 0 || stillThere.length > 0) {
    const lines = [
      ...leftovers.slice(0, 5).map((file) => `${file} still names assets/${FROM_DIRECTORY}`),
      ...stillThere.slice(0, 5).map((file) => `${file} still has a ${FROM_DIRECTORY} folder`),
    ];
    throw new Error(
      `rename-node-modules-assets: references could not all be moved:\n- ${lines.join('\n- ')}`
    );
  }

  log(
    moved > 0
      ? `rename-node-modules-assets: moved ${moved} files to assets/${TO_DIRECTORY}, rewrote ${rewritten} files`
      : 'rename-node-modules-assets: no assets/node_modules folder, nothing to move'
  );

  return { moved, rewritten };
}

function main() {
  try {
    renameNodeModulesAssets({ distDir: path.join(__dirname, '..', 'dist'), log: console.log });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  FROM_DIRECTORY,
  REFERENCE_FROM,
  REFERENCE_TO,
  TO_DIRECTORY,
  findNodeModulesPaths,
  listTextFiles,
  renameNodeModulesAssets,
  rewriteReferences,
};
