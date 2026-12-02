#!/usr/bin/env node
/**
 * App store optimization research tooling for Musclog (docs/ONLINE_PRESENCE.md → App store optimization).
 * Read-only towards Google Play and the App Store: it searches and reads public storefronts, reads the
 * listing files in the repo, and reads first-party data through the same `gplay` and `asc` profiles the
 * publishing scripts use. It never publishes, uploads, submits, replies to a review or edits a listing.
 * Data lives under `.presence/aso/` (git-ignored), next to the online-presence snapshots it builds on.
 *
 *   node scripts/aso.js check
 *   node scripts/aso.js snapshot [--only competitors,keywords,rankings,reviews,first-party] [--resume]
 *   node scripts/aso.js keywords [--store S] [--country C] [--language L] [--seed "x"] [--depth 1..3] [--probe]
 *   node scripts/aso.js rankings [--keyword "x"] [--depth N] [--force]
 *   node scripts/aso.js competitors <resolve|snapshot|changes>
 *   node scripts/aso.js reviews
 *   node scripts/aso.js audit [--locale L] [--json]
 *   node scripts/aso.js lint --store <google-play|app-store> --locale L --field F --text "…"
 *   node scripts/aso.js import --kind <play-search-terms|app-store-search-terms> --file path.csv
 *   node scripts/aso.js experiments | ledger | report [--json] [--snapshot DIR]
 *
 * Common flags: --store, --country, --language, --keyword, --days, --json, --offline, --dry-run, --force,
 * --concurrency, --budget.
 */
const fs = require('node:fs');
const path = require('node:path');

const { PRESENCE_DIR, isoDay } = require('./presence/config');
const play = require('./presence/play');
const { parseArgs } = require('./presence');
const { loadAsoConfig, marketKey, selectMarkets, LISTING_LOCALES } = require('./aso/config');
const collect = require('./aso/collect');
const { loadCompetitorDefinitions } = require('./aso/keywords');
const { createScheduler } = require('./aso/scheduler');
const {
  createFileCache,
  createLayout,
  createRunJournal,
  pruneDirectory,
  pruneJsonl,
  readJson,
  writeFileAtomic,
  writeJsonAtomic,
} = require('./aso/store');
const { createItunesSource } = require('./aso/sources/itunes');
const { createGooglePlaySource } = require('./aso/sources/googlePlay');
const { createAscSource } = require('./aso/sources/asc');
const { importSearchTerms, latestPresenceSnapshot, playPerformance } = require('./aso/firstParty');
const { auditListings, lintListingText } = require('./aso/listing');
const { buildAsoDigest, evaluateState, renderAsoMarkdown } = require('./aso/report');
const { loadState } = require('./aso/state');

const SNAPSHOT_SOURCES = ['competitors', 'keywords', 'rankings', 'reviews', 'first-party'];

function log(message) {
  console.error(message);
}

function emit(flags, data, text) {
  console.log(flags.json ? JSON.stringify(data, null, 2) : text);
}

function buildContext(flags, { now = () => new Date() } = {}) {
  const config = loadAsoConfig();
  const layout = createLayout();
  const hosts = { ...config.collection.hosts };

  if (flags.concurrency) {
    for (const host of Object.keys(hosts)) {
      hosts[host] = { ...hosts[host], concurrency: Number(flags.concurrency) };
    }
  }

  const scheduler = createScheduler({
    hosts,
    budget: Number(flags.budget) || config.collection.requestBudget,
    timeoutMs: config.collection.timeoutMs,
    retries: config.collection.retries,
    baseDelayMs: config.collection.baseDelayMs,
    maxDelayMs: config.collection.maxDelayMs,
    blockAfter: config.collection.blockAfter,
    cache: createFileCache(layout.cacheDir),
    onEvent: (event) => {
      if (flags.verbose) {
        log(
          `  ${event.type} ${event.host} ${event.attempt ?? ''} ${event.status ?? ''} ${event.reason ?? ''}`
        );
      }
    },
  });
  const definitions = loadCompetitorDefinitions();
  const state = loadState({ layout, config, competitorDefinitions: definitions, now: now() });

  return {
    flags,
    config,
    layout,
    scheduler,
    itunes: createItunesSource({ scheduler, config, now }),
    play: createGooglePlaySource({ scheduler, config, now }),
    asc: createAscSource({ config }),
    journal: createRunJournal(layout, { now }),
    competitors: state.competitors,
    state,
    status: readJson(path.join(layout.root, 'status.json'), {}),
    dryRun: Boolean(flags['dry-run']),
    now,
    runId: null,
  };
}

