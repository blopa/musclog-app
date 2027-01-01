import { ChevronRight } from 'lucide-react-native';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { localeForLanguage } from '@/components/website/localeRoutes';
import { StoreButtons } from '@/components/website/StoreButtons';
import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import {
  BODY_TEXT,
  BODY_TEXT_SOFT,
  BRAND_GREEN,
  BRAND_GREEN_BRIGHT,
  CARD_BORDER,
  ink,
  ON_BRAND,
} from '@/components/website/websiteColors';
import { SUPPORT_MAILTO_URL } from '@/constants/misc';
import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

import type { GuidePicture } from './findYourWay';
import { defaultState, GUIDE_PAGES, GUIDE_PATH, guidePath, resolveChoices } from './guideModel';
import type { GuideEntry, GuidePlatform, GuideScreen } from './guideTypes';

const PLATFORM_KEYS: Record<GuidePlatform, string> = {
  android: 'websiteGuide.layout.androidOnly',
  phone: 'websiteGuide.layout.phoneOnly',
};

const DEFAULT_KEYS = {
  off: 'websiteGuide.layout.offByDefault',
  on: 'websiteGuide.layout.onByDefault',
} as const;

export function GuidePathLine({ steps }: { steps: readonly string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm font-semibold text-text-primary">
      {steps.map((step, index) => (
        <Fragment key={step}>
          {index > 0 ? (
            <span aria-hidden="true" className="shrink-0">
              <ChevronRight size={14} color={BRAND_GREEN_BRIGHT} />
            </span>
          ) : null}
          <span>{step}</span>
        </Fragment>
      ))}
    </p>
  );
}

function GuideTag({ children }: { children: ReactNode }) {
  return (
    <span
      className="site-chip inline-block rounded-tag border px-2 py-0.5 text-xs font-semibold"
      style={{ borderColor: CARD_BORDER, color: BODY_TEXT }}
    >
      {children}
    </span>
  );
}

function EntryTags({ entry }: { entry: GuideEntry }) {
  const { t } = useTranslation();
  const state = defaultState(entry);

  if (!state && !entry.platform) {
    return null;
  }

  return (
    <span className="mt-2 flex flex-wrap gap-2">
      {state ? <GuideTag>{t(DEFAULT_KEYS[state])}</GuideTag> : null}
      {entry.platform ? <GuideTag>{t(PLATFORM_KEYS[entry.platform])}</GuideTag> : null}
    </span>
  );
}

