import { useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { blogPostPath } from '@/components/website/blogRoutes';
import { exerciseSearchPath } from '@/components/website/exerciseSearchParam';
import { localeForLanguage, WEBSITE_LOCALES } from '@/components/website/localeRoutes';
import {
  PROGRAM_GUIDE_POSTS,
  PROGRAM_PDF_SIZES,
  PROGRAM_PDF_SLUGS,
  PROGRAM_RELATED,
  PROGRAM_SLUGS,
  programPath,
  programPdfPath,
} from '@/components/website/programRoutes';
import {
  getProgram,
  programOpenUrl,
  workoutCount,
} from '@/components/website/programs/programsModel';
import { StoreButtons } from '@/components/website/StoreButtons';
import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import {
  BODY_TEXT,
  BODY_TEXT_SOFT,
  BRAND_GREEN,
  BRAND_GREEN_BRIGHT,
  CARD_BORDER,
  ink,
  MUTED,
  ON_BRAND,
} from '@/components/website/websiteColors';
import {
  languageForLocaleParam,
  metadataForPage,
  websiteCopy,
} from '@/components/website/websiteMetadata';
import { WebsitePageSeo } from '@/components/website/WebsiteSeo';
import { FaqPageJsonLd } from '@/components/website/WebsiteStructuredData';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import dePrograms from '@/lang/locales/de-de/websitePrograms.json';
import enPrograms from '@/lang/locales/en-us/websitePrograms.json';
import esPrograms from '@/lang/locales/es-es/websitePrograms.json';
import frPrograms from '@/lang/locales/fr-fr/websitePrograms.json';
import itPrograms from '@/lang/locales/it-it/websitePrograms.json';
import nlPrograms from '@/lang/locales/nl-nl/websitePrograms.json';
import plPrograms from '@/lang/locales/pl-pl/websitePrograms.json';
import ptPrograms from '@/lang/locales/pt-br/websitePrograms.json';
import ruPrograms from '@/lang/locales/ru-ru/websitePrograms.json';
import trPrograms from '@/lang/locales/tr-tr/websitePrograms.json';
import zhPrograms from '@/lang/locales/zh-cn/websitePrograms.json';
import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

const PDF_SIZE_LABELS: Record<string, string> = { a4: 'A4', letter: 'US Letter' };

interface ProgramAbout {
  who: string;
  week: string;
  progress: string;
  faq: { q: string; a: string }[];
}

export async function generateStaticParams(): Promise<{ locale: string; slug: string }[]> {
  return WEBSITE_LOCALES.flatMap(({ prefix }) =>
    PROGRAM_SLUGS.map((slug) => ({ locale: prefix, slug }))
  );
}

export default function ProgramPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { i18n, t } = useTranslation(undefined, { keyPrefix: 'websitePrograms' });
  const { t: layoutT } = useTranslation(undefined, { keyPrefix: 'websiteTools.layout' });
  const { t: commonT } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const href = useWebsiteHref();
  const program = useMemo(() => getProgram(String(slug), language), [slug, language]);
  const summaries = t('summaries', { returnObjects: true }) as Record<string, string>;
  const how = t('detail.how', { returnObjects: true }) as string[];

  if (!program) {
    return (
      <main className="pb-20 pt-28">
        <div className="container mx-auto max-w-5xl px-4">
          <h1 className="mb-3 text-3xl font-bold text-text-primary">{t('detail.notFoundTitle')}</h1>
          <p className="mb-4 text-base" style={{ color: BODY_TEXT }}>
            {t('detail.notFoundBody')}
          </p>
          <a
            href={href('/programs')}
            className="font-semibold underline"
            style={{ color: BRAND_GREEN_BRIGHT }}
          >
            {t('detail.allPrograms')}
          </a>
        </div>
      </main>
    );
  }

  const dayLabel = (position: number) => t('detail.dayLabel', { n: formatInteger(position) });
  const summary = summaries[program.slug] ?? program.description ?? '';
  const copy = websiteCopy(language);
  const about = (t('about', { returnObjects: true }) as Record<string, ProgramAbout | undefined>)[
    program.slug
  ];
  const related = ((PROGRAM_RELATED as Record<string, string[] | undefined>)[program.slug] ?? [])
    .map((slug) => getProgram(slug, language))
    .filter((item) => item !== null);
  const guidePost = (PROGRAM_GUIDE_POSTS as Record<string, string | undefined>)[program.slug];
  const hasPdf = (PROGRAM_PDF_SLUGS as string[]).includes(program.slug);
  const pdfPrefix = localeForLanguage(language).prefix;
  const reps = (min: number | undefined, top: number) =>
    min === undefined ? formatInteger(top) : `${formatInteger(min)}–${formatInteger(top)}`;

  return (
    <main className="pb-20 pt-28">
      <WebsitePageSeo
        page={{
          title: `${t('detail.metaTitle', { title: program.title })} | ${copy.seo.siteName}`,
          description: summary,
          canonicalPath: programPath(program.slug),
        }}
      />
      {about ? (
        <FaqPageJsonLd items={about.faq.map((item) => ({ question: item.q, answer: item.a }))} />
      ) : null}
      <div className="container mx-auto max-w-5xl px-4">
        <a
          href={href('/programs')}
          className="text-sm font-semibold transition-colors hover:text-accent-primary"
          style={{ color: BODY_TEXT_SOFT }}
        >
          {t('detail.allPrograms')}
        </a>
        <h1 className="mb-3 mt-3 text-4xl font-bold tracking-tight text-text-primary md:text-5xl">
          {program.title}
        </h1>
        <p className="mb-2 text-sm font-semibold" style={{ color: BODY_TEXT_SOFT }}>
          {[
            t(`difficulty.${program.difficulty}`),
            t('index.workouts', { count: workoutCount(program) }),
            ...(program.durationMinutes
              ? [t('index.minutes', { minutes: program.durationMinutes })]
              : []),
          ].reduce((first, second) => commonT('common.joinDot', { first, second }))}
        </p>
        <p className="mb-8 max-w-3xl text-base leading-relaxed" style={{ color: BODY_TEXT }}>
          {summary}
        </p>

        <section className="mb-10 max-w-3xl">
          <h2 className="mb-2 text-xl font-bold text-text-primary">{t('detail.openTitle')}</h2>
          <p className="mb-4 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
            {t('detail.openBody')}
          </p>
          <a
            href={programOpenUrl(program, dayLabel)}
            className="site-key site-tone-primary inline-flex min-h-11 items-center rounded-control px-5 py-2.5 text-sm font-bold"
            style={{ backgroundColor: BRAND_GREEN, color: ON_BRAND }}
          >
            {t('detail.openButton')}
          </a>
        </section>

        {hasPdf ? (
          <section className="mb-10 max-w-3xl">
            <h2 className="mb-2 text-xl font-bold text-text-primary">{t('detail.pdfTitle')}</h2>
            <p className="mb-4 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
              {t('detail.pdfBody')}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {PROGRAM_PDF_SIZES.map((size) => (
                <a
                  key={size}
                  href={withExpoBaseUrl(programPdfPath(program.slug, pdfPrefix, size))}
                  download
                  className="text-base font-bold underline underline-offset-2"
                  style={{ color: BRAND_GREEN_BRIGHT }}
                >
                  {t('detail.pdfDownload', { size: PDF_SIZE_LABELS[size] })}
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {program.days.map((day) => (
          <section key={day.position} className="mb-8">
            <h2 className="mb-3 text-2xl font-bold text-text-primary">
              {day.name ?? dayLabel(day.position)}
            </h2>
            <div className="site-card overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead>
                  <tr style={{ color: BODY_TEXT_SOFT }}>
                    <th className="pb-2 pr-3 font-semibold">{t('detail.exercise')}</th>
                    <th className="pb-2 pr-3 font-semibold">{t('detail.setsReps')}</th>
                    <th className="pb-2 font-semibold">{t('detail.rest')}</th>
                  </tr>
                </thead>
                <tbody>
                  {day.exercises.map((exercise, index) => (
                    <tr
                      key={`${exercise.exerciseSlug}-${index}`}
                      className="border-t align-top"
                      style={{ borderColor: CARD_BORDER }}
                    >
                      <td className="py-2 pr-3">
                        <a
                          href={href(exerciseSearchPath(exercise.name))}
                          className="font-semibold text-text-primary underline-offset-2 hover:underline"
                        >
                          {exercise.name}
                        </a>
                        {exercise.supersetGroup ? (
                          <span className="ml-2 text-xs" style={{ color: MUTED }}>
                            {t('detail.supersetGroup', { group: exercise.supersetGroup })}
                          </span>
                        ) : null}
                        {exercise.notes ? (
                          <span className="mt-0.5 block text-xs" style={{ color: MUTED }}>
                            {exercise.notes}
                          </span>
                        ) : null}
                      </td>
                      <td
                        className="whitespace-nowrap py-2 pr-3 tabular-nums"
                        style={{ color: BODY_TEXT }}
                      >
                        {formatInteger(exercise.sets)} × {reps(exercise.minReps, exercise.reps)}
                      </td>
                      <td
                        className="whitespace-nowrap py-2 tabular-nums"
                        style={{ color: BODY_TEXT }}
                      >
                        {exercise.restSeconds === undefined
                          ? ''
                          : t('detail.restSeconds', {
                              seconds: formatInteger(exercise.restSeconds),
                            })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {about ? (
          <section
            className="site-section mt-10 max-w-3xl border-t pt-8"
            style={{ borderColor: ink(0.08) }}
          >
            {(
              [
                ['whoTitle', about.who],
                ['weekTitle', about.week],
                ['progressTitle', about.progress],
              ] as const
            ).map(([titleKey, body]) => (
              <div key={titleKey} className="mb-6">
                <h2 className="mb-2 text-2xl font-bold text-text-primary">
                  {t(`detail.${titleKey}`)}
                </h2>
                <p className="text-base leading-relaxed" style={{ color: BODY_TEXT }}>
                  {body}
                </p>
              </div>
            ))}
            <h2 className="mb-3 mt-8 text-2xl font-bold text-text-primary">
              {t('detail.faqTitle')}
            </h2>
            <dl>
              {about.faq.map((item) => (
                <div key={item.q} className="mb-4">
                  <dt className="mb-1 text-base font-semibold text-text-primary">{item.q}</dt>
                  <dd className="text-base leading-relaxed" style={{ color: BODY_TEXT }}>
                    {item.a}
                  </dd>
                </div>
              ))}
            </dl>
            {related.length > 0 ? (
              <>
                <h2 className="mb-2 mt-8 text-2xl font-bold text-text-primary">
                  {t('detail.relatedTitle')}
                </h2>
                <ul>
                  {related.map((item) => (
                    <li key={item.slug} className="mb-1">
                      <a
                        href={href(programPath(item.slug))}
                        className="font-semibold underline"
                        style={{ color: BRAND_GREEN_BRIGHT }}
                      >
                        {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        ) : null}

        <section
          className="site-section mt-10 max-w-3xl border-t pt-8"
          style={{ borderColor: ink(0.08) }}
        >
          <h2 className="mb-3 text-2xl font-bold text-text-primary">{t('detail.howTitle')}</h2>
          {how.map((paragraph) => (
            <p
              key={paragraph}
              className="mb-3 text-base leading-relaxed"
              style={{ color: BODY_TEXT }}
            >
              {paragraph}
            </p>
          ))}
        </section>

        {guidePost ? (
          <section
            className="site-section mt-10 max-w-3xl border-t pt-8"
            style={{ borderColor: ink(0.08) }}
          >
            <h2 className="mb-2 text-2xl font-bold text-text-primary">{t('detail.guideTitle')}</h2>
            <p className="mb-3 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
              {t('detail.guideBody')}
            </p>
            <a
              href={href(blogPostPath(guidePost))}
              className="font-semibold underline"
              style={{ color: BRAND_GREEN_BRIGHT }}
            >
              {t('detail.guideLink', { title: program.title })}
            </a>
          </section>
        ) : null}

        <section
          className="site-section mt-10 max-w-3xl border-t pt-8"
          style={{ borderColor: ink(0.08) }}
        >
          <h2 className="mb-2 text-2xl font-bold text-text-primary">{layoutT('ctaTitle')}</h2>
          <p className="mb-5 text-base leading-relaxed" style={{ color: BODY_TEXT }}>
            {layoutT('ctaBody')}
          </p>
          <StoreButtons />
        </section>
      </div>
    </main>
  );
}

const PROGRAMS_COPY = {
  'en-us': enPrograms,
  'es-es': esPrograms,
  'nl-nl': nlPrograms,
  'pt-br': ptPrograms,
  'ru-ru': ruPrograms,
  'de-de': dePrograms,
  'fr-fr': frPrograms,
  'it-it': itPrograms,
  'pl-pl': plPrograms,
  'tr-tr': trPrograms,
  'zh-cn': zhPrograms,
};

export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  const language = languageForLocaleParam(params.locale);
  const program = getProgram(String(params.slug), language);
  const copy = websiteCopy(language);
  if (!program) {
    return metadataForPage(
      {
        title: `${copy.seo.siteName}`,
        description: copy.seo.routes.programs.description,
        canonicalPath: '/programs',
        robots: 'noindex, nofollow',
      },
      language
    );
  }

  const programsCopy = (
    PROGRAMS_COPY[language.toLowerCase() as keyof typeof PROGRAMS_COPY] ?? PROGRAMS_COPY['en-us']
  ).websitePrograms;
  const summaries = programsCopy.summaries as Record<string, string>;
  return metadataForPage(
    {
      title: `${programsCopy.detail.metaTitle.replace('{{title}}', program.title)} | ${copy.seo.siteName}`,
      description: summaries[program.slug] ?? copy.seo.routes.programs.description,
      canonicalPath: programPath(program.slug),
    },
    language
  );
};