function refreshState(ctx) {
  ctx.state = loadState({
    layout: ctx.layout,
    config: ctx.config,
    competitorDefinitions: loadCompetitorDefinitions(),
    now: ctx.now(),
  });
  ctx.competitors = ctx.state.competitors;
}

function saveStatus(ctx) {
  writeJsonAtomic(path.join(ctx.layout.root, 'status.json'), ctx.status);
}

function startRun(ctx, kind, plan) {
  if (ctx.dryRun) {
    ctx.runId = `dry-run-${kind}`;

    return;
  }

  const resumable = ctx.flags.resume ? ctx.journal.latestUnfinished(kind) : null;

  ctx.runId = resumable?.runId ?? ctx.journal.start(kind, plan);

  if (resumable) {
    log(`Resuming run ${ctx.runId} (${resumable.done.length} units already done).`);
  }
}

function finishRun(ctx) {
  if (!ctx.dryRun) {
    ctx.journal.finish(ctx.runId);
  }
}

const COLLECTORS = {
  competitors: (ctx) => collect.collectCompetitors(ctx),
  keywords: (ctx, markets) => collect.collectKeywords(ctx, markets),
  rankings: (ctx, markets) => collect.collectRankings(ctx, markets),
  reviews: (ctx) => collect.collectReviews(ctx),
  'first-party': (ctx, markets) => collect.collectFirstParty(ctx, markets),
};

async function runSources(ctx, names, markets) {
  const results = {};

  for (const name of names) {
    if (name === 'keywords' || name === 'rankings') {
      refreshState(ctx);
    }

    try {
      results[name] = await COLLECTORS[name](ctx, markets);
    } catch (error) {
      results[name] = { ok: false, error: error.message };
    }

    ctx.status[name] = {
      ok: results[name].ok,
      at: ctx.now().toISOString(),
      ...(results[name].ok ? {} : { error: results[name].error }),
    };

    const marker = results[name].ok ? 'ok     ' : 'FAILED ';

    log(`${marker} ${name}${results[name].ok ? '' : `: ${results[name].error}`}`);

    if (results[name].detail) {
      log(`        ${JSON.stringify(results[name].detail)}`);
    }
  }

  return results;
}

function printPlan(ctx, results) {
  const requests = Object.values(results).reduce(
    (sum, entry) =>
      sum +
      (entry.detail?.observations ?? 0) +
      (entry.detail?.queries ?? 0) +
      (entry.detail?.tracked ?? 0),
    0
  );

  log(
    `\nDry run: about ${requests} units of work planned; nothing was requested or written. Budget ${ctx.scheduler.stats.requests}/${Number(ctx.flags.budget) || ctx.config.collection.requestBudget} requests per run; the iTunes host allows one request every ${ctx.config.collection.hosts['itunes.apple.com'].minIntervalMs} ms.`
  );
}

function candidatesFrom(keywordRows) {
  return (store, language, country) =>
    keywordRows
      .filter(
        (row) =>
          row.store === store &&
          row.language === language &&
          row.country === country &&
          row.opportunity?.value !== null &&
          row.opportunity?.value !== undefined
      )
      .map((row) => ({
        keyword: row.keyword,
        relevance: row.relevance,
        opportunity: row.opportunity.value,
        intent: row.intent,
      }));
}

