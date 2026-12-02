/**
 * Audit of the store listing files in the repo against the keyword research, and linting of proposed
 * text. Reads `android/play/metadata/<locale>/` and `ios/appstore/` (the committed listing the publishing
 * scripts push) and NEVER writes them: proposals are data for the skill and the owner to review.
 *
 * Indexed fields differ by store. Apple indexes the name, the subtitle and the keyword field (the
 * description and promotional text are for conversion, not search). Google Play indexes the title, the
 * short description and the full description, the title most.
 */
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const { REPO_ROOT } = require('../presence/config');
const { LISTING_LOCALES } = require('./config');
const { fold, normalizeKeyword, singularize, tokenize, classifyKeyword } = require('./keywords');
const lexicon = require('./data/lexicon.json');

const LIMITS = {
  'google-play': { title: 30, short: 80, full: 4000 },
  'app-store': { name: 30, subtitle: 30, keywords: 100, promotionalText: 170, description: 4000 },
};

const ALLOWED_THIRD_PARTY = ['strong', 'hevy', 'fitnotes'];
const IMPORT_WORDS =
  /(import|importa|importe|importar|importieren|importeren|импорт|i[çc]e aktar|importuj|importer)/i;
const WORD_START = '(?<![\\p{L}\\p{N}_])';
const WORD_END = '(?![\\p{L}\\p{N}_])';
const wholeWord = (alternatives) =>
  new RegExp(`${WORD_START}(?:${alternatives.join('|')})${WORD_END}`, 'iu');
