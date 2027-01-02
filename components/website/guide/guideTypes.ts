import type { LucideIcon } from 'lucide-react-native';

import type { WebsiteSeoRouteKey } from '@/components/website/websiteMetadata';
import type { ChoiceText } from '@/constants/settingChoices';
import type { SETTINGS } from '@/constants/settingDefinitions';

export type GuideSetting = keyof typeof SETTINGS;

export type GuidePlatform = 'android' | 'phone';

export type GuideEntry = {
  id: string;
  titleKey: string;
  descriptionKey?: string;
  hintKey?: string;
  setting?: GuideSetting;
  byDefault?: boolean | null;
  choices?: readonly ChoiceText[];
  platform?: GuidePlatform;
};

export type GuideBlock = { titleKey?: string; entries: readonly GuideEntry[] };

export type GuideScreenContent = {
  icon: LucideIcon;
  titleKey?: string;
  subtitleKey?: string;
  introKey: string;
  platform?: GuidePlatform;
  isAvailable?: () => boolean;
  blocks: readonly GuideBlock[];
};

export type GuideScreen = GuideScreenContent & { id: string; titleKey: string };

export type SettingsGuideGroup = { titleKey: string; screens: readonly GuideScreen[] };

export type SettingsGuidePage = {
  slug: string;
  routeKey: WebsiteSeoRouteKey;
  titleKey: string;
  headingKey: string;
  introKey: string;
  groups: readonly SettingsGuideGroup[];
};
