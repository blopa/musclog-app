/**
 * Collection: the only module that talks to the sources and writes observations. Each collector returns
 * `{ ok, detail }` or `{ ok: false, error }` so one failing source never loses the others, appends to the
 * stores instead of overwriting, honours the run journal (`--resume`) and the scheduler's budget, and with
 * `ctx.dryRun` only counts the requests it would make.
 *
 * Everything here is read-only towards the stores: it searches, looks up and reads public pages, and the
 * `asc`/`gplay` calls it makes are on the read-only allowlists.
 */
const path = require('node:path');

const { localeForMarket, marketKey } = require('./config');
const { buildCompetitorSnapshot, pickCompetitor, reconstruct } = require('./competitors');
const {
  firstPartyKeywordSignals,
  latestPresenceSnapshot,
  mergeOverviewHistory,
  playPerformance,
} = require('./firstParty');
const {
  emptyKeywordRecord,
  extractPhrases,
  classifyKeyword,
  mergeKeywordObservation,
  normalizeKeyword,
  seedsFor,
} = require('./keywords');
const { observationKey, observeMarket, seriesKey } = require('./rankings');
const { mergeReviewArchive } = require('./reviews');
const { appendUnique, monthOf, readJson, readJsonl, writeJsonAtomic } = require('./store');

const HOUR_MS = 3_600_000;
const TOP_ENRICHED = 10;
const PROBE_MIN_PREFIX = 3;

const isStop = (error) => error && (error.code === 'blocked' || error.code === 'budget');

function describeError(error) {
  return error?.message ?? String(error);
}

/** `--keyword` wins; otherwise the language's seeds plus the best terms discovery found in this market. */
function trackedKeywords(ctx, market) {
  if (ctx.flags.keyword) {
    return [String(ctx.flags.keyword)];
  }

  const seeds = seedsFor(market.language);
  const record = readJson(ctx.layout.keywordsFile(market.store, marketKey(market).split(':')[1]));
  const discovered = Object.values(record?.keywords ?? {})
    .map((entry) => ({
      entry,
      classification: classifyKeyword(entry.keyword, {
        language: market.language,
        competitors: ctx.competitors,
      }),
    }))
    .filter(
      ({ classification }) =>
        classification.relevance >= 0.5 && classification.intent !== 'navigational'
    )
    .sort(
      (a, b) =>
        Math.min(
          ...(a.entry.autocomplete.length ? a.entry.autocomplete.map((x) => x.position) : [99])
        ) -
          Math.min(
            ...(b.entry.autocomplete.length ? b.entry.autocomplete.map((x) => x.position) : [99])
          ) || b.classification.relevance - a.classification.relevance
    )
    .slice(0, ctx.config.trackTop)
    .map(({ entry }) => entry.keyword);
  const merged = new Map();

  for (const term of [...seeds, ...discovered]) {
    merged.set(normalizeKeyword(term, market.language).key, term);
  }

  return [...merged.values()];
}

function expansions(seed, language, depth) {
  const queries = [seed];

  if (depth >= 2) {
    const modifiers = (require('./data/lexicon.json').modifiers[language] ?? []).slice(0, 3);

    queries.push(...modifiers.map((word) => `${seed} ${word}`));
  }

  if (depth >= 3) {
    queries.push(...'abcdefghijklmnopqrstuvwxyz'.split('').map((letter) => `${seed} ${letter}`));
  }

  return queries;
}

function suggestFor(ctx, market) {
  return market.store === 'app-store'
    ? (term) => ctx.itunes.hints({ term, country: market.country })
    : (term) => ctx.play.suggest({ term, country: market.country, language: market.language });
}

/** The shortest prefix of `term` (3 characters up) at which a store's autocomplete lists it in its top ten. */
async function probePrefix(term, suggest, language) {
  const target = normalizeKeyword(term, language).key;
  const chars = [...term];

  for (let length = PROBE_MIN_PREFIX; length <= chars.length; length += 1) {
    const suggestions = await suggest(chars.slice(0, length).join(''));

    if (suggestions.some((entry) => normalizeKeyword(entry, language).key === target)) {
      return length;
    }
  }

  return null;
}

