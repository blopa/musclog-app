#!/usr/bin/env node
/* eslint-disable no-undef */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('./featureMap/lib');

const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = '.agents/skills/verify-musclog/references/feature-map.config.json';
const SOURCE_FILE = /\.(tsx?|jsx?|json|swift|kt|java|mjs|cjs|c|h)$/;

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\n')
    .filter(Boolean);
}

function loadConfig() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, CONFIG_PATH), 'utf8'));
}

function liveRepo(config) {
  const files = [
    ...new Set([
      ...git(['ls-files', '--cached']),
      ...git(['ls-files', '--others', '--exclude-standard']),
    ]),
  ].filter((file) => {
    try {
      return fs.lstatSync(path.join(ROOT, file)).isFile();
    } catch {
      return false;
    }
  });
  let corpus = null;
  return {
    files: files.sort(),
    fileSet: new Set(files),
    read: (file) => fs.readFileSync(path.join(ROOT, file), 'utf8'),
    containsInSource(literal) {
      corpus ??= files
        .filter(
          (file) =>
            SOURCE_FILE.test(file) && !config.docRoots.some((root) => file.startsWith(`${root}/`))
        )
        .map((file) => {
          const full = path.join(ROOT, file);
          return fs.statSync(full).size < 2_000_000 ? fs.readFileSync(full, 'utf8') : '';
        })
        .join('\n');
      return corpus.includes(literal);
    },
  };
}

function parseArgs(argv) {
  const flags = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      continue;
    }

    const [name, inline] = arg.slice(2).split('=');
    const next = argv[index + 1];
    if (inline !== undefined) {
      flags[name] = inline;
    } else if (next !== undefined && !next.startsWith('--')) {
      flags[name] = next;
      index += 1;
    } else {
      flags[name] = true;
    }
  }

  return flags;
}

function printFindings(label, findings) {
  for (const finding of findings) {
    const where = finding.line ? `${finding.file}:${finding.line}` : finding.file;
    console.log(`${label} ${where}\n      ${finding.message}`);
  }
}

function runCheck(flags) {
  const config = loadConfig();
  const repo = liveRepo(config);
  const report = lib.validateFeatureMap(repo, config, {
    audit: Boolean(flags.audit),
    only: typeof flags.only === 'string' ? flags.only.split(',') : null,
  });
  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          errors: report.errors,
          warnings: report.warnings,
          stats: report.stats,
          coverage: report.coverage,
        },
        null,
        2
      )
    );
  } else {
    printFindings('ERROR', report.errors);
    printFindings('WARN ', report.warnings);
    const { stats } = report;
    console.log(
      `\nFeature Map: ${stats.features} features | platforms ${JSON.stringify(stats.byPlatform)} | ` +
        `runtime-verified ${JSON.stringify(stats.runtimeVerified)}`
    );
    if (report.coverage) {
      for (const [label, entry] of Object.entries(report.coverage)) {
        console.log(`  ${label}: ${entry.total - entry.uncovered.length}/${entry.total} claimed`);
        if (flags.verbose) {
          entry.uncovered.forEach((item) => console.log(`    - ${item}`));
        }
      }
    }

    console.log(`${report.errors.length} error(s), ${report.warnings.length} warning(s)`);
  }

  return report.errors.length || (flags.strict && report.warnings.length) ? 1 : 0;
}

function runIndex() {
  const config = loadConfig();
  const repo = liveRepo(config);
  const report = lib.validateFeatureMap(repo, config, {});
  const readmePath = `${config.featuresDir}/README.md`;
  const next = lib.replaceIndexBlock(
    repo.read(readmePath),
    lib.indexBlock(
      report.features.filter((f) => f.data.id),
      config
    )
  );
  if (next === null) {
    console.error(`${readmePath} has no ${lib.INDEX_START} / ${lib.INDEX_END} markers.`);
    return 1;
  }

  fs.writeFileSync(path.join(ROOT, readmePath), next);
  console.log(`Updated ${readmePath}`);
  return 0;
}

function changedFiles(flags) {
  if (typeof flags.files === 'string') {
    return flags.files.split(',').filter(Boolean);
  }

  const found = new Set();
  if (typeof flags.base === 'string') {
    git(['diff', '--name-only', '--no-renames', `${flags.base}...HEAD`]).forEach((file) =>
      found.add(file)
    );
  }

  git(['diff', '--name-only', '--no-renames', 'HEAD']).forEach((file) => found.add(file));
  git(['ls-files', '--others', '--exclude-standard']).forEach((file) => found.add(file));
  return [...found].sort();
}