function runAudit(ctx, { locale = null } = {}) {
  const { keywordRows } = evaluateState(ctx.state, ctx.config, ctx.now());
  const results = auditListings({
    competitors: ctx.competitors,
    candidatesFor: candidatesFrom(keywordRows),
  });

  return locale ? results.filter((entry) => entry.locale === locale) : results;
}

function writeDigest(ctx) {
  const audit = runAudit(ctx);
  const digest = buildAsoDigest({
    state: ctx.state,
    config: ctx.config,
    audit,
    status: ctx.status,
    now: ctx.now(),
  });
  const dir = path.join(
    ctx.layout.snapshotsDir,
    digest.generatedAt.slice(0, 16).replace(/[T:]/g, '-')
  );

  writeJsonAtomic(path.join(dir, 'digest.json'), digest);
  writeFileAtomic(path.join(dir, 'report.md'), `${renderAsoMarkdown(digest)}\n`);
  writeJsonAtomic(path.join(dir, 'review-excerpts.json'), digest.reviewExcerpts);

  return { dir, digest };
}

function prune(ctx) {
  const days = ctx.config.retentionDays;

  pruneJsonl(path.join(ctx.layout.root, 'rankings'), days.rankings, ctx.now().getTime());
  pruneJsonl(ctx.layout.competitorsDir, days.competitors, ctx.now().getTime());
  pruneDirectory(ctx.layout.cacheDir, days.cache, ctx.now().getTime());
}

async function commandSnapshot({ flags }) {
  const ctx = buildContext(flags);
  const only = flags.only ? String(flags.only).split(',') : SNAPSHOT_SOURCES;
  const unknown = only.filter((name) => !SNAPSHOT_SOURCES.includes(name));

  if (unknown.length > 0) {
    throw new Error(
      `Unknown source(s): ${unknown.join(', ')}. Choose from ${SNAPSHOT_SOURCES.join(', ')}.`
    );
  }

  const markets = selectMarkets(ctx.config, {
    store: flags.store,
    country: flags.country,
    language: flags.language,
  });

  if (!flags.offline) {
    startRun(ctx, 'snapshot', { only, markets: markets.map(marketKey) });

    const results = await runSources(
      ctx,
      SNAPSHOT_SOURCES.filter((name) => only.includes(name)),
      markets
    );

    if (ctx.dryRun) {
      printPlan(ctx, results);

      return;
    }

    finishRun(ctx);
    saveStatus(ctx);
    prune(ctx);
    refreshState(ctx);
  }

  const { dir } = writeDigest(ctx);

  log(`\nASO snapshot written to ${path.relative(process.cwd(), dir)}`);
  log(`Read ${path.relative(process.cwd(), path.join(dir, 'report.md'))}`);
}

function singleSource(name) {
  return async ({ flags }) => {
    const ctx = buildContext(flags);
    const markets = selectMarkets(ctx.config, {
      store: flags.store,
      country: flags.country,
      language: flags.language,
    });

    if (flags.offline) {
      throw new Error(
        `${name} needs the network; --offline only works with report, audit, lint, ledger and experiments.`
      );
    }

    startRun(ctx, name, { markets: markets.map(marketKey) });

    const results = await runSources(ctx, [name], markets);

    if (ctx.dryRun) {
      printPlan(ctx, results);

      return;
    }

    finishRun(ctx);
    saveStatus(ctx);

    if (!results[name].ok) {
      process.exitCode = 1;
    }
  };
}

