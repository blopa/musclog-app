'use strict';

const { Buffer } = require('node:buffer');

const matter = require('gray-matter');

const FEATURE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const INDEX_START = '<!-- feature-index:start -->';
const INDEX_END = '<!-- feature-index:end -->';
const REQUIRED_FIELDS = [
  'id',
  'title',
  'summary',
  'area',
  'platforms',
  'status',
  'sources',
  'runtime',
];
const VERIFICATION_LINES = ['Source', 'Tests', 'Runtime'];
const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{35}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bghp_[A-Za-z0-9]{30,}/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
];
const SOURCE_FILE = /\.(tsx?|jsx?|json|swift|kt|java|mjs|cjs|c|h)$/;

function escapeRegExp(text) {
  return text.replace(/[.+^${}()|[\]\\]/g, '\\$&');
}

function globToRegExp(pattern) {
  const directory = pattern.endsWith('/');
  let source = '';
  for (let index = 0; index < pattern.length; index++) {
    const char = pattern[index];
    if (char === '*') {
      if (pattern[index + 1] === '*') {
        if (pattern[index + 2] === '/') {
          source += '(?:.*/)?';
          index += 2;
        } else {
          source += '.*';
          index += 1;
        }
      } else {
        source += '[^/]*';
      }
    } else if (char === '?') {
      source += '[^/]';
    } else {
      source += escapeRegExp(char);
    }
  }

  return new RegExp(`^${source}${directory ? '.*' : ''}$`);
}

function memoryRepo(contents) {
  const files = Object.keys(contents).sort();
  return {
    files,
    fileSet: new Set(files),
    read(file) {
      if (!(file in contents)) {
        throw new Error(`missing file ${file}`);
      }

      return contents[file];
    },
    containsInSource(literal) {
      return files.some((file) => SOURCE_FILE.test(file) && contents[file].includes(literal));
    },
  };
}

function maskFences(body) {
  let inFence = false;
  return body
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence;
        return '';
      }

      return inFence ? '' : line;
    })
    .join('\n');
}

function parseFeature(file, text) {
  try {
    const parsed = matter(text);
    const lineOffset = text.split('\n').length - parsed.content.split('\n').length;
    return { file, data: parsed.data ?? {}, body: parsed.content, lineOffset };
  } catch (error) {
    return { file, error: `invalid frontmatter YAML: ${String(error.message).split('\n')[0]}` };
  }
}

function lineAt(feature, text, index) {
  return feature.lineOffset + text.slice(0, index).split('\n').length;
}

function sectionsOf(masked) {
  const headings = [...masked.matchAll(/^## (?!#)(\S.*)$/gm)].map((match) => ({
    title: match[1].trim(),
    start: match.index,
    end: match.index + match[0].length,
  }));
  return headings.map((heading, position) => ({
    title: heading.title,
    text: masked.slice(heading.end, headings[position + 1]?.start ?? masked.length),
  }));
}

function appRouteFiles(repo) {
  return repo.files.filter((file) => {
    const name = file.split('/').pop();
    return (
      file.startsWith('app/app/') &&
      /\.tsx?$/.test(file) &&
      !file.includes('/__tests__/') &&
      !file.includes('/components/') &&
      !name.startsWith('_') &&
      !name.startsWith('+')
    );
  });
}

function routeSkeleton(file) {
  const segments = file
    .slice('app/app/'.length)
    .replace(/\.tsx?$/, '')
    .replace(/\.(web|ios|android)$/, '')
    .split('/')
    .filter((segment) => !/^\(.*\)$/.test(segment));
  if (segments[segments.length - 1] === 'index') {
    segments.pop();
  }

  return `/app${segments.length ? `/${segments.join('/')}` : ''}`;
}

function routeMatches(route, skeleton) {
  if (route === skeleton) {
    return true;
  }

  const pattern = escapeRegExp(skeleton).replace(/\\\[(?:\\\.\\\.\\\.)?[^\]]*\\\]/g, '[^/]+');
  return new RegExp(`^${pattern}$`).test(route);
}

