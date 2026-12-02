/**
 * The App Store Connect side of the ASO tooling, through the `asc` CLI the publishing scripts already use
 * (docs/APP_STORE.md): the profile is `musclog`, selected on every call, with strict auth.
 *
 * READ-ONLY BY CONSTRUCTION. `assertReadOnlyAsc` checks the command path against an allowlist before
 * anything runs, and refuses a confirmation flag, so a bug or a copy-paste elsewhere in this tooling can
 * not create, update, delete, reply, upload or submit anything. The allowlist is pinned by a test.
 *
 * Which commands were exercised against the live account is stated in docs/ONLINE_PRESENCE.md; the rest
 * parse the documented output shapes tolerantly and report "unavailable" instead of guessing.
 */
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const ASC_TIMEOUT_MS = 120_000;

/** The command paths (words before the first flag) this tooling may run. Everything else is refused. */
const ASC_ALLOWED_COMMANDS = [
  ['version'],
  ['auth', 'status'],
  ['status'],
  ['reviews'],
  ['reviews', 'list'],
  ['reviews', 'ratings'],
  ['reviews', 'summarizations'],
  ['reviews', 'digest'],
  ['analytics', 'requests'],
  ['analytics', 'view'],
  ['analytics', 'reports', 'view'],
  ['analytics', 'instances', 'links'],
  ['analytics', 'segments'],
  ['analytics', 'download'],
  ['analytics', 'compare'],
  ['insights', 'weekly'],
  ['metadata', 'keywords', 'audit'],
  ['apps', 'search-keywords', 'list'],
  ['optimize', 'keywords', 'rank'],
  ['optimize', 'keywords', 'score'],
  ['optimize', 'keywords', 'discover'],
  ['optimize', 'search', 'plan'],
  ['product-pages', 'custom-pages', 'list'],
  ['product-pages', 'experiments', 'list'],
  ['app-tags', 'list'],
];

const FORBIDDEN_FLAGS = new Set(['--confirm', '--yes', '--force', '--submit']);

function commandPath(args) {
  const path = [];

  for (const arg of args) {
    if (arg.startsWith('-')) {
      break;
    }

    path.push(arg);
  }

  return path;
}

function assertReadOnlyAsc(args) {
  const path = commandPath(args);
  const allowed = ASC_ALLOWED_COMMANDS.some(
    (entry) => entry.length === path.length && entry.every((word, index) => word === path[index])
  );

  if (!allowed) {
    throw new Error(`Refusing to run "asc ${path.join(' ')}": the ASO tooling is read-only.`);
  }

  const flag = args.find((arg) => FORBIDDEN_FLAGS.has(arg.split('=')[0]));

  if (flag) {
    throw new Error(`Refusing to run asc with ${flag}: the ASO tooling is read-only.`);
  }

  return true;
}

function ascEnvironment({ profile, adsProfile }, env = process.env) {
  return {
    ...env,
    ASC_PROFILE: profile,
    ASC_STRICT_AUTH: 'true',
    ASC_TELEMETRY_DISABLED: '1',
    DO_NOT_TRACK: '1',
    ...(env.MUSCLOG_ASC_BYPASS_KEYCHAIN === '1' ? { ASC_BYPASS_KEYCHAIN: '1' } : {}),
    ...(adsProfile ? { ASC_ADS_PROFILE: adsProfile } : {}),
  };
}

async function runAsc(args, { profile = 'musclog', adsProfile = null, exec = execFileAsync } = {}) {
  assertReadOnlyAsc(args);

  const { stdout } = await exec('asc', [...args, '--output', 'json'], {
    timeout: ASC_TIMEOUT_MS,
    maxBuffer: 64 * 1024 * 1024,
    env: ascEnvironment({ profile, adsProfile }),
  });

  return stdout.trim() ? JSON.parse(stdout) : {};
}

/** First line of a CLI failure, without the stack or the command line, for the report. */
function reasonOf(error) {
  const text = String(error?.stderr || error?.message || error).trim();

  return text.split('\n').find((line) => line.trim()) ?? 'unknown error';
}

async function attempt(task) {
  try {
    return { status: 'ok', data: await task() };
  } catch (error) {
    return { status: 'unavailable', reason: reasonOf(error) };
  }
}