async function collectKeywords(ctx, markets) {
  const detail = { markets: 0, queries: 0, terms: 0, probed: 0, stopped: [] };
  const signals = firstPartyKeywordSignals({
    presence: latestPresenceSnapshot(),
    importsDir: ctx.layout.importsDir,
  });
  const depth = Number(ctx.flags.depth) || 1;

  for (const market of markets) {
    const file = ctx.layout.keywordsFile(market.store, `${market.country}-${market.language}`);
    const record =
      readJson(file) ?? emptyKeywordRecord(market.store, market.country, market.language);
    const seeds = ctx.flags.seed ? [String(ctx.flags.seed)] : seedsFor(market.language);
    const queries = seeds.flatMap((seed) => expansions(seed, market.language, depth));

    if (ctx.dryRun) {
      detail.queries += queries.length;
      detail.markets += 1;
      continue;
    }

    const at = ctx.now().toISOString();
    const suggest = suggestFor(ctx, market);
    let stopped = false;

    for (const seed of seeds) {
      mergeKeywordObservation(record, {
        keyword: seed,
        language: market.language,
        source: 'seed',
        at,
      });
    }

    for (const query of queries) {
      try {
        const suggestions = await suggest(query);

        detail.queries += 1;
        suggestions.forEach((term, position) =>
          mergeKeywordObservation(record, {
            keyword: term,
            language: market.language,
            source: 'autocomplete',
            at,
            position,
            query,
          })
        );
      } catch (error) {
        if (isStop(error)) {
          detail.stopped.push(`${marketKey(market)}: ${describeError(error)}`);
          stopped = true;
          break;
        }
      }
    }

    if (market.language === 'en') {
      for (const signal of signals) {
        mergeKeywordObservation(record, {
          keyword: signal.keyword,
          language: 'en',
          source: signal.source,
          at,
        });
      }

      const competitorTexts = Object.values(ctx.state?.competitorRecords ?? {})
        .map((records) => reconstruct(records))
        .filter(Boolean)
        .map((latest) =>
          [latest.text.title, latest.text.subtitle, latest.text.description]
            .filter(Boolean)
            .join('. ')
        );

      for (const { phrase } of extractPhrases(competitorTexts, 'en', { minDocuments: 3 }).slice(
        0,
        200
      )) {
        if (
          classifyKeyword(phrase, { language: 'en', competitors: ctx.competitors }).relevance >= 0.5
        ) {
          mergeKeywordObservation(record, {
            keyword: phrase,
            language: 'en',
            source: 'competitor-metadata',
            at,
          });
        }
      }
    }

    if (ctx.flags.probe && !stopped) {
      const top = Object.values(record.keywords)
        .filter(
          (entry) =>
            classifyKeyword(entry.keyword, {
              language: market.language,
              competitors: ctx.competitors,
            }).relevance >= 0.5 && !entry.probe
        )
        .slice(0, Number(ctx.flags['probe-top']) || 10);

      for (const entry of top) {
        try {
          entry.probe = {
            at,
            minPrefixLen: await probePrefix(entry.keyword, suggest, market.language),
          };
          detail.probed += 1;
        } catch (error) {
          if (isStop(error)) {
            detail.stopped.push(`${marketKey(market)}: ${describeError(error)}`);
            break;
          }
        }
      }
    }

    record.updatedAt = at;
    writeJsonAtomic(file, record);
    detail.markets += 1;
    detail.terms += Object.keys(record.keywords).length;
  }

  return { ok: detail.stopped.length === 0 || detail.queries > 0, detail };
}

/** Adds rating counts and install ranges to a Play result list from cached `app()` lookups. */
async function enrichPlayResults(ctx, market, results) {
  const enriched = [];

  for (const result of results) {
    if (result.rank > TOP_ENRICHED) {
      enriched.push(result);
      continue;
    }

    try {
      const detail = await ctx.play.app({
        appId: result.appId,
        country: market.country,
        language: market.language,
      });

      enriched.push({
        ...result,
        ratingCount: detail.ratingCount,
        installsMin: detail.installsMin,
        rating: detail.rating,
      });
    } catch (error) {
      if (isStop(error)) {
        enriched.push(result);
        continue;
      }

      enriched.push(result);
    }
  }

  return enriched;
}