async function commandCompetitors({ positional, flags }) {
  const action = positional[1] ?? 'snapshot';
  const ctx = buildContext(flags);

  if (action === 'changes') {
    const { digest } = writeDigest(ctx);

    emit(
      flags,
      digest.competitors.changes,
      digest.competitors.changes
        .map(
          (change) =>
            `${change.name} (${change.store}): ${change.changes.map((entry) => entry.field).join(', ')}`
        )
        .join('\n') || 'No changes between the latest two snapshots.'
    );

    return;
  }

  if (action === 'resolve') {
    startRun(ctx, 'competitors-resolve', {});

    const { outcome } = await collect.resolveCompetitors(ctx, { write: Boolean(flags.write) });

    emit(
      flags,
      outcome,
      outcome
        .map(
          (entry) =>
            `${entry.level.padEnd(10)} ${entry.id} ${entry.store} ${entry.appId ?? ''} ${entry.title ?? ''}`
        )
        .join('\n')
    );

    if (!ctx.dryRun && flags.write) {
      log(
        '\nVerified ids are cached in .presence/aso/competitors/resolved.json. To pin them in the repo, copy them into scripts/aso/data/competitors.json.'
      );
    }

    finishRun(ctx);

    return;
  }

  if (action !== 'snapshot') {
    throw new Error('Usage: aso competitors <resolve|snapshot|changes>');
  }

  await singleSource('competitors')({ flags });
}

function commandAudit({ flags }) {
  const ctx = buildContext(flags);
  const results = runAudit(ctx, { locale: flags.locale ?? null });
  const lines = [];

  for (const entry of results) {
    const issues = entry.findings.filter((finding) => finding.severity !== 'note');

    lines.push(
      `## ${entry.store} ${entry.locale}: ${issues.length} findings, keyword evidence ${entry.evidenceAvailable ? 'yes' : 'none yet'}`
    );

    for (const issue of issues) {
      lines.push(`  ${issue.severity.toUpperCase()} ${issue.field}: ${issue.message}`);
    }

    for (const proposal of entry.proposals.filter((item) => !item.needsAuthoring)) {
      lines.push(
        `  PROPOSAL ${proposal.field}: ${proposal.current}  ->  ${proposal.proposed}  (${proposal.bytes}/${proposal.limit} bytes)`
      );
    }

    for (const slot of entry.proposals.filter((item) => item.needsAuthoring)) {
      lines.push(
        `  AUTHOR ${slot.field}: ${slot.remaining} characters free; work in: ${slot.targetKeywords.join(', ')}`
      );
    }
  }

  emit(flags, results, lines.join('\n'));
}

function commandLint({ flags }) {
  const { store, locale, field } = flags;

  if (!store || !locale || !field || typeof flags.text !== 'string') {
    throw new Error(
      'Usage: aso lint --store <google-play|app-store> --locale <locale> --field <field> --text "…"'
    );
  }

  const result = lintListingText({
    store,
    locale,
    field,
    text: flags.text,
    competitors: loadCompetitorDefinitions(),
  });

  emit(
    flags,
    result,
    `${result.ok ? 'ok' : 'PROBLEM'}: ${result.length} characters, ${result.bytes} bytes${result.limit ? ` (limit ${result.limit})` : ''}\n${result.findings.map((finding) => `  ${finding.severity.toUpperCase()} ${finding.message}`).join('\n')}`
  );
  process.exitCode = result.ok ? 0 : 1;
}

function commandImport({ flags }) {
  if (!flags.kind || !flags.file) {
    throw new Error(
      'Usage: aso import --kind <play-search-terms|app-store-search-terms> --file path.csv'
    );
  }

  const result = importSearchTerms({
    dir: createLayout().importsDir,
    file: path.resolve(String(flags.file)),
    kind: String(flags.kind),
  });

  console.log(
    `${result.duplicate ? 'Already imported' : 'Imported'} ${result.rows} rows -> ${path.relative(process.cwd(), result.target)}`
  );
}