function normalizeRoute(route) {
  const bare = route.split(/[?#]/)[0];
  return bare.length > 1 ? bare.replace(/\/$/, '') : bare;
}

function websiteRoutePaths(repo) {
  const file = 'components/website/websiteRoutes.json';
  if (!repo.fileSet.has(file)) {
    return [];
  }

  return Object.values(JSON.parse(repo.read(file)))
    .map((entry) => entry.path)
    .filter((entry) => typeof entry === 'string');
}

function routeExists(route, repo) {
  const normalized = normalizeRoute(route);
  if (normalized === '/app' || normalized.startsWith('/app/')) {
    return appRouteFiles(repo).some((file) => routeMatches(normalized, routeSkeleton(file)));
  }

  return websiteRoutePaths(repo).some(
    (known) => normalized === known || (known !== '/' && normalized.startsWith(`${known}/`))
  );
}

function tableNames(repo) {
  const names = new Set();
  for (const file of repo.files.filter((entry) => /^database\/.*[sS]chema\.ts$/.test(entry))) {
    for (const match of repo.read(file).matchAll(/name:\s*'([a-z_]+)',\s*columns:/g)) {
      names.add(match[1]);
    }
  }

  return names;
}

function settingKeys(repo) {
  const file = 'constants/settings.ts';
  const keys = new Set();
  if (repo.fileSet.has(file)) {
    for (const match of repo.read(file).matchAll(/_SETTING_TYPE\s*=\s*'([a-z0-9_]+)'/g)) {
      keys.add(match[1]);
    }
  }

  return keys;
}

function pathExists(token, repo) {
  return (
    repo.fileSet.has(token) ||
    repo.files.some((file) => file.startsWith(`${token.replace(/\/$/, '')}/`))
  );
}

function checkPathTokens(feature, masked, repo, config, report) {
  const roots = new Set(config.pathRoots);
  for (const match of masked.matchAll(/`([^`\n]+)`/g)) {
    const raw = match[1].trim();
    const first = raw.split('/')[0];
    if (!roots.has(first) || !raw.includes('/') || /[\s*<>{}$…|]/.test(raw)) {
      continue;
    }

    const lineSuffix = /:\d+(?:-\d+)?$/.exec(raw);
    const token = lineSuffix ? raw.slice(0, lineSuffix.index) : raw;
    const line = lineAt(feature, masked, match.index);
    if (lineSuffix) {
      report.warnings.push({
        file: feature.file,
        line,
        message: `line number in reference ${raw}; cite the file only`,
      });
    }

    if (!pathExists(token, repo)) {
      report.errors.push({
        file: feature.file,
        line,
        message: `path in text does not exist: ${token}`,
      });
    }
  }
}

function checkLinks(feature, masked, repo, report, knownIds) {
  const directory = feature.file.split('/').slice(0, -1);
  for (const match of masked.matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) {
    const target = match[1];
    if (/^(https?:|mailto:|#)/.test(target)) {
      continue;
    }

    const resolved = [...directory];
    for (const part of target.split('#')[0].split('/')) {
      if (part === '..') {
        resolved.pop();
      } else if (part && part !== '.') {
        resolved.push(part);
      }
    }

    const joined = resolved.join('/');
    if (!pathExists(joined, repo)) {
      report.errors.push({
        file: feature.file,
        line: lineAt(feature, masked, match.index),
        message: `broken link: ${target}`,
      });
    } else if (knownIds) {
      const id = joined.split('/').pop().replace(/\.md$/, '');
      knownIds.add(id);
    }
  }
}

function checkCommands(feature, body, packageScripts, report) {
  for (const match of body.matchAll(/npm run ([a-z0-9][a-z0-9:_-]*)/g)) {
    const name = match[1].replace(/:$/, '');
    if (!packageScripts.has(name)) {
      report.errors.push({
        file: feature.file,
        line: lineAt(feature, body, match.index),
        message: `npm script does not exist: ${name}`,
      });
    }
  }
}

function checkSecrets(feature, body, report) {
  for (const pattern of SECRET_PATTERNS) {
    const match = pattern.exec(body);
    if (match) {
      report.errors.push({
        file: feature.file,
        line: lineAt(feature, body, match.index),
        message: 'looks like a secret; the feature map holds no credentials',
      });
    }
  }
}

function stringList(value) {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string' && entry.trim());
}

function checkFrontmatter(feature, config, repo, context, report) {
  const { data, file } = feature;
  const fail = (message) => report.errors.push({ file, message });
  const stem = file.split('/').pop().replace(/\.md$/, '');
  const isJourneys = data.kind === 'journeys';
  for (const field of REQUIRED_FIELDS.filter((name) => !(isJourneys && name === 'sources'))) {
    if (data[field] === undefined || data[field] === null || data[field] === '') {
      fail(`missing frontmatter field: ${field}`);
    }
  }

  if (typeof data.id === 'string') {
    if (!FEATURE_ID.test(data.id)) {
      fail(`id must be kebab-case: ${data.id}`);
    }

    if (data.id !== stem) {
      fail(`id "${data.id}" must equal the file name "${stem}"`);
    }

    if (context.ids.has(data.id)) {
      fail(`duplicate feature id: ${data.id}`);
    }

    context.ids.add(data.id);
  }

  if (typeof data.summary === 'string' && data.summary.length > config.maxSummaryLength) {
    fail(`summary is longer than ${config.maxSummaryLength} characters`);
  }

  if (data.area !== undefined && !config.areas.includes(data.area)) {
    fail(`unknown area "${data.area}" (use one of ${config.areas.join(', ')})`);
  }

  if (data.status !== undefined && !config.statuses.includes(data.status)) {
    fail(`unknown status "${data.status}" (use one of ${config.statuses.join(', ')})`);
  }

  for (const field of ['platforms', 'runtime']) {
    if (data[field] === undefined) {
      continue;
    }

    if (
      !Array.isArray(data[field]) ||
      data[field].some((entry) => !config.platforms.includes(entry))
    ) {
      fail(`${field} must be a list drawn from ${config.platforms.join(', ')}`);
    }
  }

  if (Array.isArray(data.platforms) && Array.isArray(data.runtime)) {
    const outside = data.runtime.filter((platform) => !data.platforms.includes(platform));
    if (outside.length) {
      fail(`runtime lists a platform the feature is not on: ${outside.join(', ')}`);
    }
  }

  for (const field of [
    'sources',
    'tests',
    'testIds',
    'settings',
    'tables',
    'routes',
    'related',
    'keywords',
    'gates',
  ]) {
    if (data[field] !== undefined && data[field] !== null && !stringList(data[field])) {
      fail(`${field} must be a list of non-empty strings`);
    }
  }

  if (!isJourneys && Array.isArray(data.sources) && data.sources.length === 0) {
    fail('sources must name at least one path');
  }

  for (const field of ['sources', 'tests']) {
    if (!stringList(data[field])) {
      continue;
    }

    for (const pattern of data[field]) {
      if (!repo.files.some((candidate) => globToRegExp(pattern).test(candidate))) {
        fail(`${field} entry matches no file: ${pattern}`);
      }
    }
  }

  if (stringList(data.routes)) {
    for (const route of data.routes) {
      if (!routeExists(route, repo)) {
        fail(`route does not exist: ${route}`);
      }
    }
  }

  if (stringList(data.testIds)) {
    for (const testId of data.testIds) {
      if (!repo.containsInSource(testId)) {
        fail(`test id not found in source: ${testId}`);
      }
    }
  }

  if (stringList(data.settings)) {
    const known = settingKeys(repo);
    for (const key of data.settings) {
      if (!known.has(key)) {
        fail(`setting key does not exist: ${key}`);
      }
    }
  }

  if (stringList(data.tables)) {
    const known = tableNames(repo);
    for (const table of data.tables) {
      if (!known.has(table)) {
        fail(`database table does not exist: ${table}`);
      }
    }
  }

  context.related.push({
    file,
    id: data.id,
    related: stringList(data.related) ? data.related : [],
  });
}

function checkBody(feature, config, repo, packageScripts, report) {
  const masked = maskFences(feature.body);
  const sections = sectionsOf(masked);
  const titles = sections.map((section) => section.title);
  let cursor = -1;
  for (const required of config.requiredSections) {
    const position = titles.indexOf(required);
    if (position === -1) {
      report.errors.push({ file: feature.file, message: `missing section: ## ${required}` });
    } else if (position < cursor) {
      report.errors.push({ file: feature.file, message: `section out of order: ## ${required}` });
    } else {
      cursor = position;
      if (!sections[position].text.trim()) {
        report.errors.push({
          file: feature.file,
          message: `empty section: ## ${required} (write "Not applicable: <reason>" if it is)`,
        });
      }
    }
  }

  const status = sections.find((section) => section.title === 'Verification status');
  if (status) {
    for (const label of VERIFICATION_LINES) {
      if (!new RegExp(`^\\s*[-*]\\s*\\**${label}\\**\\s*:`, 'im').test(status.text)) {
        report.errors.push({
          file: feature.file,
          message: `Verification status needs a "- ${label}:" line`,
        });
      }
    }

    const runtime = /^\s*[-*]\s*\**Runtime\**\s*:(.*)$/im.exec(status.text)?.[1] ?? '';
    const claimed = Array.isArray(feature.data.runtime) && feature.data.runtime.length > 0;
    if (claimed && !/\d{4}-\d{2}-\d{2}/.test(runtime)) {
      report.errors.push({
        file: feature.file,
        message:
          'runtime is claimed in frontmatter; the Runtime line must say the date it was exercised',
      });
    }

    if (
      !claimed &&
      /\b(verified|exercised|driven)\b/i.test(runtime) &&
      !/\b(not|never|no)\b/i.test(runtime)
    ) {
      report.errors.push({
        file: feature.file,
        message: 'the Runtime line claims verification but frontmatter runtime is empty',
      });
    }
  }

  checkLinks(feature, masked, repo, report);
  checkPathTokens(feature, masked, repo, config, report);
  checkCommands(feature, feature.body, packageScripts, report);
  checkSecrets(feature, feature.body, report);

  const bytes = Buffer.byteLength(feature.body);
  if (bytes > config.maxFeatureBytes.error) {
    report.errors.push({
      file: feature.file,
      message: `file is ${bytes} bytes; split it (limit ${config.maxFeatureBytes.error})`,
    });
  } else if (bytes > config.maxFeatureBytes.warn) {
    report.warnings.push({
      file: feature.file,
      message: `file is ${bytes} bytes; consider splitting it`,
    });
  }
}

