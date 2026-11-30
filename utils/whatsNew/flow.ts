import { WHATS_NEW_MAX_PAGES } from '@/constants/whatsNew';

import { EMPTY_WHATS_NEW_CONTEXT, type WhatsNewContext } from './catalog';
import type { WhatsNewBlock, WhatsNewIntroCopy, WhatsNewKey, WhatsNewRelease } from './schema';
import { compareVersions, parseAppVersion, parseVersion } from './version';

export type WhatsNewFlow = {
  pages: { key: string; version: string; blocks: WhatsNewBlock[] }[];
  releaseVersions: string[];
  truncated: boolean;
  /**
   * The newest release's own first page, when it has one whose condition holds; `null` keeps the
   * generic intro. Only a release with pages in this tour can supply it.
   */
  intro: WhatsNewIntroCopy | null;
};
type FlowInput = {
  releases: readonly WhatsNewRelease[];
  currentVersion: string;
  maxPages?: number;
  /** Facts that gate conditional pages; omitted means none hold. */
  context?: WhatsNewContext;
};

function livePages(
  release: WhatsNewRelease,
  current: string,
  context: WhatsNewContext
): WhatsNewFlow['pages'] {
  const live = (item: { supersededIn?: string }) =>
    !item.supersededIn || compareVersions(current, item.supersededIn) < 0;
  return release.pages
    .filter(live)
    .filter((page) => !page.requires || context[page.requires])
    .map((page) => ({
      key: `${release.version}:${page.id}`,
      version: release.version,
      blocks: page.blocks.filter(live),
    }))
    .filter((page) => page.blocks.length > 0);
}

export function selectWhatsNewFlow({
  releases,
  seenThrough,
  currentVersion,
  maxPages = WHATS_NEW_MAX_PAGES,
  context = EMPTY_WHATS_NEW_CONTEXT,
}: FlowInput & { seenThrough: string | null }): WhatsNewFlow {
  const empty: WhatsNewFlow = { pages: [], releaseVersions: [], truncated: false, intro: null };
  if (!parseAppVersion(currentVersion)) {
    return empty;
  }

  const seen = parseVersion(seenThrough) ? seenThrough! : '0.0.0';
  const eligible = releases
    .filter(
      (release) =>
        compareVersions(release.version, seen) > 0 &&
        compareVersions(release.version, currentVersion) <= 0
    )
    .sort((a, b) => compareVersions(b.version, a.version));
  const cap = Number.isFinite(maxPages) ? Math.max(0, Math.floor(maxPages)) : WHATS_NEW_MAX_PAGES;
  let remaining = cap;
  let total = 0;
  const groups = eligible.map((release) => {
    const pages = livePages(release, currentVersion, context);
    total += pages.length;
    const selected = pages.slice(0, remaining);
    remaining -= selected.length;
    return selected;
  });
  // `groups` is newest first here, so the first release with pages in the tour is the newest.
  const newestShown = eligible.find((_, index) => groups[index].length > 0);
  const intro = newestShown?.intro;
  const pages = groups.reverse().flat();
  return {
    pages,
    releaseVersions: [...new Set(pages.map((page) => page.version))],
    truncated: total > pages.length,
    intro: intro && (!intro.requires || context[intro.requires]) ? intro : null,
  };
}

export function selectReplayFlow(input: FlowInput): WhatsNewFlow {
  if (parseAppVersion(input.currentVersion)) {
    const newest = [...input.releases]
      .sort((a, b) => compareVersions(b.version, a.version))
      .find(
        (release) =>
          compareVersions(release.version, input.currentVersion) <= 0 &&
          livePages(release, input.currentVersion, input.context ?? EMPTY_WHATS_NEW_CONTEXT)
            .length > 0
      );
    if (newest) {
      return selectWhatsNewFlow({ ...input, releases: [newest], seenThrough: null });
    }
  }

  return { pages: [], releaseVersions: [], truncated: false, intro: null };
}

/**
 * A tour of one page, from a release with no intro of its own, is shown as just that page: a first
 * page announcing a single other page says nothing. Its primary action is pinned in the footer.
 */
export function isSinglePageTour(flow: WhatsNewFlow): boolean {
  return flow.pages.length === 1 && !flow.intro;
}

/**
 * The line that names a page in the intro's "what's in this tour" list: the first block that has a
 * heading of its own (an action block's label stands in for one). `null` when a page has none, in
 * which case the page simply is not listed.
 */
export function pageHeadlineKey(page: WhatsNewFlow['pages'][number]): WhatsNewKey | null {
  for (const block of page.blocks) {
    const key = block.type === 'action' ? block.labelKey : block.titleKey;
    if (key) {
      return key;
    }
  }

  return null;
}

/**
 * Supporting copy for the same block that supplies the intro headline. Feature lists use
 * their item labels to explain broad headings like "Also new"; other blocks use their description.
 */
export function pageHeadlineDetailKeys(page: WhatsNewFlow['pages'][number]): WhatsNewKey[] {
  for (const block of page.blocks) {
    const key = block.type === 'action' ? block.labelKey : block.titleKey;
    if (key) {
      if (block.type === 'featureList') {
        return block.items.map((item) => item.labelKey);
      }

      return block.descriptionKey ? [block.descriptionKey] : [];
    }
  }

  return [];
}