function commandReport({ flags }) {
  if (flags.snapshot) {
    const dir = path.resolve(String(flags.snapshot));
    const file = path.join(dir, flags.json ? 'digest.json' : 'report.md');

    console.log(fs.readFileSync(file, 'utf8'));

    return;
  }

  const ctx = buildContext(flags);
  const audit = runAudit(ctx);
  const digest = buildAsoDigest({
    state: ctx.state,
    config: ctx.config,
    audit,
    status: ctx.status,
    now: ctx.now(),
  });

  console.log(flags.json ? JSON.stringify(digest, null, 2) : renderAsoMarkdown(digest));
}

function commandExperiments({ flags }) {
  const ctx = buildContext(flags);
  const digest = buildAsoDigest({
    state: ctx.state,
    config: ctx.config,
    audit: runAudit(ctx),
    status: ctx.status,
    now: ctx.now(),
  });

  emit(
    flags,
    digest.experiments,
    digest.experiments
      .map(
        (entry) =>
          `- [${entry.blocked ? 'blocked' : entry.status}] ${entry.id} (${entry.store}): ${entry.hypothesis}`
      )
      .join('\n')
  );
}

function commandLedger({ flags }) {
  const ctx = buildContext(flags);
  const digest = buildAsoDigest({
    state: ctx.state,
    config: ctx.config,
    audit: [],
    status: ctx.status,
    now: ctx.now(),
  });
  const { entries, due } = digest.ledger;
  const lines = [`${entries.length} app store ledger entries, ${due.length} due for review.`];

  for (const review of due) {
    lines.push(
      `- ${review.target} (shipped ${review.shipped}): ranking ${review.ranking.verdict}; ${review.ranking.note}`
    );

    if (review.conversion) {
      lines.push(
        `  conversion ${review.conversion.sufficient ? 'comparable' : `not comparable: ${review.conversion.insufficientBecause}`}`
      );
    }
  }

  emit(flags, digest.ledger, lines.join('\n'));
}

