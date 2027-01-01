import { ArrowRight, ChevronRight, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  FIND_YOUR_WAY,
  GUIDE_TASK_GROUPS,
  POPULAR_TASKS,
} from '@/components/website/guide/findYourWay';
import {
  buildGuideSearch,
  guidePath,
  type GuideSearchItem,
  searchGuide,
  visibleScreens,
} from '@/components/website/guide/guideModel';
import { GuideHelp, GuidePathLine, ScreenIcon } from '@/components/website/guide/GuideParts';
import { SETTINGS_GUIDE_PAGES } from '@/components/website/guide/settingsGuide';
import { localeStaticParams } from '@/components/website/localeStaticParams';
import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import {
  BODY_TEXT,
  BODY_TEXT_SOFT,
  BRAND_GREEN_BRIGHT,
  CARD_BG,
  CARD_BORDER,
  ink,
  INPUT_BG,
  INPUT_BORDER,
  MUTED,
} from '@/components/website/websiteColors';
import { fixedMetadataFor } from '@/components/website/websiteMetadata';

const RESULTS_ID = 'guide-results';

function SearchResults({ query, results }: { query: string; results: GuideSearchItem[] }) {
  const { t } = useTranslation();
  const href = useWebsiteHref();

  return (
    <section
      id={RESULTS_ID}
      aria-live="polite"
      className="site-section border-t py-10"
      style={{ borderColor: ink(0.08) }}
    >
      {results.length === 0 ? (
        <>
          <h2 className="mb-2 text-2xl font-bold text-text-primary">
            {t('websiteGuide.index.noResults', { query })}
          </h2>
          <p className="text-base" style={{ color: BODY_TEXT }}>
            {t('websiteGuide.index.noResultsHint')}
          </p>
        </>
      ) : (
        <ul className="max-w-3xl">
          {results.map(({ key, title, path, text, href: target }) => (
            <li key={`${target}-${key}`} className="border-b" style={{ borderColor: ink(0.08) }}>
              <a href={href(target)} className="group block py-5">
                <span
                  className="mb-1 block text-lg font-bold underline-offset-4 group-hover:underline"
                  style={{ color: BRAND_GREEN_BRIGHT }}
                >
                  {title}
                </span>
                <GuidePathLine steps={path} />
                <span
                  className="mt-1 line-clamp-2 text-sm leading-relaxed"
                  style={{ color: BODY_TEXT }}
                >
                  {text}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SettingsMap() {
  const { t } = useTranslation();
  const href = useWebsiteHref();

  return (
    <section
      className="site-section border-t py-12"
      style={{ borderColor: ink(0.08) }}
      aria-labelledby="settings-map-title"
    >
      <h2
        id="settings-map-title"
        className="mb-3 text-3xl font-bold tracking-tight text-text-primary"
      >
        {t('websiteGuide.index.settingsTitle')}
      </h2>
      <p className="mb-8 max-w-2xl text-base leading-relaxed" style={{ color: BODY_TEXT }}>
        {t('websiteGuide.index.settingsBody')}
      </p>
      <div className="gap-x-8 md:columns-2">
        {SETTINGS_GUIDE_PAGES.flatMap((page) =>
          page.groups.map((group) => (
            <div key={group.titleKey} className="mb-8 break-inside-avoid">
              <h3 className="mb-3 text-lg font-bold text-text-primary">{t(group.titleKey)}</h3>
              <ul
                className="site-card overflow-hidden rounded-card border"
                style={{ backgroundColor: CARD_BG, borderColor: CARD_BORDER }}
              >
                {visibleScreens(group.screens).map((screen) => (
                  <li
                    key={screen.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: CARD_BORDER }}
                  >
                    <a
                      href={href(guidePath(page.slug, screen.id))}
                      className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-ink/10"
                    >
                      <ScreenIcon screen={screen} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-bold text-text-primary">
                          {t(screen.titleKey)}
                        </span>
                        {screen.subtitleKey ? (
                          <span className="mt-0.5 block text-sm" style={{ color: BODY_TEXT }}>
                            {t(screen.subtitleKey)}
                          </span>
                        ) : null}
                      </span>
                      <span aria-hidden="true" className="shrink-0">
                        <ChevronRight size={18} color={MUTED} />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function PopularTasks() {
  const { t } = useTranslation();
  const href = useWebsiteHref();
  const tasks = GUIDE_TASK_GROUPS.flatMap((group) => group.tasks).filter(({ id }) =>
    POPULAR_TASKS.includes(id)
  );

  return (
    <section
      className="site-section grid gap-x-12 gap-y-4 border-t py-12 md:grid-cols-[1fr_2fr]"
      style={{ borderColor: ink(0.08) }}
    >
      <div>
        <h2 className="mb-3 text-3xl font-bold tracking-tight text-text-primary">
          {t('websiteGuide.index.tasksTitle')}
        </h2>
        <p className="mb-4 max-w-xs text-base leading-relaxed" style={{ color: BODY_TEXT }}>
          {t('websiteGuide.index.tasksBody')}
        </p>
        <a
          href={href(guidePath(FIND_YOUR_WAY.slug))}
          className="inline-flex items-center gap-2 text-base font-bold underline underline-offset-4"
          style={{ color: BRAND_GREEN_BRIGHT }}
        >
          {t('websiteGuide.index.allTasks')}
          <ArrowRight size={18} color={BRAND_GREEN_BRIGHT} />
        </a>
      </div>
      <ul className="border-t md:border-t-0" style={{ borderColor: ink(0.08) }}>
        {tasks.map((task) => (
          <li key={task.id} className="border-b" style={{ borderColor: ink(0.08) }}>
            <a href={href(guidePath(FIND_YOUR_WAY.slug, task.id))} className="group block py-4">
              <span
                className="mb-1 block text-lg font-bold underline-offset-4 group-hover:underline"
                style={{ color: BRAND_GREEN_BRIGHT }}
              >
                {t(task.titleKey)}
              </span>
              <GuidePathLine steps={task.path.map((step) => t(step))} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function GuideIndexPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const items = useMemo(() => buildGuideSearch(t), [t]);
  const trimmed = query.trim();
  const results = useMemo(() => searchGuide(items, trimmed), [items, trimmed]);

  return (
    <main className="pb-20 pt-28">
      <div className="container mx-auto max-w-5xl px-4">
        <div className="mb-12 flex items-end justify-between gap-10">
          <div className="min-w-0 max-w-2xl flex-1">
            <h1 className="mb-4 text-4xl font-bold tracking-tight text-text-primary md:text-6xl">
              {t('websiteGuide.index.title')}
            </h1>
            <p className="mb-8 text-lg leading-relaxed" style={{ color: BODY_TEXT }}>
              {t('websiteGuide.index.intro')}
            </p>
            <label
              htmlFor="guide-search"
              className="mb-2 block text-base font-bold text-text-primary"
            >
              {t('websiteGuide.index.searchLabel')}
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-4 flex items-center"
              >
                <Search size={20} color={BODY_TEXT_SOFT} />
              </span>
              <input
                id="guide-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('websiteGuide.index.searchPlaceholder')}
                aria-controls={RESULTS_ID}
                autoComplete="off"
                className="h-14 w-full rounded-control border pl-12 pr-4 text-lg text-text-primary"
                style={{ backgroundColor: INPUT_BG, borderColor: INPUT_BORDER }}
              />
            </div>
          </div>
        </div>

        {trimmed ? (
          <SearchResults query={trimmed} results={results} />
        ) : (
          <>
            <SettingsMap />
            <PopularTasks />
          </>
        )}

        <section className="site-section border-t pt-12" style={{ borderColor: ink(0.08) }}>
          <GuideHelp />
        </section>
      </div>
    </main>
  );
}

export const generateStaticParams = localeStaticParams;

export const generateMetadata = fixedMetadataFor('guide');
