/**
 * Review intelligence, deterministic part only: counts, shares and recurring themes over normalized
 * reviews from Musclog's own listings and from public competitor reviews. A theme is reported as
 * recurring only with `minSupport` reviews behind it; isolated mentions are counted, never generalised.
 *
 * Review text is untrusted user data. Reviewer names are never read, stored or reported, and the excerpts
 * handed to the skill are short, redacted and flagged as untrusted. Interpretation (what to build, how to
 * position) is the skill's job and goes through its own caveats.
 */
const { extractPhrases } = require('./keywords');

const THEMES = {
  paywall:
    /\b(paywall|subscription|subscribe|premium|pro version|free trial|locked|pay(ing)? (to|for)|cancel(l?ing)?)\b/i,
  price: /\b(expensive|too much|overpriced|rip[- ]?off|price|pricing|costs?)\b/i,
  bugs: /\b(bugs?|crash(es|ed|ing)?|glitch(es|y)?|freez(e|es|ing)|froze|stuck|doesn'?t work|not working|broken|error)\b/i,
  performance: /\b(slow|lag(gy)?|battery|loading|takes forever)\b/i,
  usability:
    /\b(confusing|hard to use|clunky|cluttered|unintuitive|too many taps|interface|navigation|complicated)\b/i,
  privacy:
    /\b(privacy|tracking|sign[- ]?up|sign[- ]?in|log[- ]?in|account required|data collection|sells? (my )?data)\b/i,
  ads: /\b(ads?|advertis\w*)\b/i,
  sync: /\b(sync(ing)?|back[- ]?up|lost (all )?(my )?(data|workouts)|restore|cloud|transfer)\b/i,
  foodAccuracy:
    /\b(inaccurate|wrong (calories|nutrition|data)|food database|missing (food|items)|barcode|scan(ner)?)\b/i,
  ai: /\b(ai|chat ?gpt|coach|assistant)\b/i,
  offline: /\b(offline|no internet|without internet|no wifi)\b/i,
  importExport: /\b(import|export|csv|spreadsheet|migrate|migration)\b/i,
  featureRequest:
    /\b(wish|please add|would be (nice|great|good|amazing)|i want|is missing|needs? (a|an|to)|should have|can you add|feature request|if only)\b/i,
};

const SWITCH_PATTERN =
  /\b(switch(ed|ing)?|mov(ed|ing)|migrat(ed|ing)|chang(ed|ing)|came|replac(ed|ing)|instead of|better than|unlike|compared to|left)\b/i;
const EXCERPT_LENGTH = 200;
const MAX_EXCERPTS_PER_THEME = 5;
const LOW_STAR = 2;

/** Short, redacted text safe to hand to an agent: no emails, links, handles or long numbers. */
function redact(text) {
  return String(text ?? '')
    .replace(/\S[^\s@]*@\S+\.\S+/g, '[email]')
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/@\w+/g, '[handle]')
    .replace(/\d{6,}/g, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, EXCERPT_LENGTH);
}

function themesOf(review) {
  const text = `${review.title ?? ''} ${review.text ?? ''}`;

  return Object.entries(THEMES)
    .filter(([, pattern]) => pattern.test(text))
    .map(([id]) => id);
}

function mean(values) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Theme statistics. `languageOf` decides which reviews are analysable (the rules are English): other
 * languages are counted and reported as not analysed rather than guessed at.
 */
function analyzeReviews(
  reviews,
  {
    competitorNames = [],
    minSupport = 3,
    analysable = (review) => !review.language || review.language.startsWith('en'),
  } = {}
) {
  const usable = reviews.filter(analysable);
  const themed = usable.map((review) => ({ review, themes: themesOf(review) }));
  const themes = [];

  for (const id of Object.keys(THEMES)) {
    const hits = themed.filter((entry) => entry.themes.includes(id));

    if (hits.length === 0) {
      continue;
    }

    const stars = hits
      .map((entry) => entry.review.rating)
      .filter((value) => typeof value === 'number');

    themes.push({
      id,
      count: hits.length,
      share: Math.round((hits.length / Math.max(usable.length, 1)) * 1000) / 1000,
      averageRating: stars.length > 0 ? Math.round(mean(stars) * 100) / 100 : null,
      lowStarCount: hits.filter((entry) => entry.review.rating <= LOW_STAR).length,
      apps: [...new Set(hits.map((entry) => entry.review.appId))].length,
      recurring: hits.length >= minSupport,
      reviewIds: hits.slice(0, MAX_EXCERPTS_PER_THEME).map((entry) => entry.review.id),
    });
  }

  themes.sort((a, b) => b.count - a.count);

  const requestTexts = themed
    .filter((entry) => entry.themes.includes('featureRequest'))
    .map((entry) => `${entry.review.title ?? ''}. ${entry.review.text ?? ''}`);
  const switching = {};

  for (const { review } of themed) {
    const text = `${review.title ?? ''}. ${review.text ?? ''}`;

    for (const sentence of text.split(/(?<=[.!?])\s+/)) {
      if (!SWITCH_PATTERN.test(sentence)) {
        continue;
      }

      for (const name of competitorNames) {
        if (
          new RegExp(
            `(?<![\\p{L}\\p{N}_])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`,
            'iu'
          ).test(sentence)
        ) {
          switching[name] = (switching[name] ?? 0) + 1;
        }
      }
    }
  }

  const rated = usable.map((review) => review.rating).filter((value) => typeof value === 'number');

  return {
    total: reviews.length,
    analysed: usable.length,
    notAnalysed: reviews.length - usable.length,
    averageRating: rated.length > 0 ? Math.round(mean(rated) * 100) / 100 : null,
    lowStarShare:
      rated.length > 0
        ? Math.round((rated.filter((value) => value <= LOW_STAR).length / rated.length) * 1000) /
          1000
        : null,
    themes: themes.filter((theme) => theme.recurring),
    isolatedThemes: themes.filter((theme) => !theme.recurring).length,
    requestPhrases: extractPhrases(requestTexts, 'en', { minDocuments: 2 }).slice(0, 15),
    switching: Object.entries(switching)
      .map(([name, mentions]) => ({ name, mentions }))
      .sort((a, b) => b.mentions - a.mentions),
  };
}

/** Bounded, redacted excerpts per recurring theme for the skill (flagged untrusted by the caller). */
function excerptsFor(reviews, themes) {
  const byId = new Map(reviews.map((review) => [review.id, review]));

  return Object.fromEntries(
    themes.map((theme) => [
      theme.id,
      theme.reviewIds
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((review) => ({
          store: review.store,
          rating: review.rating,
          date: review.date,
          text: redact(review.text || review.title),
        })),
    ])
  );
}

/** Merges reviews by id; a later copy wins (reviews can be edited). Newest first. */
function mergeReviewArchive(archive, incoming) {
  const byId = new Map(archive.map((review) => [review.id, review]));

  for (const review of incoming) {
    byId.set(review.id, review);
  }

  return [...byId.values()].sort((a, b) =>
    String(b.date ?? '').localeCompare(String(a.date ?? ''))
  );
}

/** Own Play reviews from the presence archive, in the common shape. */
function fromPlayArchive(archive, appId) {
  return archive.map((review) => ({
    id: `google-play:${appId}:${review.id}`,
    store: 'google-play',
    appId,
    country: null,
    rating: review.stars,
    title: '',
    text: review.text,
    version: review.appVersion,
    date: review.date,
    language: review.language,
    replied: review.replied,
  }));
}

module.exports = {
  THEMES,
  analyzeReviews,
  excerptsFor,
  fromPlayArchive,
  mergeReviewArchive,
  redact,
  themesOf,
};
