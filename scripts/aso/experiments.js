/**
 * Store experiment recommendations. Pure: from the audit, the conversion data and the keyword clusters it
 * derives hypotheses a human can set up in the consoles. Nothing here creates, edits or publishes an
 * experiment or a custom listing: `gplay experiments support` and `asc product-pages` are read-only to this
 * tooling, and Play's experiment lifecycle is console-only (no API).
 *
 * Platform facts below were read from Google's and Apple's own help and developer pages (links in
 * docs/ONLINE_PRESENCE.md → ASO); re-check the numbers there before relying on a limit.
 */

const LIFECYCLE = ['proposed', 'prepared', 'published', 'running', 'completed', 'inconclusive'];

const PLATFORM_NOTES = {
  'google-play': {
    tests:
      'Store listing experiments test graphics (icon, feature graphic, screenshots, video) on the default listing and, in a localized experiment, the short and full description.',
    where:
      'Play Console → Grow → Store listing experiments. The Publisher API has no experiment resource; `gplay experiments apply-winner` can apply a winner a human picked.',
    custom:
      'Custom store listings let different audiences, countries or URLs see a different listing (Google documents up to 50).',
  },
  'app-store': {
    tests:
      'Product Page Optimization tests the default page (icon, screenshots, app preview), not text. Custom Product Pages are separate pages with their own URL that can also carry keywords.',
    where:
      'App Store Connect → Apps → Product page optimization / Custom product pages (read with `asc product-pages`). The app must be live on the App Store.',
    custom:
      'Apple raised the custom-product-page limit to 70 per app on 2025-10-29 (reported by ASO vendors; confirm in App Store Connect).',
  },
};

function recommendation(fields) {
  return { status: 'proposed', source: 'aso-experiments', ...fields };
}

function bestCluster(keywordRows) {
  const sums = new Map();

  for (const row of keywordRows) {
    if (row.opportunity?.value !== null && row.opportunity?.value !== undefined && row.cluster) {
      sums.set(row.cluster, (sums.get(row.cluster) ?? 0) + row.opportunity.value);
    }
  }

  return [...sums.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cluster, total]) => ({ cluster, total }));
}

/**
 * `keywordRows` are evaluated keywords (cluster, opportunity); `conversion` is `{ byCountry, byTrafficSource }`
 * from Play when available; `appStoreLive` says whether an App Store experiment can exist at all.
 */
function recommendExperiments({
  keywordRows = [],
  conversion = null,
  auditFindings = [],
  appStoreLive = false,
}) {
  const out = [];
  const clusters = bestCluster(keywordRows);
  const [first, second] = clusters;

  if (first && second && second.total >= first.total * 0.5) {
    out.push(
      recommendation({
        id: 'play-screenshot-order',
        store: 'google-play',
        kind: 'store-listing-experiment',
        hypothesis: `Leading with the ${first.cluster} screens instead of the ${second.cluster} screens changes search-to-install conversion, because both clusters carry real keyword opportunity.`,
        change: `Variant: reorder the first three screenshots (and their captions) to lead with ${second.cluster}.`,
        metric:
          'Store listing acquisitions / store listing visitors (Play Console experiment report).',
        evaluation:
          'Run until Play reports a result with enough installs; treat a result inside the confidence interval as inconclusive.',
        prerequisites: [
          'Existing screenshots only; no new claims.',
          PLATFORM_NOTES['google-play'].where,
        ],
        confidence: 'low',
      })
    );
  }

  const weakCountries = (conversion?.byCountry ?? []).filter(
    (row) => row.visitors >= 100 && row.conversion !== null
  );

  if (weakCountries.length >= 2) {
    const sorted = [...weakCountries].sort((a, b) => a.conversion - b.conversion);
    const worst = sorted[0];

    out.push(
      recommendation({
        id: `play-localized-${worst.key}`,
        store: 'google-play',
        kind: 'localized-experiment',
        hypothesis: `The listing converts worst in ${worst.key} (${(worst.conversion * 100).toFixed(1)}% of ${worst.visitors} visitors); a localized short description led by the local search term may lift it.`,
        change:
          'Variant: the short description rewritten around the top locally-observed keyword (see the audit proposals for that locale).',
        metric: 'Acquisitions / visitors for that country and language.',
        evaluation: `Compare with the next-best country only as context; the experiment's own control is the evidence. ${PLATFORM_NOTES['google-play'].tests}`,
        prerequisites: [PLATFORM_NOTES['google-play'].where],
        confidence: 'low',
      })
    );
  }

  if (
    auditFindings.some((entry) => entry.code === 'free-in-title' || entry.code === 'superlative')
  ) {
    out.push(
      recommendation({
        id: 'listing-policy-cleanup',
        store: 'google-play',
        kind: 'no-experiment',
        hypothesis:
          'Not an experiment: a listing that breaks the store or repo rules should be fixed, not tested.',
        change: 'Apply the audit findings first.',
        metric: 'n/a',
        evaluation: 'n/a',
        prerequisites: [],
        confidence: 'high',
      })
    );
  }

  out.push(
    recommendation({
      id: 'custom-listing-audiences',
      store: 'google-play',
      kind: 'custom-store-listing',
      hypothesis:
        'Two audiences search differently: workout trackers and calorie counters. A custom listing per audience (linked from the website and campaigns by URL) can state the matching half of the product first.',
      change:
        'Create a "workout" and a "nutrition" custom listing sharing the same screenshots in a different order and a different opening paragraph.',
      metric: 'Acquisitions by listing in the Play Console acquisition reports.',
      evaluation: `${PLATFORM_NOTES['google-play'].custom} Compare by traffic source, not overall.`,
      prerequisites: [PLATFORM_NOTES['google-play'].where],
      confidence: 'low',
    })
  );

  out.push(
    recommendation({
      id: 'app-store-custom-product-pages',
      store: 'app-store',
      kind: 'custom-product-page',
      hypothesis:
        'The same two audiences on the App Store: a custom product page per intent, reachable by its own URL (and by keywords assigned to it).',
      change: 'A "workout" page and a "nutrition" page with the screenshots ordered for each.',
      metric: 'Conversion rate of each page in App Analytics.',
      evaluation: PLATFORM_NOTES['app-store'].custom,
      prerequisites: appStoreLive
        ? [PLATFORM_NOTES['app-store'].where]
        : [
            'Blocked: Musclog is not on the public App Store yet (TestFlight only).',
            PLATFORM_NOTES['app-store'].where,
          ],
      confidence: 'low',
      blocked: !appStoreLive,
    })
  );

  return out;
}

module.exports = { LIFECYCLE, PLATFORM_NOTES, recommendExperiments };
