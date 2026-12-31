import { AlertTriangle, FileText, Mail, Scale } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { AiGatewayLinks } from '@/components/website/AiGatewayLinks';
import { localeStaticParams } from '@/components/website/localeStaticParams';
import {
  BODY_TEXT_SOFT,
  brand,
  BRAND_GREEN_BRIGHT,
  ink,
  MUTED,
} from '@/components/website/websiteColors';
import { fixedMetadataFor } from '@/components/website/websiteMetadata';
import { SUPPORT_EMAIL, SUPPORT_MAILTO_URL } from '@/constants/misc';

export default function Terms() {
  const { t } = useTranslation(undefined, { keyPrefix: 'website.terms' });
  const { t: tWebsite } = useTranslation(undefined, { keyPrefix: 'website.contact' });

  const highlights = [
    {
      icon: FileText,
      title: t('highlights.agreement.title'),
      description: t('highlights.agreement.description'),
    },
    {
      icon: Scale,
      title: t('highlights.liability.title'),
      description: t('highlights.liability.description'),
    },
    {
      icon: AlertTriangle,
      title: t('highlights.warranty.title'),
      description: t('highlights.warranty.description'),
    },
  ];

  const definitionItems = [
    {
      term: t('sections.definitions.application.term'),
      def: t('sections.definitions.application.def'),
    },
    { term: t('sections.definitions.company.term'), def: t('sections.definitions.company.def') },
    { term: t('sections.definitions.device.term'), def: t('sections.definitions.device.def') },
    { term: t('sections.definitions.service.term'), def: t('sections.definitions.service.def') },
    { term: t('sections.definitions.you.term'), def: t('sections.definitions.you.def') },
  ];

  const aiOutputItems = t('sections.aiOutput.items', { returnObjects: true }) as string[];

  const sections = [
    {
      title: t('sections.interpretation.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.interpretation.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.interpretation.content2')}
          </p>
          <ul className="space-y-2 text-sm" style={{ color: BODY_TEXT_SOFT }}>
            {definitionItems.map(({ term, def }) => (
              <li key={term} className="flex gap-2">
                <span className="mt-0.5 text-text-primary">›</span>
                <span>
                  <strong className="text-text-primary">{term}:</strong> {def}
                </span>
              </li>
            ))}
          </ul>
        </>
      ),
    },
    {
      title: t('sections.acknowledgment.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.acknowledgment.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.acknowledgment.content2')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.acknowledgment.content3')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.eligibility.title'),
      content: (
        <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
          {t('sections.eligibility.content')}
        </p>
      ),
    },
    {
      title: t('sections.links.title'),
      content: (
        <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
          {t('sections.links.content')}
        </p>
      ),
    },
    {
      title: t('sections.subscription.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.subscription.content1')}
          </p>
          <AiGatewayLinks />
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.subscription.content2')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.subscription.content3')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.subscription.content4')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.subscription.content5')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.cloud.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.cloud.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.cloud.content2')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.cloud.content3')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.cloud.content4')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.cloud.content5')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.supporter.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.supporter.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.supporter.content2')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.supporter.content3')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.supporter.content4')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.aiOutput.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.aiOutput.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.aiOutput.content2')}
          </p>
          <ol className="list-decimal space-y-3 pl-6" style={{ color: BODY_TEXT_SOFT }}>
            {aiOutputItems.map((item) => (
              <li key={item} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ol>
        </>
      ),
    },
    {
      title: t('sections.termination.title'),
      content: (
        <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
          {t('sections.termination.content')}
        </p>
      ),
    },
    {
      title: t('sections.liability.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.liability.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.liability.content2')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.liability.content3')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.disclaimer.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.disclaimer.content1')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.disclaimer.content2')}
          </p>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.disclaimer.content3')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.disclaimer.content4')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.governingLaw.title'),
      content: (
        <>
          <p className="mb-4 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.governingLaw.content1')}
          </p>
          <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('sections.governingLaw.content2')}
          </p>
        </>
      ),
    },
    {
      title: t('sections.changes.title'),
      content: (
        <p className="leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
          {t('sections.changes.content')}
        </p>
      ),
    },
  ];

  return (
    <>
      <main className="relative overflow-hidden pb-20 pt-24">
        <div className="container relative z-10 mx-auto max-w-5xl px-4">
          <div className="mb-10 text-center">
            <h1 className="mb-3 text-4xl font-bold text-text-primary md:text-5xl">
              {t('titleStart')} <span style={{ color: BRAND_GREEN_BRIGHT }}>{t('conditions')}</span>
            </h1>
            <p className="text-sm" style={{ color: MUTED }}>
              {t('lastUpdated')}
            </p>
          </div>

          <div className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {highlights.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="site-card flex flex-col items-center gap-3 rounded-control border p-5 text-center"
                style={{
                  borderColor: ink(0.1),
                  backgroundColor: ink(0.03),
                }}
              >
                <div
                  className="site-tile site-tone-cyan flex h-10 w-10 items-center justify-center rounded-full border"
                  style={{
                    backgroundColor: brand(0.1),
                    borderColor: brand(0.2),
                  }}
                >
                  <Icon className="h-5 w-5" color={BRAND_GREEN_BRIGHT} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">{title}</p>
                  <p className="mt-0.5 text-xs" style={{ color: MUTED }}>
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <p className="mb-10 leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
            {t('intro')}
          </p>

          <div className="space-y-10">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="mb-3 text-xl font-semibold" style={{ color: BRAND_GREEN_BRIGHT }}>
                  {section.title}
                </h2>
                {section.content}
              </section>
            ))}
          </div>

          <div
            className="site-card site-tone-cyan mt-14 rounded-control border p-6"
            style={{
              borderColor: ink(0.1),
              backgroundColor: ink(0.03),
            }}
          >
            <div className="mb-2 flex items-center gap-2">
              <Mail className="h-5 w-5" color={BRAND_GREEN_BRIGHT} />
              <h3 className="font-semibold text-text-primary">{t('contact.title')}</h3>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
              {t('contact.content')}{' '}
              <a
                href={SUPPORT_MAILTO_URL}
                className="hover:underline"
                style={{ color: BRAND_GREEN_BRIGHT }}
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: BODY_TEXT_SOFT }}>
              {tWebsite('operator')}
            </p>
          </div>
        </div>
      </main>
    </>
  );
}

export const generateStaticParams = localeStaticParams;

export const generateMetadata = fixedMetadataFor('terms');