function recentObservationKeys(ctx, store, market) {
  const recent = new Set();
  const cutoff = ctx.now().getTime() - ctx.config.collection.minObservationHours * HOUR_MS;

  if (ctx.flags.force) {
    return recent;
  }

  const month = monthOf(ctx.now().toISOString());

  for (const row of readJsonl(
    ctx.layout.rankingsFile(store, `${market.country}-${market.language}`, month)
  )) {
    if (Date.parse(row.collectedAt) >= cutoff) {
      recent.add(seriesKey(row));
    }
  }

  return recent;
}

async function collectRankings(ctx, markets) {
  const detail = { markets: 0, observations: 0, failed: 0, notListed: 0, skipped: 0, stopped: [] };

  for (const market of markets) {
    const keywords = trackedKeywords(ctx, market);
    const depth = Number(ctx.flags.depth) || ctx.config.rankDepth[market.store];
    const ownIds =
      market.store === 'app-store'
        ? [ctx.config.appStoreId, ctx.config.bundleId].filter(Boolean)
        : [ctx.config.playPackage];

    if (ctx.dryRun) {
      detail.observations += keywords.length;
      detail.markets += 1;
      continue;
    }

    const locale = localeForMarket(market);
    const lang = `${market.language}_${market.country}`;
    const search =
      market.store === 'app-store'
        ? (term) =>
            ctx.itunes.search({
              term,
              country: market.country,
              lang: market.country === locale.country ? locale.lang : lang,
              limit: depth,
            })
        : async (term) =>
            enrichPlayResults(
              ctx,
              market,
              await ctx.play.search({
                term,
                country: market.country,
                language: market.language,
                num: depth,
              })
            );
    const isListed =
      market.store === 'app-store'
        ? async () =>
            (await ctx.itunes.lookup({ id: ctx.config.appStoreId, country: market.country }))
              .length > 0
        : async () => true;
    const marketId = `${market.country}-${market.language}`;
    const recentKeys = recentObservationKeys(ctx, market.store, market);
    const { observations, stopped } = await observeMarket({
      store: market.store,
      market,
      keywords,
      ownIds,
      depth,
      search,
      isListed,
      runId: ctx.runId,
      now: ctx.now,
      topStored: ctx.config.topResultsStored,
      recentKeys,
      isDone: (key) => ctx.journal.load(ctx.runId)?.done.includes(`rank|${key}`) ?? false,
      onObservation: (observation, key) => {
        appendUnique(
          ctx.layout.rankingsFile(market.store, marketId, monthOf(observation.collectedAt)),
          [observation],
          observationKey
        );
        ctx.journal.markDone(ctx.runId, `rank|${key}`);
      },
    });

    detail.markets += 1;
    detail.observations += observations.length;
    detail.failed += observations.filter((row) => row.status === 'failed').length;
    detail.notListed += observations.filter((row) => row.status === 'not_listed').length;
    detail.skipped += keywords.length - observations.length;

    if (stopped) {
      detail.stopped.push(`${marketKey(market)}: ${stopped}`);
    }
  }

  const ok = detail.observations > 0 || ctx.dryRun || detail.skipped > 0;

  return ok
    ? { ok: true, detail }
    : { ok: false, error: detail.stopped.join('; ') || 'No observation collected.', detail };
}

function resolvedFile(ctx) {
  return path.join(ctx.layout.competitorsDir, 'resolved.json');
}

/** Finds each competitor's store ids (pinned in the data file, else resolved by name and developer once). */
async function resolveCompetitors(ctx, { write = false } = {}) {
  const resolved = readJson(resolvedFile(ctx), { schema: 1, resolved: {} });
  const outcome = [];

  for (const definition of ctx.competitors) {
    for (const store of definition.platforms ?? ['app-store', 'google-play']) {
      const pinned = store === 'app-store' ? definition.appStoreId : definition.playId;
      const cached = resolved.resolved[definition.id]?.[store];

      if (pinned || cached?.level === 'verified') {
        outcome.push({
          id: definition.id,
          store,
          appId: pinned ?? cached.appId,
          level: pinned ? 'pinned' : 'verified',
        });
        continue;
      }

      if (ctx.dryRun) {
        outcome.push({ id: definition.id, store, appId: null, level: 'planned' });
        continue;
      }

      try {
        const results =
          store === 'app-store'
            ? await ctx.itunes.search({
                term: definition.query,
                country: 'us',
                lang: 'en_us',
                limit: 10,
              })
            : await ctx.play.search({
                term: definition.query,
                country: 'us',
                language: 'en',
                num: 10,
              });
        const match = pickCompetitor(definition, results);

        if (match) {
          resolved.resolved[definition.id] = {
            ...resolved.resolved[definition.id],
            [store]: {
              appId: match.candidate.appId,
              level: match.level,
              title: match.candidate.title,
              developer: match.candidate.developer,
              resolvedAt: ctx.now().toISOString(),
            },
          };
          outcome.push({
            id: definition.id,
            store,
            appId: match.candidate.appId,
            level: match.level,
            title: match.candidate.title,
          });
        } else {
          outcome.push({ id: definition.id, store, appId: null, level: 'not-found' });
        }
      } catch (error) {
        outcome.push({
          id: definition.id,
          store,
          appId: null,
          level: 'failed',
          error: describeError(error),
        });

        if (isStop(error)) {
          break;
        }
      }
    }
  }

  if (!ctx.dryRun) {
    writeJsonAtomic(resolvedFile(ctx), resolved);
  }

  return { resolved, outcome, write };
}

