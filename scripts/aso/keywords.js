/**
 * Keyword text handling and classification, pure and offline: normalization and deduplication that works
 * for the ten app languages, relevance to what Musclog really does, search intent, clusters, the merge of
 * observations into a market's keyword record, and phrase extraction from public text.
 *
 * Nothing here talks to a store. Relevance and intent are rules over data/lexicon.json, not a model.
 */
const lexicon = require('./data/lexicon.json');
const capabilitiesFile = require('./data/capabilities.json');
const seeds = require('./data/seeds.json');

const LETTERS_AND_DIGITS = /[^\p{L}\p{N}]+/u;
const MAX_AUTOCOMPLETE_HISTORY = 20;

/**
 * Lowercases and removes accents the way store search does ("nutrición" matches "nutricion"). German also
 * spells its umlauts as digraphs, so "zähler" and "zaehler" fold to the same word there.
 */
function fold(text, language = 'en') {
  const base = String(text ?? '')
    .normalize('NFKC')
    .toLowerCase();
  const umlauts =
    language === 'de' ? base.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue') : base;

  return umlauts
    .replace(/ı/g, 'i')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC');
}

/** English plurals only ("calories" → "calorie", "macros" → "macro"); other languages are left alone. */
function singularize(token) {
  if (token.length <= 3 || /(ss|us|is)$/.test(token)) {
    return token;
  }

  return token.endsWith('s') ? token.slice(0, -1) : token;
}

function tokenize(text, language = 'en') {
  return fold(text, language).split(LETTERS_AND_DIGITS).filter(Boolean);
}

