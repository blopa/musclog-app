import { useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';

import { FIND_YOUR_WAY } from '@/components/website/guide/findYourWay';
import { FindYourWayPage } from '@/components/website/guide/FindYourWayPage';
import { GUIDE_SLUGS, settingsGuidePage } from '@/components/website/guide/guideModel';
import { SettingsGuidePage } from '@/components/website/guide/SettingsGuidePage';
import { WEBSITE_LOCALES } from '@/components/website/localeRoutes';
import { fixedPageMetadata, languageForLocaleParam } from '@/components/website/websiteMetadata';

export async function generateStaticParams(): Promise<{ locale: string; slug: string }[]> {
  return WEBSITE_LOCALES.flatMap(({ prefix }) =>
    GUIDE_SLUGS.map((slug) => ({ locale: prefix, slug }))
  );
}

export default function GuidePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const page = settingsGuidePage(String(slug));

  return page ? <SettingsGuidePage page={page} /> : <FindYourWayPage />;
}

export const generateMetadata: GenerateMetadataFunction = (_request, params) =>
  fixedPageMetadata(
    settingsGuidePage(String(params.slug))?.routeKey ?? FIND_YOUR_WAY.routeKey,
    languageForLocaleParam(params.locale)
  );
