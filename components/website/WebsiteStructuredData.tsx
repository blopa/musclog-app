import { useTranslation } from 'react-i18next';

import { GITHUB_REPO_URL } from '@/constants/misc';

import { blogPostPath } from './blogRoutes';
import {
  DEFAULT_LOCALE_PREFIX,
  localeForLanguage,
  localizedPath,
  parsePublicPath,
} from './localeRoutes';
import { absoluteUrl, seoImageUrl } from './websiteMetadata';

const SITE_NAME = 'Musclog';
const LOGO_URL = seoImageUrl(DEFAULT_LOCALE_PREFIX);
const SAME_AS = [GITHUB_REPO_URL, 'https://instagram.com/musclog.app'];
const ENTITY_URL = absoluteUrl(localizedPath('/', DEFAULT_LOCALE_PREFIX));

function usePageLocation(path: string): { inLanguage: string; url: string } {
  const { i18n } = useTranslation();
  const { prefix } = localeForLanguage(i18n.resolvedLanguage ?? i18n.language);
  const localized = localizedPath(path, prefix);

  return {
    inLanguage: (parsePublicPath(localized).locale ?? localeForLanguage('en')).hreflang,
    url: absoluteUrl(localized),
  };
}

function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function WebsiteOrganizationJsonLd() {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: SITE_NAME,
        url: ENTITY_URL,
        logo: LOGO_URL,
        sameAs: SAME_AS,
      },
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: ENTITY_URL,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />
    </>
  );
}

export function SoftwareApplicationJsonLd({ description }: { description: string }) {
  const { inLanguage, url } = usePageLocation('/');
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    url,
    inLanguage,
    description,
    operatingSystem: 'ANDROID, IOS',
    applicationCategory: 'HealthApplication',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(schema) }} />
    </>
  );
}

export function WebApplicationJsonLd({
  name,
  description,
  path,
}: {
  name: string;
  description: string;
  path: string;
}) {
  const { inLanguage, url } = usePageLocation(path);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url,
    inLanguage,
    applicationCategory: 'HealthApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    provider: { '@type': 'Organization', name: SITE_NAME, url: ENTITY_URL },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(schema) }} />
    </>
  );
}

export interface FaqPageJsonLdItem {
  question: string;
  answer: string;
}

export function FaqPageJsonLd({ items }: { items: FaqPageJsonLdItem[] }) {
  if (items.length === 0) {
    return null;
  }

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: answer,
      },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(schema) }} />
    </>
  );
}

interface BlogListingJsonLdPost {
  slug: string;
  title: string;
}

interface BlogListingJsonLdProps {
  canonicalPath: string;
  description: string;
  positionOffset: number;
  posts: BlogListingJsonLdPost[];
  title: string;
}

export function BlogListingJsonLd({
  canonicalPath,
  description,
  positionOffset,
  posts,
  title,
}: BlogListingJsonLdProps) {
  const { inLanguage, url } = usePageLocation(canonicalPath);
  const { i18n } = useTranslation();
  const { prefix } = localeForLanguage(i18n.resolvedLanguage ?? i18n.language);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url,
    inLanguage,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: posts.length,
      itemListElement: posts.map((post, index) => ({
        '@type': 'ListItem',
        position: positionOffset + index + 1,
        name: post.title,
        url: absoluteUrl(localizedPath(blogPostPath(post.slug), prefix)),
      })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(schema) }} />
    </>
  );
}

interface BlogPostingJsonLdProps {
  canonicalPath: string;
  category: string;
  date: string;
  description: string;
  tags: string[];
  title: string;
}

export function BlogPostingJsonLd({
  canonicalPath,
  category,
  date,
  description,
  tags,
  title,
}: BlogPostingJsonLdProps) {
  const { inLanguage, url } = usePageLocation(canonicalPath);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: description || title,
    inLanguage,
    datePublished: date,
    articleSection: category,
    keywords: tags,
    image: LOGO_URL,
    mainEntityOfPage: url,
    url,
    author: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: ENTITY_URL,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: ENTITY_URL,
      logo: {
        '@type': 'ImageObject',
        url: LOGO_URL,
      },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(schema) }} />
    </>
  );
}