/** Says what works and exactly what to do about what does not. Never prints a secret. */
async function commandCheck({ flags }) {
  const ctx = buildContext({ ...flags, 'dry-run': false });
  let failures = 0;
  const report = (ok, label, detail, { required = true } = {}) => {
    let level = 'ok     ';

    if (!ok) {
      level = required ? 'MISSING' : 'optional';
    }

    console.log(`${level} ${label}${detail ? `: ${detail}` : ''}`);
    failures += ok || !required ? 0 : 1;
  };

  report(true, 'node', process.version);

  try {
    require.resolve('google-play-scraper');
    report(true, 'google-play-scraper', 'installed (dev dependency)');
  } catch {
    report(false, 'google-play-scraper', 'not installed: run npm install');
  }

  report(
    Boolean(ctx.config.appStoreId),
    'App Store id',
    ctx.config.appStoreId ??
      'none in eas.json (submit.production.ios.ascAppId) or MUSCLOG_ASO_APP_STORE_ID'
  );

  try {
    const live = await ctx.itunes.lookup({ id: ctx.config.appStoreId, country: 'us' });

    report(
      true,
      'iTunes Search/Lookup API',
      live.length > 0
        ? 'reachable, Musclog is on the public App Store'
        : 'reachable; Musclog is not on the public App Store yet (TestFlight), so its own iOS ranks read "not listed" and competitor intelligence still works'
    );
  } catch (error) {
    report(false, 'iTunes Search/Lookup API', collect.describeError(error));
  }

  try {
    const terms = await ctx.itunes.hints({ term: 'workout tr', country: 'us' });

    report(
      terms.length > 0,
      'Apple search hints (unofficial, autocomplete)',
      `${terms.length} suggestions`,
      { required: false }
    );
  } catch (error) {
    report(false, 'Apple search hints (unofficial, autocomplete)', collect.describeError(error), {
      required: false,
    });
  }

  try {
    const app = await ctx.play.app({
      appId: ctx.config.playPackage,
      country: 'us',
      language: 'en',
    });

    report(true, 'Google Play public storefront', `${app.title}, installs ${app.installs}`);
  } catch (error) {
    report(false, 'Google Play public storefront', collect.describeError(error));
  }

  try {
    const suggestions = await ctx.play.suggest({
      term: 'workout tr',
      country: 'us',
      language: 'en',
    });

    report(suggestions.length > 0, 'Google Play autocomplete', `${suggestions.length} suggestions`);
  } catch (error) {
    report(false, 'Google Play autocomplete', collect.describeError(error));
  }

  const auth = await ctx.asc.authStatus();

  report(
    auth.status === 'ok',
    `asc profile "${ctx.config.ascProfile}"`,
    auth.status === 'ok'
      ? 'signed in (read-only calls only)'
      : `${auth.reason}. Run scripts/setup-asc.sh (docs/APP_STORE.md); public data works without it`,
    { required: false }
  );

  const ads = ctx.config.asc;

  report(
    Boolean(ads.adsProfile && ads.adAccount && ads.genre),
    'Apple Ads popularity (optional)',
    ads.adsProfile && ads.adAccount && ads.genre
      ? `profile ${ads.adsProfile}, account ${ads.adAccount}, genre ${ads.genre}`
      : 'not configured: iOS popularity falls back to the autocomplete heuristic. See docs/APP_STORE.md → ASO',
    { required: false }
  );

  try {
    const health = await play.fetchReleaseHealth({ profile: ctx.config.playProfile });

    report(
      true,
      'Google Play (gplay)',
      `profile ${ctx.config.playProfile}${health.error ? `, health: ${health.error}` : ''}`,
      { required: false }
    );
  } catch (error) {
    report(false, 'Google Play (gplay)', error.message.split('\n')[0], { required: false });
  }

  const presence = latestPresenceSnapshot();

  report(
    Boolean(presence),
    'online-presence snapshot',
    presence
      ? `${presence.name} (Search Console queries and Play store performance are reused)`
      : 'none yet: npm run presence:snapshot (optional)',
    { required: false }
  );

  const performance = playPerformance(presence);

  report(
    performance.status === 'ok',
    'Play store performance (conversion)',
    performance.status === 'ok' ? 'available' : performance.reason,
    { required: false }
  );
  report(
    fs.existsSync(path.join(process.cwd(), 'android', 'play', 'metadata', 'en-US', 'title.txt')) &&
      fs.existsSync(path.join(process.cwd(), 'ios', 'appstore', 'listing-extra.json')),
    'listing files in the repo',
    `${LISTING_LOCALES.length} locales`
  );
  console.log(
    `\nData directory: ${path.relative(process.cwd(), ctx.layout.root)} (git-ignored). Markets: ${ctx.config.markets.length}.`
  );
  process.exitCode = failures > 0 ? 1 : 0;
}

const COMMANDS = {
  check: commandCheck,
  snapshot: commandSnapshot,
  keywords: singleSource('keywords'),
  rankings: singleSource('rankings'),
  competitors: commandCompetitors,
  reviews: singleSource('reviews'),
  audit: commandAudit,
  lint: commandLint,
  import: commandImport,
  experiments: commandExperiments,
  ledger: commandLedger,
  report: commandReport,
};

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  const asked = parsed.positional[0];
  const wantsHelp = Boolean(parsed.flags.help) || asked === 'help';
  const command = wantsHelp ? undefined : COMMANDS[asked];

  if (!command) {
    console.log(
      `Usage: node scripts/aso.js <${Object.keys(COMMANDS).join('|')}> [options]\nSee the header of scripts/aso.js and docs/ONLINE_PRESENCE.md → App store optimization.`
    );
    process.exitCode = asked && !wantsHelp ? 1 : 0;

    return;
  }

  fs.mkdirSync(path.join(PRESENCE_DIR, 'aso'), { recursive: true });
  await command(parsed);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`error: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { buildContext, candidatesFrom, isoDay };