function addedFiles(flags) {
  if (typeof flags.added === 'string') {
    return flags.added.split(',').filter(Boolean);
  }

  if (typeof flags.files === 'string') {
    return [];
  }

  const found = new Set();
  if (typeof flags.base === 'string') {
    git(['diff', '--name-only', '--no-renames', '--diff-filter=A', `${flags.base}...HEAD`]).forEach(
      (file) => found.add(file)
    );
  }

  git(['diff', '--name-only', '--no-renames', '--diff-filter=A', 'HEAD']).forEach((file) =>
    found.add(file)
  );
  git(['ls-files', '--others', '--exclude-standard']).forEach((file) => found.add(file));
  return [...found].sort();
}

function runImpact(flags) {
  const config = loadConfig();
  const repo = liveRepo(config);
  const report = lib.validateFeatureMap(repo, config, {});
  const files = changedFiles(flags);
  const impact = lib.classifyChanges(files, report.features, config);
  impact.undocumented = lib.undocumentedAdditions(addedFiles(flags), repo, report.features, config);
  if (flags.json) {
    console.log(JSON.stringify({ files, ...impact }, null, 2));
  } else {
    console.log(
      `Feature Map impact of ${files.length} changed file(s)${flags.base ? ` (base ${flags.base})` : ''}\n`
    );
    const affected = Object.entries(impact.direct);
    if (affected.length) {
      console.log('Features to read before and after the change:');
      for (const [id, owned] of affected) {
        const more = owned.length > 2 ? ` (+${owned.length - 2})` : '';
        console.log(`  ${id}  <-  ${owned.slice(0, 2).join(', ')}${more}`);
      }
    } else {
      console.log('No feature owns a changed file.');
    }

    if (impact.shared.length) {
      console.log('\nShared infrastructure touched (can affect many features; read the index):');
      impact.shared
        .slice(0, 8)
        .forEach((entry) =>
          console.log(`  ${entry.file}${entry.owners ? ` (owned by ${entry.owners})` : ''}`)
        );
    }

    const tested = Object.keys(impact.testOnly);
    if (tested.length) {
      console.log(`\nTests changed for: ${tested.join(', ')}`);
    }

    if (impact.journeys.length) {
      console.log(`\nJourneys that cross an affected feature: ${impact.journeys.join(', ')}`);
    }

    if (impact.undocumented.length) {
      console.log(
        '\nNew and not on any page (a route, overlay or native module no feature claims):'
      );
      impact.undocumented.forEach((entry) => console.log(`  ${entry.kind}  ${entry.file}`));
    }

    if (impact.unmapped.length) {
      console.log(`\nUnmapped (no feature claims these; add them to one if they are user-facing):`);
      impact.unmapped.slice(0, 10).forEach((file) => console.log(`  ${file}`));
    }

    console.log(
      `\nFeature Map files changed: ${impact.featureMapFiles.length ? impact.featureMapFiles.length : 'none'}`
    );
  }

  if (!flags.enforce) {
    return 0;
  }

  const envName = typeof flags['pr-body-env'] === 'string' ? flags['pr-body-env'] : 'PR_BODY';
  const verdict = lib.enforceImpact(impact, process.env[envName] ?? '');
  console.log(`\n${verdict.ok ? 'OK' : 'FAIL'}: ${verdict.message}`);
  return verdict.ok ? 0 : 1;
}

function main() {
  const [command = 'check', ...rest] = process.argv.slice(2);
  const flags = parseArgs(rest);
  const commands = { check: runCheck, index: runIndex, impact: runImpact };
  if (!commands[command]) {
    console.error(`Usage: node scripts/feature-map.js <check|index|impact> [flags]
  check   [--audit] [--verbose] [--strict] [--json] [--only id,id]
  index   rewrite the generated index in the features README
  impact  [--base <ref>] [--files a,b] [--added a,b] [--json] [--enforce [--pr-body-env VAR]]`);
    process.exit(2);
  }

  process.exit(commands[command](flags));
}

if (require.main === module) {
  main();
}