/** Own App Store reviews. The reviewer's nickname is deliberately not kept. */
function normalizeAscReviews(payload, appId) {
  const rows = payload?.data ?? [];

  return rows.map((row) => {
    const a = row.attributes ?? row;

    return {
      id: `app-store:${appId}:${row.id}`,
      store: 'app-store',
      appId: String(appId),
      country: String(a.territory ?? '').toLowerCase() || null,
      rating: Number(a.rating) || null,
      title: a.title ?? '',
      text: a.body ?? '',
      version: a.appVersionString ?? null,
      date: String(a.createdDate ?? '').slice(0, 10) || null,
      language: null,
      replied: Boolean(row.relationships?.response?.data),
    };
  });
}

/** Finds the per-keyword rows of an `asc optimize keywords score` report without assuming its nesting. */
function extractKeywordRows(payload) {
  const rows = [];
  const visit = (node) => {
    if (Array.isArray(node)) {
      node.forEach(visit);

      return;
    }

    if (node && typeof node === 'object') {
      if (typeof node.keyword === 'string' || typeof node.term === 'string') {
        rows.push(node);

        return;
      }

      Object.values(node).forEach(visit);
    }
  };

  visit(payload);

  return rows;
}

function createAscSource({ config, exec } = {}) {
  const options = { profile: config.ascProfile, adsProfile: config.asc.adsProfile, exec };
  const adsFlags = [
    ...(config.asc.adsProfile ? ['--ads-profile', config.asc.adsProfile] : []),
    ...(config.asc.adAccount ? ['--ad-account', config.asc.adAccount] : []),
  ];

  return {
    authStatus: () => attempt(() => runAsc(['auth', 'status'], options)),
    reviews: (appId) =>
      attempt(async () =>
        normalizeAscReviews(
          await runAsc(
            ['reviews', '--app', appId, '--paginate', '--sort', '-createdDate'],
            options
          ),
          appId
        )
      ),
    ratings: (appId, country = 'us') =>
      attempt(() => runAsc(['reviews', 'ratings', '--app', appId, '--country', country], options)),
    keywordAudit: (appId, version) =>
      attempt(() =>
        runAsc(['metadata', 'keywords', 'audit', '--app', appId, '--version', version], options)
      ),
    searchKeywords: (appId) =>
      attempt(() =>
        runAsc(['apps', 'search-keywords', 'list', '--app', appId, '--paginate'], options)
      ),
    popularity: ({ keywords, country, genre, appId }) =>
      attempt(async () => {
        if (!genre || !config.asc.adAccount) {
          throw new Error(
            'Apple Ads is not set up (needs an ads profile, an ad account id and a genre): see docs/APP_STORE.md → ASO.'
          );
        }

        const report = await runAsc(
          [
            'optimize',
            'keywords',
            'score',
            '--keywords',
            keywords.join(','),
            '--country',
            country.toUpperCase(),
            '--genre',
            genre,
            '--app',
            appId,
            ...adsFlags,
          ],
          options
        );

        return { rows: extractKeywordRows(report), report };
      }),
    discover: ({ appId, country, limit = 50 }) =>
      attempt(async () => {
        const report = await runAsc(
          [
            'optimize',
            'keywords',
            'discover',
            '--app',
            appId,
            '--country',
            country.toUpperCase(),
            '--limit',
            String(limit),
            ...adsFlags,
          ],
          options
        );

        return { rows: extractKeywordRows(report), report };
      }),
    customProductPages: (appId) =>
      attempt(() => runAsc(['product-pages', 'custom-pages', 'list', '--app', appId], options)),
    experiments: (appId) =>
      attempt(() =>
        runAsc(['product-pages', 'experiments', 'list', '--v2', '--app', appId], options)
      ),
    analyticsRequests: (appId) =>
      attempt(() => runAsc(['analytics', 'requests', '--app', appId], options)),
    weeklyInsights: (appId, week) =>
      attempt(() =>
        runAsc(
          ['insights', 'weekly', '--app', appId, '--source', 'analytics', '--week', week],
          options
        )
      ),
  };
}

module.exports = {
  ASC_ALLOWED_COMMANDS,
  assertReadOnlyAsc,
  ascEnvironment,
  commandPath,
  createAscSource,
  extractKeywordRows,
  normalizeAscReviews,
  reasonOf,
  runAsc,
};