function EntryChoices({ entry }: { entry: GuideEntry }) {
  const { t } = useTranslation();
  const choices = resolveChoices(t, entry.choices);

  if (choices.length === 0) {
    return null;
  }

  if (choices.every(({ description }) => description === undefined)) {
    return (
      <p className="mt-2 text-sm leading-relaxed" style={{ color: BODY_TEXT }}>
        {t('websiteGuide.layout.options', { list: choices.map(({ title }) => title).join(', ') })}
      </p>
    );
  }

  return (
    <dl className="mt-3 space-y-2.5">
      {choices.map(({ id, title, description }) => (
        <div key={id} className="gap-x-4 sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)]">
          <dt className="text-sm font-semibold text-text-primary">{title}</dt>
          <dd className="text-sm leading-relaxed" style={{ color: BODY_TEXT }}>
            {description}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function GuideEntryRow({ entry }: { entry: GuideEntry }) {
  const { t } = useTranslation();

  return (
    <div
      id={entry.id}
      className="scroll-mt-28 gap-x-8 border-t px-4 py-5 target:bg-accent-primary/10 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
      style={{ borderColor: ink(0.08) }}
    >
      <dt className="text-base font-bold text-text-primary">
        {t(entry.titleKey)}
        <EntryTags entry={entry} />
      </dt>
      <dd className="mt-2 md:mt-0">
        {entry.descriptionKey ? (
          <p className="text-base leading-relaxed" style={{ color: BODY_TEXT }}>
            {t(entry.descriptionKey)}
          </p>
        ) : null}
        {entry.hintKey ? (
          <p className="mt-2 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
            {t(entry.hintKey)}
          </p>
        ) : null}
        <EntryChoices entry={entry} />
      </dd>
    </div>
  );
}

export function ScreenIcon({ screen }: { screen: GuideScreen }) {
  const Icon = screen.icon;

  return (
    <span
      aria-hidden="true"
      className="site-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-control"
      style={{ backgroundColor: BRAND_GREEN }}
    >
      <Icon size={22} color={ON_BRAND} />
    </span>
  );
}

export function GuideScreenSection({ screen }: { screen: GuideScreen }) {
  const { t } = useTranslation();
  const title = t(screen.titleKey);

  return (
    <section
      id={screen.id}
      aria-labelledby={`${screen.id}-title`}
      className="site-section scroll-mt-24 border-t py-12"
      style={{ borderColor: ink(0.08) }}
    >
      <div className="mb-3 flex items-center gap-4">
        <ScreenIcon screen={screen} />
        <h2
          id={`${screen.id}-title`}
          className="min-w-0 text-3xl font-bold tracking-tight text-text-primary"
        >
          {title}
        </h2>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <GuidePathLine steps={[t('settings.title'), title]} />
        {screen.platform ? <GuideTag>{t(PLATFORM_KEYS[screen.platform])}</GuideTag> : null}
      </div>
      <p className="max-w-2xl text-lg leading-relaxed" style={{ color: BODY_TEXT }}>
        {t(screen.introKey)}
      </p>
      {screen.blocks.map((block) => (
        <div key={block.titleKey ?? screen.id} className="mt-8">
          {block.titleKey ? (
            <h3 className="mb-3 text-xl font-bold text-text-primary">{t(block.titleKey)}</h3>
          ) : null}
          <dl className="-mx-4 border-b" style={{ borderColor: ink(0.08) }}>
            {block.entries.map((entry) => (
              <GuideEntryRow key={entry.id} entry={entry} />
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}

export type ContentsLink = { id: string; title: string };

type GuidePageFrameProps = {
  slug: string;
  title: string;
  intro: string;
  contents: readonly ContentsLink[];
  children: ReactNode;
};

export function GuidePageFrame({ slug, title, intro, contents, children }: GuidePageFrameProps) {
  const { t } = useTranslation();
  const href = useWebsiteHref();
  const position = GUIDE_PAGES.findIndex((page) => page.slug === slug);
  const next = GUIDE_PAGES[(position + 1) % GUIDE_PAGES.length];

  return (
    <main className="pb-20 pt-28">
      <div className="container mx-auto max-w-6xl px-4">
        <a
          href={href(GUIDE_PATH)}
          className="text-sm font-semibold transition-colors hover:text-accent-primary"
          style={{ color: BODY_TEXT_SOFT }}
        >
          {t('websiteGuide.layout.backToGuide')}
        </a>
        <h1 className="mb-4 mt-3 max-w-3xl text-4xl font-bold tracking-tight text-text-primary md:text-5xl">
          {title}
        </h1>
        <p className="mb-10 max-w-2xl text-lg leading-relaxed" style={{ color: BODY_TEXT }}>
          {intro}
        </p>

        <div className="gap-x-14 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav
            aria-label={t('websiteGuide.layout.onThisPage')}
            className="mb-10 lg:sticky lg:top-28 lg:mb-0 lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto"
          >
            <p className="mb-2 text-sm font-semibold" style={{ color: BODY_TEXT_SOFT }}>
              {t('websiteGuide.layout.onThisPage')}
            </p>
            <ul className="space-y-1">
              {contents.map(({ id, title: label }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="block py-1 text-base font-semibold text-text-primary underline-offset-4 hover:underline"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <p
              className="mb-2 mt-8 hidden text-sm font-semibold lg:block"
              style={{ color: BODY_TEXT_SOFT }}
            >
              {t('websiteGuide.layout.otherPages')}
            </p>
            <ul className="hidden space-y-1 lg:block">
              {GUIDE_PAGES.filter((page) => page.slug !== slug).map((page) => (
                <li key={page.slug}>
                  <a
                    href={href(guidePath(page.slug))}
                    className="block py-1 text-sm underline-offset-4 hover:underline"
                    style={{ color: BODY_TEXT }}
                  >
                    {t(page.titleKey)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            {children}
            <GuideClosing nextHref={href(guidePath(next.slug))} nextTitle={t(next.titleKey)} />
          </div>
        </div>
      </div>
    </main>
  );
}

function GuideClosing({ nextHref, nextTitle }: { nextHref: string; nextTitle: string }) {
  const { t } = useTranslation();

  return (
    <section className="site-section border-t pt-10" style={{ borderColor: ink(0.08) }}>
      <p className="mb-8 text-lg" style={{ color: BODY_TEXT }}>
        {t('websiteGuide.layout.next')}{' '}
        <a
          href={nextHref}
          className="font-bold underline underline-offset-4"
          style={{ color: BRAND_GREEN_BRIGHT }}
        >
          {nextTitle}
        </a>
      </p>
      <GuideHelp />
    </section>
  );
}

export function GuideHelp() {
  const { t } = useTranslation();

  return (
    <div className="max-w-2xl">
      <h2 className="mb-2 text-2xl font-bold text-text-primary">
        {t('websiteGuide.layout.helpTitle')}
      </h2>
      <p className="mb-6 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
        {t('websiteGuide.layout.helpBody')}{' '}
        <a
          href={SUPPORT_MAILTO_URL}
          className="font-semibold underline underline-offset-4"
          style={{ color: BRAND_GREEN_BRIGHT }}
        >
          {t('websiteGuide.layout.helpLink')}
        </a>
      </p>
      <StoreButtons />
    </div>
  );
}

export function GuidePictureFigure({ picture }: { picture: GuidePicture }) {
  const { i18n, t } = useTranslation();
  const { prefix } = localeForLanguage(i18n.resolvedLanguage ?? i18n.language);

  return (
    <figure className="items-center gap-x-12 gap-y-6 md:grid md:grid-cols-[17rem_minmax(0,1fr)]">
      <div
        className="site-card relative mx-auto mb-6 w-64 overflow-hidden rounded-sheet border md:mb-0 md:w-full"
        style={{ borderColor: CARD_BORDER }}
      >
        <img
          src={withExpoBaseUrl(`/images/guide/${prefix}/${picture.file}.webp`)}
          alt={t(picture.altKey)}
          width={720}
          height={1560}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
        {picture.markers.map(({ id, left, top }, index) => (
          <span
            key={id}
            aria-hidden="true"
            className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-sm font-bold tabular-nums"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              backgroundColor: '#ffffff',
              borderColor: '#0a0a0a',
              color: '#0a0a0a',
            }}
          >
            {index + 1}
          </span>
        ))}
      </div>
      <figcaption>
        <h3 className="mb-4 text-xl font-bold text-text-primary">{t(picture.titleKey)}</h3>
        <ol className="space-y-4">
          {picture.markers.map(({ id, labelKey }, index) => (
            <li key={id} className="flex gap-4">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums"
                style={{ backgroundColor: BRAND_GREEN, color: ON_BRAND }}
              >
                {index + 1}
              </span>
              <span className="min-w-0 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
                {t(labelKey)}
              </span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
