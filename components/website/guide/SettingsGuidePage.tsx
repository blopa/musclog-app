import { useTranslation } from 'react-i18next';

import { pageScreens } from './guideModel';
import { GuidePageFrame, GuideScreenSection } from './GuideParts';
import type { SettingsGuidePage as SettingsGuidePageData } from './settingsGuide';

export function SettingsGuidePage({ page }: { page: SettingsGuidePageData }) {
  const { t } = useTranslation();
  const screens = pageScreens(page);

  return (
    <GuidePageFrame
      slug={page.slug}
      title={t(page.headingKey)}
      intro={t(page.introKey)}
      contents={screens.map(({ id, titleKey }) => ({ id, title: t(titleKey) }))}
    >
      {screens.map((screen) => (
        <GuideScreenSection key={screen.id} screen={screen} />
      ))}
    </GuidePageFrame>
  );
}