const FREE_WORDS = wholeWord([
  'free',
  'gratis',
  'gratuit',
  'gratuito',
  'kostenlos',
  'darmo',
  'ucretsiz',
  'ücretsiz',
  'grátis',
  'бесплатн\\p{L}*',
]);
const SUPERLATIVE_WORDS = new RegExp(
  `#1|${
    wholeWord([
      'best',
      'mejor',
      'beste',
      'meilleur\\p{L}*',
      'migliore',
      'najlepsz\\p{L}*',
      'en iyi',
      'лучш\\p{L}*',
    ]).source
  }`,
  'iu'
);
const MIN_KEYWORD_TOKEN = 3;
const SHORT_TOKENS_KEPT = new Set(['rpe', '1rm', 'ai', 'ia', 'ki']);
const KEEP_RELEVANCE = 0.5;

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8').replace(/\r?\n$/, '');
  } catch {
    return null;
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function readPlayListing(locale, root = REPO_ROOT) {
  const dir = path.join(root, 'android', 'play', 'metadata', locale);

  return {
    title: readText(path.join(dir, 'title.txt')),
    short: readText(path.join(dir, 'short_description.txt')),
    full: readText(path.join(dir, 'full_description.txt')),
  };
}

function latestVersionDir(root) {
  const base = path.join(root, 'ios', 'appstore', 'metadata', 'version');

  try {
    return fs
      .readdirSync(base)
      .filter((name) => /^\d+\.\d+\.\d+/.test(name))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .at(-1);
  } catch {
    return null;
  }
}

function readAppleListing(appleLocale, root = REPO_ROOT) {
  const base = path.join(root, 'ios', 'appstore');
  const info = readJson(path.join(base, 'metadata', 'app-info', `${appleLocale}.json`)) ?? {};
  const version = latestVersionDir(root);
  const versioned = version
    ? (readJson(path.join(base, 'metadata', 'version', version, `${appleLocale}.json`)) ?? {})
    : {};
  const extra = readJson(path.join(base, 'listing-extra.json'))?.[appleLocale] ?? {};

  return {
    name: info.name ?? null,
    subtitle: info.subtitle ?? extra.subtitle ?? null,
    keywords: versioned.keywords ?? extra.keywords ?? null,
    promotionalText: versioned.promotionalText ?? null,
    description: versioned.description ?? null,
    version: version ?? null,
  };
}

const byteLength = (text) => Buffer.byteLength(String(text ?? ''), 'utf8');

function finding(severity, store, locale, field, code, message) {
  return { severity, store, locale, field, code, message };
}

function mentionsCompetitor(text, competitors) {
  const padded = ` ${tokenize(text).join(' ')} `;

  return competitors.filter((entry) => {
    const brand = tokenize(entry.name).join(' ');

    return brand.length > 2 && padded.includes(` ${brand} `);
  });
}

/** Length and policy checks of one piece of listing text. Shared by the audit and `aso lint`. */
function lintListingText({ store, locale, field, text, competitors = [] }) {
  const limit = LIMITS[store]?.[field] ?? null;
  const value = String(text ?? '');
  const findings = [];
  const add = (severity, code, message) =>
    findings.push(finding(severity, store, locale, field, code, message));

  if (limit !== null && value.length > limit) {
    add('error', 'too-long', `${value.length} characters, limit ${limit}.`);
  }

  if (store === 'app-store' && field === 'keywords') {
    if (byteLength(value) > limit && value.length <= limit) {
      add(
        'warn',
        'bytes-over-limit',
        `${byteLength(value)} bytes in UTF-8 (${value.length} characters). Apple's reference states the limit in bytes; App Store Connect is the final validator.`
      );
    }

    if (/,\s/.test(value)) {
      add('warn', 'space-after-comma', 'A space after a comma spends keyword budget.');
    }

    if (/,,|^,|,$/.test(value)) {
      add('warn', 'empty-segment', 'Empty keyword segment.');
    }
  }

  const isSearchCopy =
    (store === 'google-play' && ['title', 'short'].includes(field)) ||
    (store === 'app-store' && ['name', 'subtitle'].includes(field));

  if (isSearchCopy && FREE_WORDS.test(value)) {
    add(
      'warn',
      'free-in-title',
      'Title and short description carry no "free" (docs/GOOGLE_PLAY.md).'
    );
  }

  if (SUPERLATIVE_WORDS.test(value) && !/promotional/i.test(field)) {
    add('warn', 'superlative', 'No "best" or "#1" claims (docs/GOOGLE_PLAY.md).');
  }

  for (const competitor of mentionsCompetitor(value, competitors)) {
    const allowed = ALLOWED_THIRD_PARTY.includes(tokenize(competitor.name)[0]);
    const importLine = value
      .split('\n')
      .filter((line) => mentionsCompetitor(line, [competitor]).length > 0);

    if (!allowed || !importLine.every((line) => IMPORT_WORDS.test(line))) {
      add(
        'error',
        'competitor-name',
        `Names a competitor (${competitor.name}); only the factual import line may.`
      );
    }
  }

  if (store === 'app-store' && /\b(android|google play)\b/i.test(value)) {
    add('error', 'wrong-platform', 'App Store text never names Android or Google Play.');
  }

  return {
    length: value.length,
    bytes: byteLength(value),
    limit,
    ok: !findings.some((entry) => entry.severity === 'error'),
    findings,
  };
}

function indexedText(store, listing) {
  return store === 'google-play'
    ? [listing.title, listing.short, listing.full]
    : [listing.name, listing.subtitle, listing.keywords?.replace(/,/g, ' ')];
}

function wordSet(texts, language) {
  const words = new Set();

  for (const text of texts) {
    for (const token of tokenize(text ?? '', language)) {
      words.add(language === 'en' ? singularize(token) : token);
    }
  }

  return words;
}

/** Which keyword candidates the listing's indexed text already covers, partly covers, or misses. */
function keywordCoverage({ store, listing, language, candidates }) {
  const words = wordSet(indexedText(store, listing), language);
  const titleWords = wordSet(
    store === 'google-play' ? [listing.title] : [listing.name, listing.subtitle],
    language
  );
  const out = { covered: [], partial: [], missing: [] };

  for (const candidate of candidates) {
    const { tokens } = normalizeKeyword(candidate.keyword, language);
    const keyed = tokens.map((token) => (language === 'en' ? singularize(token) : token));
    const hits = keyed.filter((token) => words.has(token)).length;
    const entry = { ...candidate, inTitle: keyed.every((token) => titleWords.has(token)) };

    if (hits === keyed.length) {
      out.covered.push(entry);
    } else if (hits >= Math.ceil(keyed.length / 2) && hits > 0) {
      out.partial.push(entry);
    } else {
      out.missing.push(entry);
    }
  }

  return out;
}

function stopwordSet(language) {
  return new Set(
    (lexicon.stopwords[language] ?? lexicon.stopwords.en).map((word) => fold(word, language))
  );
}

/** Words that show up a suspicious number of times in a long description. Informational. */
function repetitionNotes(text, language, { minLength = 4, threshold = 7 } = {}) {
  const stops = stopwordSet(language);
  const counts = new Map();

  for (const token of tokenize(text ?? '', language)) {
    if (token.length >= minLength && !stops.has(token)) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .filter(([, count]) => count >= threshold)
    .sort((a, b) => b[1] - a[1])
    .map(([word, count]) => ({ word, count }));
}

function keywordTokens(value) {
  return String(value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Problems in an Apple keyword field that waste its budget (an advisory, never an edit). */
function keywordFieldWaste({ listing, language, competitors }) {
  const parts = keywordTokens(listing.keywords);
  const indexed = wordSet([listing.name, listing.subtitle], language);
  const seen = new Set();
  const out = [];

  for (const part of parts) {
    const { key, tokens } = normalizeKeyword(part, language);
    const reasons = [];

    if (seen.has(key)) {
      reasons.push('duplicate');
    }

    seen.add(key);

    if (
      tokens.length > 0 &&
      tokens.every((token) => indexed.has(language === 'en' ? singularize(token) : token))
    ) {
      reasons.push('already in the name or subtitle');
    }

    if (mentionsCompetitor(part, competitors).length > 0) {
      reasons.push('competitor name');
    }

    if (FREE_WORDS.test(part)) {
      reasons.push('"free"');
    }

    if (reasons.length > 0) {
      out.push({ keyword: part, reasons });
    }
  }

  return out;
}

/**
 * A deterministic proposal for an Apple keyword field: keep what is relevant, drop what is wasted, fill
 * the remaining budget with the best words the keyword research supports that the name and subtitle do
 * not already carry. Returns null when there is nothing to change or no evidence to base it on.
 */
function proposeAppleKeywords({
  listing,
  language,
  candidates,
  competitors = [],
  limit = LIMITS['app-store'].keywords,
}) {
  const indexed = wordSet([listing.name, listing.subtitle], language);
  const stops = stopwordSet(language);
  const current = keywordTokens(listing.keywords);
  const kept = [];
  const dropped = [];
  const seen = new Set();

  for (const part of current) {
    const { key } = normalizeKeyword(part, language);
    const relevant = classifyKeyword(part, { language, competitors }).relevance >= KEEP_RELEVANCE;
    const redundant = seen.has(key) || indexed.has(language === 'en' ? singularize(key) : key);

    seen.add(key);

    if (relevant && !redundant && mentionsCompetitor(part, competitors).length === 0) {
      kept.push(part);
    } else {
      dropped.push(part);
    }
  }

  const supported = new Map();

  for (const candidate of candidates) {
    for (const token of normalizeKeyword(candidate.keyword, language).tokens) {
      const key = language === 'en' ? singularize(token) : token;
      const usable =
        !stops.has(key) &&
        !indexed.has(key) &&
        !/^\d+$/.test(key) &&
        (key.length >= MIN_KEYWORD_TOKEN || SHORT_TOKENS_KEPT.has(key)) &&
        !seen.has(key) &&
        mentionsCompetitor(key, competitors).length === 0 &&
        !FREE_WORDS.test(key);

      if (!usable) {
        continue;
      }

      const best = supported.get(key) ?? { token: key, opportunity: 0, phrases: [] };

      best.opportunity = Math.max(best.opportunity, candidate.opportunity ?? 0);
      best.phrases.push(candidate.keyword);
      supported.set(key, best);
    }
  }

  const added = [];
  const proposal = [...kept];
  const bytesOf = (list) => byteLength(list.join(','));

  for (const entry of [...supported.values()].sort(
    (a, b) => b.opportunity - a.opportunity || b.phrases.length - a.phrases.length
  )) {
    if (bytesOf([...proposal, entry.token]) <= limit) {
      proposal.push(entry.token);
      added.push(entry);
    }
  }

  const proposed = proposal.join(',');

  if (added.length === 0 && dropped.length === 0) {
    return null;
  }

  return {
    store: 'app-store',
    field: 'keywords',
    current: listing.keywords ?? '',
    proposed,
    length: proposed.length,
    bytes: byteLength(proposed),
    limit,
    kept,
    added: added.map((entry) => ({
      token: entry.token,
      opportunity: entry.opportunity,
      supportedBy: entry.phrases.slice(0, 3),
    })),
    dropped,
    targetKeywords: [...new Set(added.flatMap((entry) => entry.phrases))].slice(0, 8),
    needsAuthoring: false,
  };
}

/** Everything the skill needs to write a prose field itself: room left, what to work in, what to respect. */
function proseSlot({ store, field, locale, text, missing, competitors }) {
  const limit = LIMITS[store][field];
  const current = text ?? '';

  return {
    store,
    locale,
    field,
    current,
    length: current.length,
    limit,
    remaining: limit - current.length,
    targetKeywords: missing.slice(0, 5).map((entry) => entry.keyword),
    constraints: [
      'Say only what the app does on that platform (docs/CURRENT_FEATURES.md).',
      store === 'google-play'
        ? 'No competitor names except the factual import line, no "free" in the title or short description, no "best" or "#1", no keyword lists.'
        : 'No Android or Google Play, no competitor names, subtitle and name carry no "free".',
      `Check the text with: npm run aso -- lint --store ${store} --locale ${locale} --field ${field} --text "…"`,
    ],
    competitorsToAvoid: competitors.map((entry) => entry.name),
    needsAuthoring: true,
  };
}

function localeFor(store, code) {
  return LISTING_LOCALES.find(
    (locale) => (store === 'google-play' ? locale.play : locale.apple) === code
  );
}

/**
 * Audits every listing locale of both stores. `candidatesFor(store, language, country)` returns that
 * market's keyword candidates (`{ keyword, relevance, opportunity, intent }`), possibly none.
 */
function auditListings({ root = REPO_ROOT, competitors = [], candidatesFor = () => [] } = {}) {
  const results = [];

  for (const store of ['google-play', 'app-store']) {
    for (const locale of LISTING_LOCALES) {
      const code = store === 'google-play' ? locale.play : locale.apple;
      const listing =
        store === 'google-play' ? readPlayListing(code, root) : readAppleListing(code, root);
      const fields = Object.keys(LIMITS[store]);
      const present = fields.filter((field) => listing[field === 'short' ? 'short' : field]);
      const findings = [];

      for (const field of fields) {
        const text = listing[field];

        if (text === null || text === undefined || text === '') {
          findings.push(
            finding(
              'note',
              store,
              code,
              field,
              'missing',
              'No text for this field in the repo listing.'
            )
          );
          continue;
        }

        findings.push(
          ...lintListingText({ store, locale: code, field, text, competitors }).findings
        );
      }

      const candidates = candidatesFor(store, locale.language, locale.country).filter(
        (candidate) => candidate.relevance >= KEEP_RELEVANCE && candidate.intent !== 'navigational'
      );
      const coverage =
        candidates.length > 0
          ? keywordCoverage({ store, listing, language: locale.language, candidates })
          : null;
      const proposals = [];

      if (store === 'app-store' && candidates.length > 0) {
        const proposal = proposeAppleKeywords({
          listing,
          language: locale.language,
          candidates,
          competitors,
        });

        if (proposal) {
          proposals.push(proposal);
        }
      }

      if (coverage && coverage.missing.length > 0) {
        const proseFields = store === 'google-play' ? ['title', 'short'] : ['subtitle'];

        for (const field of proseFields) {
          if (listing[field]) {
            proposals.push(
              proseSlot({
                store,
                field,
                locale: code,
                text: listing[field],
                missing: coverage.missing,
                competitors,
              })
            );
          }
        }
      }

      results.push({
        store,
        locale: code,
        language: locale.language,
        country: locale.country,
        fieldsPresent: present.length,
        lengths: Object.fromEntries(
          fields.map((field) => [
            field,
            listing[field]
              ? {
                  length: listing[field].length,
                  bytes: byteLength(listing[field]),
                  limit: LIMITS[store][field],
                }
              : null,
          ])
        ),
        findings,
        repetition: store === 'google-play' ? repetitionNotes(listing.full, locale.language) : [],
        keywordWaste:
          store === 'app-store'
            ? keywordFieldWaste({ listing, language: locale.language, competitors })
            : [],
        coverage: coverage && {
          covered: coverage.covered.length,
          partial: coverage.partial.length,
          missing: coverage.missing.slice(0, 10),
        },
        proposals,
        evidenceAvailable: candidates.length > 0,
      });
    }
  }

  return results;
}

module.exports = {
  LIMITS,
  auditListings,
  byteLength,
  keywordCoverage,
  keywordFieldWaste,
  lintListingText,
  localeFor,
  proposeAppleKeywords,
  proseSlot,
  readAppleListing,
  readPlayListing,
  repetitionNotes,
};
