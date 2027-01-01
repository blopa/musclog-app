import type { LucideIcon } from 'lucide-react-native';

import type { WebsiteSeoRouteKey } from '@/components/website/websiteMetadata';
import type { SETTINGS } from '@/constants/settingDefinitions';
import type { SettingsService } from '@/database/services/SettingsService';

type SetterSetting = {
  [Method in keyof typeof SettingsService]: Method extends `set${infer Name}`
    ? Uncapitalize<Name>
    : never;
}[keyof typeof SettingsService];

export type GuideSetting = keyof typeof SETTINGS | SetterSetting;

export type GuidePlatform = 'android' | 'phone';

export type GuideChoice = { titleKey: string; descriptionKey?: string };

export type GuideEntry = {
  id: string;
  titleKey: string;
  descriptionKey?: string;
  hintKey?: string;
  setting?: GuideSetting;
  byDefault?: boolean | null;
  choices?: readonly GuideChoice[];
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