/** One keyword as the tooling stores it: how it reads, and the key that two spellings of it share. */
function normalizeKeyword(text, language = 'en') {
  const lower = String(text ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ');
  const display = language === 'tr' ? lower.toLocaleLowerCase('tr') : lower.toLowerCase();
  const tokens = tokenize(display, language);
  const key = (language === 'en' ? tokens.map(singularize) : tokens).join(' ');

  return { display, key, tokens };
}

/** Keeps the first spelling of each key. Empty and one-character terms are dropped. */
function dedupeKeywords(list, language = 'en') {
  const byKey = new Map();

  for (const raw of list) {
    const normalized = normalizeKeyword(raw, language);

    if (normalized.key.length > 1 && !byKey.has(normalized.key)) {
      byKey.set(normalized.key, normalized);
    }
  }

  return [...byKey.values()];
}

function stemMatches(token, stem) {
  return stem.length <= 3 ? token === stem : token.startsWith(stem);
}

function languageEntry(table, language) {
  const used = table[language] ? language : 'en';

  return (table[used] ?? []).map((item) => fold(item, used));
}

/** Which of `tokens` a capability's stems cover (a phrase stem covers every token it spans). */
function coveredTokens(tokens, stems) {
  const covered = new Set();

  for (const stem of stems) {
    const parts = stem.split(' ');

    for (let start = 0; start + parts.length <= tokens.length; start += 1) {
      if (parts.every((part, offset) => stemMatches(tokens[start + offset], part))) {
        parts.forEach((_, offset) => covered.add(start + offset));
      }
    }
  }

  return covered;
}

function competitorBrand(tokens, competitors) {
  const padded = ` ${tokens.join(' ')} `;

  return (
    competitors.find((entry) => {
      const brand = tokenize(entry.name).join(' ');

      return brand.length > 2 && padded.includes(` ${brand} `);
    }) ?? null
  );
}

function startsWithQuestion(folded, language) {
  const padded = `${folded} `;

  return languageEntry(lexicon.questions, language).some((word) => padded.startsWith(`${word} `));
}

/**
 * Relevance (0 to 1), cluster (the capability that matched best), intent and flags for one keyword.
 * `competitors` is the list from data/competitors.json (a brand search is navigational).
 */
function classifyKeyword(text, { language = 'en', competitors = [] } = {}) {
  const { display, tokens } = normalizeKeyword(text, language);
  const folded = tokens.join(' ');
  const modifiers = languageEntry(lexicon.modifiers, language);
  const stopwords = new Set(languageEntry(lexicon.stopwords, language));
  const isModifier = (token) => modifiers.some((stem) => stemMatches(token, stem));
  const content = tokens
    .map((token, index) => ({ token, index }))
    .filter(({ token }) => !stopwords.has(token) && !isModifier(token));

  let best = { id: null, relevance: 0 };
  let strongest = 0;
  const matched = [];
  const coveredByAny = new Set();

  for (const capability of capabilitiesFile.capabilities) {
    const stems = languageEntry(lexicon.stems[capability.id] ?? {}, language);
    const covered = coveredTokens(tokens, stems);
    const coveredContent = content.filter(({ index }) => covered.has(index));

    if (content.length === 0 || coveredContent.length === 0) {
      continue;
    }

    const strength = 0.5 + 0.5 * (coveredContent.length / content.length);
    const relevance = Math.round(capability.weight * strength * 100) / 100;

    coveredContent.forEach(({ index }) => coveredByAny.add(index));
    strongest = Math.max(strongest, capability.weight);
    matched.push({ id: capability.id, relevance });

    if (relevance > best.relevance) {
      best = { id: capability.id, relevance };
    }
  }

  // Terms that Musclog covers through several capabilities ("no account workout tracker") count as a whole.
  if (matched.length > 1) {
    const union = 0.5 + 0.5 * (coveredByAny.size / Math.max(content.length, 1));

    best.relevance = Math.max(
      best.relevance,
      Math.round(strongest * Math.min(1, union) * 100) / 100
    );
  }

  const brand = competitorBrand(tokens, competitors);
  let intent = 'feature';

  if (brand) {
    intent = 'navigational';
  } else if (startsWithQuestion(folded, language) || tokens.includes('vs')) {
    intent = 'informational';
  } else if (tokens.some(isModifier)) {
    intent = 'app-seeking';
  }

  return {
    keyword: display,
    cluster: best.id,
    relevance: best.relevance,
    capabilities: matched.sort((a, b) => b.relevance - a.relevance),
    intent,
    brand: brand?.id ?? null,
  };
}

/** The seeds for a language, falling back to English for a language with none. */
function seedsFor(language) {
  return seeds[language] ?? seeds.en;
}

function loadCompetitorDefinitions() {
  return require('./data/competitors.json').competitors;
}

/**
 * Adds one observation of a term to a market's keyword record. An observation is where the term showed up
 * in a store's autocomplete (`position`, 0 is first) and for what typed text (`query`).
 */
function mergeKeywordObservation(
  record,
  { keyword, language, source, at, position = null, query = null }
) {
  const { key, display } = normalizeKeyword(keyword, language);

  if (key.length < 2) {
    return record;
  }

  const entry = record.keywords[key] ?? {
    keyword: display,
    sources: [],
    firstSeenAt: at,
    lastSeenAt: at,
    autocomplete: [],
    probe: null,
  };

  if (!entry.sources.includes(source)) {
    entry.sources.push(source);
  }

  entry.lastSeenAt = at;

  if (source === 'autocomplete' && position !== null) {
    entry.autocomplete = [
      ...entry.autocomplete,
      {
        at,
        position,
        prefixLen: query ? normalizeKeyword(query, language).key.length : null,
        query,
      },
    ].slice(-MAX_AUTOCOMPLETE_HISTORY);
  }

  record.keywords[key] = entry;

  return record;
}

function emptyKeywordRecord(store, country, language) {
  return { schema: 1, store, country, language, updatedAt: null, keywords: {} };
}

/**
 * The autocomplete signals behind the popularity heuristic, from a keyword's recorded observations.
 * Returns null when the term was never seen in autocomplete (unknown, not zero).
 */
function autocompleteSignals(entry, { runsObserved = 1 } = {}) {
  if (!entry || entry.autocomplete.length === 0) {
    return entry?.probe?.minPrefixLen === null && entry?.probe?.at
      ? { present: false, probed: true, observations: 0 }
      : null;
  }

  const length = normalizeKeyword(entry.keyword).key.length || 1;
  const recent = entry.autocomplete;
  const bestPosition = Math.min(...recent.map((observation) => observation.position));
  const shortest = [
    ...recent.map((observation) => observation.prefixLen).filter((value) => Number.isFinite(value)),
    ...(entry.probe?.minPrefixLen ? [entry.probe.minPrefixLen] : []),
  ];
  const minPrefixLen = shortest.length > 0 ? Math.min(...shortest) : null;
  const distinctDays = new Set(recent.map((observation) => String(observation.at).slice(0, 10)))
    .size;

  return {
    present: true,
    probed: Boolean(entry.probe?.at),
    observations: recent.length,
    bestPosition,
    minPrefixLen,
    keywordLength: length,
    persistence: runsObserved > 1 ? Math.min(1, distinctDays / runsObserved) : null,
  };
}

/** Pulls 2- and 3-word phrases from public texts; each phrase counts once per text. */
function extractPhrases(
  texts,
  language = 'en',
  { minLength = 2, maxLength = 3, minDocuments = 2 } = {}
) {
  const stopwords = new Set(languageEntry(lexicon.stopwords, language));
  const counts = new Map();

  for (const text of texts) {
    const seen = new Set();
    const tokens = tokenize(text, language);

    for (let size = minLength; size <= maxLength; size += 1) {
      for (let start = 0; start + size <= tokens.length; start += 1) {
        const slice = tokens.slice(start, start + size);

        if (
          stopwords.has(slice[0]) ||
          stopwords.has(slice.at(-1)) ||
          slice.some((word) => /^\d+$/.test(word))
        ) {
          continue;
        }

        seen.add(slice.join(' '));
      }
    }

    for (const phrase of seen) {
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .filter(([, count]) => count >= minDocuments)
    .map(([phrase, documents]) => ({ phrase, documents }))
    .sort((a, b) => b.documents - a.documents || a.phrase.localeCompare(b.phrase));
}

module.exports = {
  autocompleteSignals,
  classifyKeyword,
  dedupeKeywords,
  emptyKeywordRecord,
  extractPhrases,
  fold,
  loadCompetitorDefinitions,
  mergeKeywordObservation,
  normalizeKeyword,
  seedsFor,
  singularize,
  stemMatches,
  tokenize,
};
