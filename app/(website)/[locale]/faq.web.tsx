import {
  BookOpen,
  ChevronDown,
  Dumbbell,
  FlaskConical,
  HelpCircle,
  Salad,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { GUIDE_PATH } from '@/components/website/guide/guideModel';
import { localeStaticParams } from '@/components/website/localeStaticParams';
import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import {
  BODY_TEXT_SOFT,
  BRAND_GREEN_BRIGHT,
  brandBright,
  HEADING_TEXT,
  hue,
  ink,
  MUTED,
} from '@/components/website/websiteColors';
import { WebsiteLoggy } from '@/components/website/WebsiteLoggy';
import { fixedMetadataFor } from '@/components/website/websiteMetadata';
import { FaqPageJsonLd, type FaqPageJsonLdItem } from '@/components/website/WebsiteStructuredData';
import { SUPPORT_MAILTO_URL } from '@/constants/misc';
import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';
('use client');

interface Citation {
  label: string;
  url: string;
}

interface FaqItem {
  question: string;
  answer: string;
  answer2?: string;
  formula?: string;
  formulaCaption?: string;
  bullets?: string[];
  citations?: Citation[];
  table?: { head: string[]; rows: string[][] };
}

interface FaqCategory {
  id: string;
  label: string;
  icon: typeof HelpCircle;
  color: string;
  borderColor: string;
  bgColor: string;
  items: FaqItem[];
}

const CATEGORY_VISUAL_CONFIG = {
  general: {
    tone: 'site-tone-primary',
    bgColor: brandBright(0.06),
    borderColor: brandBright(0.25),
    color: BRAND_GREEN_BRIGHT,
    icon: HelpCircle,
  },
  nutrition: {
    tone: 'site-tone-cyan',
    bgColor: hue('info', 0.06),
    borderColor: hue('info', 0.25),
    color: hue('info'),
    icon: Salad,
  },
  workout: {
    tone: 'site-tone-lilac',
    bgColor: hue('purple', 0.06),
    borderColor: hue('purple', 0.25),
    color: hue('purple'),
    icon: Dumbbell,
  },
  methodology: {
    tone: 'site-tone-yellow',
    bgColor: hue('amber', 0.06),
    borderColor: hue('amber', 0.25),
    color: hue('amber'),
    icon: FlaskConical,
  },
} as const;

type CategoryId = keyof typeof CATEGORY_VISUAL_CONFIG;

function CitationChip({ label, url }: Citation) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="site-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all hover:scale-[1.02]"
      style={{
        backgroundColor: hue('info', 0.06),
        borderColor: hue('info', 0.3),
        color: hue('info'),
      }}
    >
      <BookOpen size={11} color={hue('info')} />
      {label}
    </a>
  );
}

function FormulaBlock({ formula, caption }: { formula: string; caption?: string }) {
  return (
    <div
      className="site-card my-4 overflow-x-auto rounded-control border px-5 py-3"
      style={{
        backgroundColor: brandBright(0.04),
        borderColor: brandBright(0.2),
      }}
    >
      <code className="block font-mono text-sm tracking-wide" style={{ color: BRAND_GREEN_BRIGHT }}>
        {formula}
      </code>
      {caption ? (
        <p className="mt-2 text-xs" style={{ color: MUTED }}>
          {caption}
        </p>
      ) : null}
    </div>
  );
}

function DataTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div
      className="site-card my-4 overflow-x-auto rounded-control border"
      style={{ borderColor: ink(0.08) }}
    >
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr style={{ backgroundColor: ink(0.04) }}>
            {head.map((h) => (
              <th
                key={h}
                className="px-4 py-3 text-left font-semibold text-text-primary first:rounded-tl-xl last:rounded-tr-xl"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t" style={{ borderColor: ink(0.06) }}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  className="px-4 py-3"
                  style={{ color: j === 0 ? HEADING_TEXT : BODY_TEXT_SOFT }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AccordionItem({
  accentColor,
  isOpen,
  item,
  onToggle,
  sourcesLabel,
}: {
  accentColor: string;
  isOpen: boolean;
  item: FaqItem;
  onToggle: () => void;
  sourcesLabel: string;
}) {
  return (
    <div
      className="site-card overflow-hidden rounded-card border transition-all"
      style={{
        backgroundColor: isOpen ? ink(0.03) : ink(0.015),
        borderColor: isOpen ? `${accentColor}33` : ink(0.08),
      }}
    >
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <span className="text-base font-semibold text-text-primary">{item.question}</span>
        <span
          className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        >
          <ChevronDown size={18} color={isOpen ? accentColor : MUTED} />
        </span>
      </button>

      {isOpen ? (
        <div className="px-6 pb-6">
          <div className="mb-4 border-t" style={{ borderColor: ink(0.06) }} />

          <p className="mb-3 text-sm leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {item.answer}
          </p>

          {item.bullets && item.bullets.length > 0 ? (
            <ul className="mb-3 space-y-2">
              {item.bullets.map((b, i) => (
                <li key={i} className="flex gap-2.5 text-sm" style={{ color: BODY_TEXT_SOFT }}>
                  <span className="mt-1 shrink-0" style={{ color: accentColor }}>
                    ›
                  </span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {item.formula ? (
            <FormulaBlock formula={item.formula} caption={item.formulaCaption} />
          ) : null}

          {item.table ? <DataTable head={item.table.head} rows={item.table.rows} /> : null}

          {item.answer2 ? (
            <p className="mb-3 text-sm leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
              {item.answer2}
            </p>
          ) : null}

          {item.citations && item.citations.length > 0 ? (
            <div className="mt-4">
              <p className="mb-2.5 text-xs font-semibold tracking-widest" style={{ color: MUTED }}>
                {sourcesLabel}
              </p>
              <div className="site-chips flex flex-wrap gap-2">
                {item.citations.map((c) => (
                  <CitationChip key={c.url} label={c.label} url={c.url} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function Faq() {
  const { t } = useTranslation(undefined, { keyPrefix: 'website.faq' });
  const { t: translate } = useTranslation();
  const href = useWebsiteHref();

  const [activeCategoryId, setActiveCategoryId] = useState<CategoryId>('general');
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);

  const translatedCategories = t('categories', { returnObjects: true }) as Record<
    CategoryId,
    { label: string; items: FaqItem[] }
  >;

  const extraItems: Partial<Record<CategoryId, FaqItem[]>> =
    cloudBaseUrl() === null
      ? {}
      : { general: [{ question: t('cloud.question'), answer: t('cloud.answer') }] };

  const faqCategories: FaqCategory[] = (Object.keys(CATEGORY_VISUAL_CONFIG) as CategoryId[]).map(
    (id) => ({
      id,
      items: [...translatedCategories[id].items, ...(extraItems[id] ?? [])],
      label: translatedCategories[id].label,
      ...CATEGORY_VISUAL_CONFIG[id],
    })
  );

  const activeCategory = faqCategories.find((c) => c.id === activeCategoryId) ?? faqCategories[0];
  const ActiveCategoryIcon = activeCategory.icon;

  const handleCategoryChange = (id: CategoryId) => {
    setActiveCategoryId(id);
    setOpenQuestion(null);
  };

  const jsonLdItems: FaqPageJsonLdItem[] = faqCategories.flatMap((category) =>
    category.items.map((item) => ({
      question: item.question,
      answer: [item.answer, item.answer2, ...(item.bullets ?? [])].filter(Boolean).join(' '),
    }))
  );

  return (
    <>
      <FaqPageJsonLd items={jsonLdItems} />
      <main className="relative overflow-hidden pb-24 pt-24">
        <div className="container relative z-10 mx-auto max-w-4xl px-4">
          <div className="mb-14 text-center">
            <WebsiteLoggy pose="thinking" className="mx-auto mb-6 h-28 w-auto md:h-36" />
            <h1 className="mb-4 text-4xl font-bold text-text-primary md:text-5xl">
              {t('titlePrefix')}{' '}
              <span style={{ color: BRAND_GREEN_BRIGHT }}>{t('titleHighlight')}</span>
            </h1>
            <p
              className="mx-auto max-w-xl text-sm leading-relaxed md:text-base"
              style={{ color: BODY_TEXT_SOFT }}
            >
              {t('description')}
            </p>
            <a
              href={href(GUIDE_PATH)}
              className="mt-4 inline-block text-sm font-semibold underline underline-offset-4"
              style={{ color: BRAND_GREEN_BRIGHT }}
            >
              {translate('websiteGuide.index.title')}
            </a>
          </div>

          <div className="mb-8 flex flex-wrap justify-center gap-2">
            {faqCategories.map((cat) => {
              const isActive = cat.id === activeCategoryId;
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id as CategoryId)}
                  aria-pressed={isActive}
                  className={`site-key site-solid ${isActive ? CATEGORY_VISUAL_CONFIG[cat.id as CategoryId].tone : ''} inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition-all`}
                  style={{
                    backgroundColor: isActive ? cat.bgColor : 'transparent',
                    borderColor: isActive ? cat.borderColor : ink(0.1),
                    color: isActive ? cat.color : BODY_TEXT_SOFT,
                  }}
                >
                  <Icon size={15} color={isActive ? cat.color : MUTED} />
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div
            className={`site-card ${CATEGORY_VISUAL_CONFIG[activeCategoryId].tone} mb-6 flex items-center gap-3 rounded-card border px-5 py-4`}
            style={{
              backgroundColor: activeCategory.bgColor,
              borderColor: activeCategory.borderColor,
            }}
          >
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border"
              style={{
                backgroundColor: `${activeCategory.color}18`,
                borderColor: activeCategory.borderColor,
              }}
            >
              <ActiveCategoryIcon size={18} color={activeCategory.color} />
            </div>
            <div>
              <h2 className="font-semibold text-text-primary">{activeCategory.label}</h2>
              <p className="text-xs" style={{ color: MUTED }}>
                {t('questionsCount', { count: activeCategory.items.length })}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {activeCategory.items.map((item) => (
              <AccordionItem
                key={item.question}
                accentColor={activeCategory.color}
                isOpen={openQuestion === item.question}
                item={item}
                onToggle={() =>
                  setOpenQuestion(openQuestion === item.question ? null : item.question)
                }
                sourcesLabel={t('sources')}
              />
            ))}
          </div>

          <div
            className="site-card mt-14 rounded-card border p-6 text-center"
            style={{
              backgroundColor: ink(0.02),
              borderColor: ink(0.08),
            }}
          >
            <p className="text-sm leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
              {t('footer.text')}{' '}
              <a
                href={SUPPORT_MAILTO_URL}
                className="font-medium hover:underline"
                style={{ color: BRAND_GREEN_BRIGHT }}
              >
                {t('footer.linkText')}
              </a>{' '}
              {t('footer.suffix')}
            </p>
          </div>
        </div>
      </main>
    </>
  );
}

export const generateStaticParams = localeStaticParams;

export const generateMetadata = fixedMetadataFor('faq');