async function snapshotCompetitor(ctx, store, appId) {
  const file = ctx.layout.competitorFile(store, appId);
  const records = readJsonl(file);
  const last = records.at(-1);
  const today = ctx.now().toISOString().slice(0, 10);

  if (last && last.collectedAt.slice(0, 10) === today && !ctx.flags.force) {
    return 'skipped';
  }

  let app;

  if (store === 'app-store') {
    [app] = await ctx.itunes.lookup({ id: appId, country: 'us' });

    if (app) {
      app.subtitle = await ctx.itunes.subtitle({ appId, country: 'us' }).catch(() => null);
    }
  } else {
    app = await ctx.play.app({ appId, country: 'us', language: 'en' });
  }

  if (!app) {
    return 'not-found';
  }

  const snapshot = buildCompetitorSnapshot(app, {
    previous: records.length > 0 ? reconstruct(records) : null,
    collectedAt: ctx.now().toISOString(),
    country: 'us',
  });

  appendUnique(file, [snapshot], (row) => row.collectedAt);

  return 'added';
}

async function collectCompetitors(ctx) {
  const { outcome } = await resolveCompetitors(ctx);
  const detail = { tracked: 0, added: 0, skipped: 0, notFound: 0, failed: [], unresolved: [] };

  for (const entry of outcome) {
    if (!entry.appId) {
      detail.unresolved.push(`${entry.id} (${entry.store}): ${entry.level}`);
      continue;
    }

    detail.tracked += 1;

    if (ctx.dryRun) {
      continue;
    }

    try {
      const result = await snapshotCompetitor(ctx, entry.store, entry.appId);

      detail.added += result === 'added' ? 1 : 0;
      detail.skipped += result === 'skipped' ? 1 : 0;
      detail.notFound += result === 'not-found' ? 1 : 0;
    } catch (error) {
      detail.failed.push(`${entry.id} (${entry.store}): ${describeError(error)}`);

      if (isStop(error)) {
        break;
      }
    }
  }

  return ctx.dryRun || (detail.tracked > 0 && detail.failed.length < detail.tracked)
    ? { ok: true, detail }
    : { ok: false, error: detail.failed[0] ?? 'No competitor could be resolved.', detail };
}

function saveReviews(ctx, store, appId, reviews) {
  const file = ctx.layout.reviewsFile(store, appId);
  const archive = readJson(file, { schema: 1, reviews: [] });
  const merged = mergeReviewArchive(archive.reviews, reviews).slice(0, 2_000);

  writeJsonAtomic(
    file,
    { schema: 1, store, appId, updatedAt: ctx.now().toISOString(), reviews: merged },
    { pretty: false }
  );

  return reviews.length;
}