function checkJourneys(feature, config, repo, ids, report) {
  const masked = maskFences(feature.body);
  const linked = new Set();
  checkLinks(feature, masked, repo, report, linked);
  checkPathTokens(feature, masked, repo, config, report);
  checkSecrets(feature, feature.body, report);
  const declared = new Set(Array.isArray(feature.data.features) ? feature.data.features : []);
  for (const id of declared) {
    if (!ids.has(id)) {
      report.errors.push({
        file: feature.file,
        message: `journeys name an unknown feature: ${id}`,
      });
    }
  }

  for (const id of linked) {
    if (ids.has(id) && !declared.has(id)) {
      report.errors.push({
        file: feature.file,
        message: `links feature ${id} but does not list it under features:`,
      });
    }
  }
}

function indexBlock(features, config) {
  const lines = [];
  for (const area of config.areas) {
    const inArea = features
      .filter((feature) => feature.data.area === area && feature.data.kind !== 'journeys')
      .sort((a, b) => a.data.id.localeCompare(b.data.id));
    if (!inArea.length) {
      continue;
    }

    lines.push(`### ${config.areaTitles[area] ?? area}`, '');
    for (const feature of inArea) {
      const { id, summary, status, keywords } = feature.data;
      const platforms = Array.isArray(feature.data.platforms) ? feature.data.platforms : [];
      const notes = [];
      if (platforms.length && platforms.length < config.platforms.length) {
        notes.push(`${platforms.join(' + ')} only`);
      }

      if (status !== 'shipped') {
        notes.push(status);
      }

      const tail = [
        notes.length ? `(${notes.join('; ')})` : '',
        keywords?.length ? `Also: ${keywords.join(', ')}.` : '',
      ]
        .filter(Boolean)
        .join(' ');
      lines.push(`- [${id}](${id}.md): ${summary}${tail ? ` ${tail}` : ''}`);
    }

    lines.push('');
  }

  return `${INDEX_START}\n${lines.join('\n').trimEnd()}\n${INDEX_END}`;
}