async function collectReviews(ctx) {
  const detail = { own: {}, competitors: 0, reviews: 0, failed: [] };
  const own = await ctx.asc.reviews(ctx.config.appStoreId);

  detail.own['app-store'] = own.status === 'ok' ? own.data.length : `unavailable: ${own.reason}`;

  if (own.status === 'ok' && !ctx.dryRun) {
    saveReviews(ctx, 'app-store', ctx.config.appStoreId, own.data);
  }

  const { outcome } = await resolveCompetitors(ctx);

  for (const entry of outcome.filter((item) => item.appId)) {
    if (ctx.dryRun) {
      detail.competitors += 1;
      continue;
    }

    try {
      const reviews =
        entry.store === 'app-store'
          ? await ctx.itunes.reviews({ appId: entry.appId, country: 'us', pages: 2 })
          : await ctx.play.reviews({ appId: entry.appId, country: 'us', language: 'en', num: 100 });

      detail.reviews += saveReviews(ctx, entry.store, entry.appId, reviews);
      detail.competitors += 1;
    } catch (error) {
      detail.failed.push(`${entry.id} (${entry.store}): ${describeError(error)}`);

      if (isStop(error)) {
        break;
      }
    }
  }

  return detail.competitors > 0 || own.status === 'ok'
    ? { ok: true, detail }
    : { ok: false, error: detail.failed[0] ?? 'No review source answered.', detail };
}

function popularityValue(row) {
  for (const field of ['popularity', 'popularityScore', 'searchPopularity', 'demand']) {
    if (Number.isFinite(Number(row[field])) && row[field] !== null) {
      return Number(row[field]);
    }
  }

  return null;
}

async function collectFirstParty(ctx, markets) {
  const detail = {
    presence: null,
    playOverviewDays: null,
    apple: {},
    applePopularity: 'not attempted',
  };
  const presence = latestPresenceSnapshot();

  detail.presence = presence ? presence.name : 'none: run npm run presence:snapshot';

  const performance = playPerformance(presence);

  if (performance.status === 'ok' && !ctx.dryRun) {
    const history = mergeOverviewHistory(
      ctx.layout.firstPartyFile('play-overview'),
      performance.overall
    );

    detail.playOverviewDays = Object.keys(history.days).length;
  }

  if (ctx.dryRun) {
    return { ok: true, detail };
  }

  const live = await ctx.itunes
    .lookup({ id: ctx.config.appStoreId, country: 'us' })
    .catch(() => []);

  ctx.status['app-store-live'] =
    live.length > 0
      ? { status: 'ok', ok: true, at: ctx.now().toISOString() }
      : {
          status: 'unavailable',
          ok: false,
          at: ctx.now().toISOString(),
          reason:
            'Musclog is not on the public App Store yet (TestFlight only), so own iOS ranks read not_listed.',
        };
  detail.apple.live = live.length > 0;

  const requests = await ctx.asc.analyticsRequests(ctx.config.appStoreId);

  detail.apple.analytics = requests.status === 'ok' ? 'request list readable' : requests.reason;
  ctx.status['apple-analytics'] =
    requests.status === 'ok'
      ? { status: 'ok', ok: true, requests: requests.data }
      : { status: 'unavailable', reason: requests.reason, ok: false };

  const iosMarkets = markets.filter((market) => market.store === 'app-store' && !market.extra);
  const popularity = readJson(ctx.layout.firstPartyFile('apple-popularity'), {});
  let attempted = 0;

  for (const market of iosMarkets) {
    const keywords = trackedKeywords(ctx, market);
    const answer = await ctx.asc.popularity({
      keywords,
      country: market.country,
      genre: ctx.config.asc.genre,
      appId: ctx.config.appStoreId,
    });

    attempted += 1;

    if (answer.status !== 'ok') {
      detail.applePopularity = answer.reason;
      ctx.status['apple-ads'] = { status: 'unavailable', reason: answer.reason, ok: false };
      break;
    }

    const bucket = (popularity[marketKey(market)] ??= {});

    for (const row of answer.data.rows) {
      const value = popularityValue(row);

      if (value !== null) {
        bucket[normalizeKeyword(row.keyword ?? row.term, market.language).key] = {
          value,
          source: 'apple-ads',
          at: ctx.now().toISOString(),
        };
      }
    }

    detail.applePopularity = 'ok';
    ctx.status['apple-ads'] = { status: 'ok', ok: true };
  }

  if (attempted > 0 && detail.applePopularity === 'ok') {
    writeJsonAtomic(ctx.layout.firstPartyFile('apple-popularity'), popularity, { pretty: false });
  }

  return { ok: true, detail };
}

module.exports = {
  collectCompetitors,
  collectFirstParty,
  collectKeywords,
  collectRankings,
  collectReviews,
  describeError,
  enrichPlayResults,
  expansions,
  probePrefix,
  resolveCompetitors,
  trackedKeywords,
};