function replaceIndexBlock(readme, block) {
  const start = readme.indexOf(INDEX_START);
  const end = readme.indexOf(INDEX_END);
  if (start === -1 || end === -1 || end < start) {
    return null;
  }

  return `${readme.slice(0, start)}${block}${readme.slice(end + INDEX_END.length)}`;
}

function overlayFiles(repo, config = {}) {
  const ignored = (config.overlayIgnore ?? []).map(globToRegExp);
  return repo.files.filter(
    (file) =>
      file.startsWith('components/') &&
      !ignored.some((matcher) => matcher.test(file)) &&
      /(Modal|Sheet|Menu|PopUp)[^/]*\.tsx$/.test(file) &&
      !/\.(web|ios|android)\.tsx$/.test(file) &&
      !file.includes('/__tests__/') &&
      !file.startsWith('components/theme/') &&
      !file.startsWith('components/website/')
  );
}

function coverageOf(repo, features, config = {}) {
  const featureData = features.filter((feature) => feature.data.kind !== 'journeys');
  const sourceMatchers = featureData.flatMap((feature) =>
    (feature.data.sources ?? []).map(globToRegExp)
  );
  const claimedRoutes = featureData
    .flatMap((feature) => feature.data.routes ?? [])
    .map(normalizeRoute);
  const claimedSettings = new Set(featureData.flatMap((feature) => feature.data.settings ?? []));
  const claimedTables = new Set(featureData.flatMap((feature) => feature.data.tables ?? []));
  const routes = [
    ...new Set(
      appRouteFiles(repo)
        .filter((file) => !file.startsWith('app/app/test/'))
        .map(routeSkeleton)
    ),
  ].sort();
  const uncoveredRoutes = routes.filter(
    (skeleton) => !claimedRoutes.some((route) => routeMatches(route, skeleton))
  );
  const overlays = overlayFiles(repo, config);
  const uncoveredOverlays = overlays.filter(
    (file) => !sourceMatchers.some((matcher) => matcher.test(file))
  );
  const modules = [
    ...new Set(
      repo.files.filter((file) => /^modules\/[^/]+\//.test(file)).map((file) => file.split('/')[1])
    ),
  ].sort();
  const uncoveredModules = modules.filter(
    (name) => !sourceMatchers.some((matcher) => matcher.test(`modules/${name}/x`))
  );
  const settings = [...settingKeys(repo)].sort();
  const tables = [...tableNames(repo)].sort();
  return {
    routes: { total: routes.length, uncovered: uncoveredRoutes },
    overlays: { total: overlays.length, uncovered: uncoveredOverlays },
    modules: { total: modules.length, uncovered: uncoveredModules },
    settings: {
      total: settings.length,
      uncovered: settings.filter((key) => !claimedSettings.has(key)),
    },
    tables: {
      total: tables.length,
      uncovered: tables.filter((table) => !claimedTables.has(table)),
    },
  };
}

function validateFeatureMap(repo, config, options = {}) {
  const report = { errors: [], warnings: [], features: [], stats: {}, coverage: null };
  const directory = config.featuresDir;
  const only = options.only ? new Set(options.only) : null;
  const featureFiles = repo.files.filter(
    (file) =>
      file.startsWith(`${directory}/`) &&
      file.endsWith('.md') &&
      file.split('/').length === directory.split('/').length + 1
  );
  const readme = `${directory}/README.md`;
  const packageScripts = new Set(Object.keys(JSON.parse(repo.read('package.json')).scripts ?? {}));
  const context = { ids: new Set(), related: [] };

  if (!repo.fileSet.has(readme)) {
    report.errors.push({ file: readme, message: 'missing feature index README.md' });
  }

  const parsed = [];
  for (const file of featureFiles.filter((entry) => entry !== readme)) {
    const feature = parseFeature(file, repo.read(file));
    if (feature.error) {
      report.errors.push({ file, message: feature.error });
      continue;
    }

    parsed.push(feature);
  }

  for (const feature of parsed) {
    if (
      only &&
      !only.has(feature.data.id) &&
      !only.has(feature.file.split('/').pop().replace(/\.md$/, ''))
    ) {
      context.ids.add(feature.data.id);
      continue;
    }

    checkFrontmatter(feature, config, repo, context, report);
    if (feature.data.kind === 'journeys') {
      continue;
    }

    checkBody(feature, config, repo, packageScripts, report);
  }

  for (const feature of parsed.filter((entry) => entry.data.kind === 'journeys')) {
    if (!only || only.has(feature.data.id)) {
      checkJourneys(feature, config, repo, context.ids, report);
    }
  }

  for (const entry of context.related) {
    for (const target of entry.related) {
      if (target === entry.id || !context.ids.has(target)) {
        report.errors.push({
          file: entry.file,
          message: `related names an unknown feature: ${target}`,
        });
      }
    }
  }

  if (repo.fileSet.has(readme) && !only) {
    const current = repo.read(readme);
    const expected = replaceIndexBlock(
      current,
      indexBlock(
        parsed.filter((entry) => entry.data.id),
        config
      )
    );
    if (expected === null) {
      report.errors.push({
        file: readme,
        message: `index markers ${INDEX_START} / ${INDEX_END} are missing`,
      });
    } else if (expected !== current) {
      report.errors.push({
        file: readme,
        message: 'feature index is stale; run npm run feature-map:index',
      });
    }
  }

  const referenceDocs = repo.files.filter(
    (entry) =>
      entry.endsWith('.md') &&
      config.docRoots.some((root) => entry.startsWith(`${root}/`)) &&
      !parsed.some((feature) => feature.file === entry)
  );
  for (const file of referenceDocs) {
    const doc = parseFeature(file, repo.read(file));
    if (doc.error) {
      continue;
    }

    const masked = maskFences(doc.body);
    checkLinks(doc, masked, repo, report);
    checkPathTokens(doc, masked, repo, config, report);
    checkCommands(doc, doc.body, packageScripts, report);
    checkSecrets(doc, doc.body, report);
  }

  report.features = parsed;
  const real = parsed.filter((entry) => entry.data.kind !== 'journeys' && entry.data.id);
  report.stats = {
    features: real.length,
    byArea: Object.fromEntries(
      config.areas.map((area) => [area, real.filter((entry) => entry.data.area === area).length])
    ),
    byPlatform: Object.fromEntries(
      config.platforms.map((platform) => [
        platform,
        real.filter((entry) => entry.data.platforms?.includes(platform)).length,
      ])
    ),
    runtimeVerified: Object.fromEntries(
      config.platforms.map((platform) => [
        platform,
        real.filter((entry) => entry.data.runtime?.includes(platform)).length,
      ])
    ),
  };

  if (options.audit) {
    report.coverage = coverageOf(repo, parsed, config);
    for (const [label, entry] of Object.entries(report.coverage)) {
      if (entry.uncovered.length) {
        report.warnings.push({
          file: config.featuresDir,
          message: `${entry.uncovered.length} of ${entry.total} ${label} not claimed by any feature`,
        });
      }
    }
  }

  return report;
}

function classifyChanges(changedFiles, features, config) {
  const real = features.filter((feature) => feature.data.kind !== 'journeys' && feature.data.id);
  const compiled = real.map((feature) => ({
    id: feature.data.id,
    sources: (feature.data.sources ?? []).map(globToRegExp),
    tests: (feature.data.tests ?? []).map(globToRegExp),
  }));
  const shared = (config.shared ?? []).map(globToRegExp);
  const internal = (config.internal ?? []).map(globToRegExp);
  const result = {
    direct: {},
    shared: [],
    testOnly: {},
    internal: [],
    unmapped: [],
    featureMapFiles: [],
  };

  for (const file of changedFiles) {
    if (
      config.docRoots.some((root) => file.startsWith(`${root}/`)) ||
      file.startsWith('scripts/featureMap/') ||
      file === 'scripts/feature-map.js'
    ) {
      result.featureMapFiles.push(file);
      continue;
    }

    const owners = compiled
      .filter((entry) => entry.sources.some((matcher) => matcher.test(file)))
      .map((entry) => entry.id);
    if (shared.some((matcher) => matcher.test(file)) || owners.length > config.sharedThreshold) {
      result.shared.push({ file, owners: owners.length });
      continue;
    }

    if (owners.length) {
      for (const id of owners) {
        (result.direct[id] ??= []).push(file);
      }

      continue;
    }

    const testOwners = compiled
      .filter((entry) => entry.tests.some((matcher) => matcher.test(file)))
      .map((entry) => entry.id);
    if (testOwners.length) {
      for (const id of testOwners) {
        (result.testOnly[id] ??= []).push(file);
      }

      continue;
    }

    if (internal.some((matcher) => matcher.test(file))) {
      result.internal.push(file);
    } else {
      result.unmapped.push(file);
    }
  }

  const affected = new Set(Object.keys(result.direct));
  result.journeys = features
    .filter((feature) => feature.data.kind === 'journeys')
    .filter((feature) => (feature.data.features ?? []).some((id) => affected.has(id)))
    .map((feature) => feature.data.id);
  return result;
}

function undocumentedAdditions(addedFiles, repo, features, config = {}) {
  const featureData = features.filter(
    (feature) => feature.data.kind !== 'journeys' && feature.data.id
  );
  const sourceMatchers = featureData.flatMap((feature) =>
    (feature.data.sources ?? []).map(globToRegExp)
  );
  const claimedRoutes = featureData
    .flatMap((feature) => feature.data.routes ?? [])
    .map(normalizeRoute);
  const routeFiles = new Set(appRouteFiles(repo));
  const overlays = new Set(overlayFiles(repo, config));
  const found = [];
  const seenModules = new Set();
  for (const file of addedFiles) {
    if (routeFiles.has(file) && !file.startsWith('app/app/test/')) {
      const skeleton = routeSkeleton(file);
      if (!claimedRoutes.some((route) => routeMatches(route, skeleton))) {
        found.push({ file, kind: 'route' });
      }

      continue;
    }

    if (overlays.has(file)) {
      if (!sourceMatchers.some((matcher) => matcher.test(file))) {
        found.push({ file, kind: 'overlay' });
      }

      continue;
    }

    const moduleName = /^modules\/([^/]+)\//.exec(file)?.[1];
    if (moduleName && !seenModules.has(moduleName)) {
      seenModules.add(moduleName);
      if (!sourceMatchers.some((matcher) => matcher.test(`modules/${moduleName}/x`))) {
        found.push({ file: `modules/${moduleName}/`, kind: 'module' });
      }
    }
  }

  return found;
}

const DECLARATION = /^[ \t]*Feature Map:[ \t]*(updated|not needed)\b[ \t]*(?:[—–:-](.*))?$/im;

function parseDeclaration(body) {
  const match = DECLARATION.exec(body ?? '');
  if (!match) {
    return null;
  }

  const kind = match[1].toLowerCase();
  const reason = (match[2] ?? '').trim();
  return { kind, reason, reasonOk: reason.length >= 10 && !/[<>]/.test(reason) };
}

function enforceImpact(impact, prBody) {
  const affected = Object.keys(impact.direct);
  const undocumented = impact.undocumented ?? [];
  const changed = impact.featureMapFiles.length > 0;
  const declaration = parseDeclaration(prBody);
  if (declaration?.kind === 'updated' && !changed) {
    return {
      ok: false,
      message: 'The PR says "Feature Map: updated" but changes no Feature Map file.',
    };
  }

  if (changed) {
    return { ok: true, message: 'Feature Map files changed with the code.' };
  }

  if (!affected.length && !undocumented.length) {
    return { ok: true, message: 'No feature owns a changed file.' };
  }

  if (declaration?.kind === 'not needed' && declaration.reasonOk) {
    return { ok: true, message: `Feature Map not needed: ${declaration.reason}` };
  }

  const reasons = [];
  if (affected.length) {
    reasons.push(`Changed files belong to: ${affected.join(', ')}.`);
  }

  if (undocumented.length) {
    reasons.push(
      `New and not on any page: ${undocumented.map((entry) => `${entry.kind} ${entry.file}`).join(', ')}.`
    );
  }

  return {
    ok: false,
    message: `${reasons.join(' ')} Update or add their Feature Map pages, or add one line to the PR description: "Feature Map: not needed — <why the documented behavior is unchanged>".`,
  };
}

module.exports = {
  FEATURE_ID,
  INDEX_START,
  INDEX_END,
  classifyChanges,
  coverageOf,
  enforceImpact,
  globToRegExp,
  indexBlock,
  maskFences,
  memoryRepo,
  parseDeclaration,
  undocumentedAdditions,
  parseFeature,
  replaceIndexBlock,
  routeExists,
  routeSkeleton,
  validateFeatureMap,
};
