import {
  SETTINGS_MENU,
  type SettingsGroupId,
  type SettingsMenuScreen,
  type SettingsScreenId,
} from '@/constants/settingsMenu';

import type { GuideScreenContent, SettingsGuideGroup, SettingsGuidePage } from './guideTypes';
import { AI_AND_VOICE_SCREENS } from './pages/aiAndVoice';
import { ABOUT_GROUP, DATA_SCREENS } from './pages/dataAndAbout';
import { FOOD_AND_HEALTH_SCREENS } from './pages/foodAndHealth';
import { GENERAL_SCREENS } from './pages/general';
import { TRAINING_SCREENS } from './pages/training';

const SCREEN_CONTENT: Record<SettingsScreenId, GuideScreenContent> = {
  ...GENERAL_SCREENS,
  ...TRAINING_SCREENS,
  ...FOOD_AND_HEALTH_SCREENS,
  ...AI_AND_VOICE_SCREENS,
  ...DATA_SCREENS,
};

function menuGroup({
  titleKey,
  screens,
}: {
  titleKey: string;
  screens: readonly SettingsMenuScreen[];
}): SettingsGuideGroup {
  return {
    titleKey,
    screens: screens.map((screen) => {
      const content = SCREEN_CONTENT[screen.id];

      return {
        ...content,
        id: screen.id,
        titleKey: content.titleKey ?? screen.titleKey,
        subtitleKey: content.subtitleKey ?? screen.subtitleKey,
      };
    }),
  };
}

type GroupPage = Omit<SettingsGuidePage, 'groups' | 'titleKey'> & {
  titleKey?: string;
  extraGroups?: readonly SettingsGuideGroup[];
};

const PAGE_OF_GROUP: Record<SettingsGroupId, GroupPage> = {
  general: {
    slug: 'general-settings',
    routeKey: 'guideGeneral',
    headingKey: 'websiteGuide.pages.general.title',
    introKey: 'websiteGuide.pages.general.intro',
  },
  training: {
    slug: 'training-settings',
    routeKey: 'guideTraining',
    headingKey: 'websiteGuide.pages.training.title',
    introKey: 'websiteGuide.pages.training.intro',
  },
  nutritionHealth: {
    slug: 'food-and-health-settings',
    routeKey: 'guideFoodHealth',
    headingKey: 'websiteGuide.pages.foodAndHealth.title',
    introKey: 'websiteGuide.pages.foodAndHealth.intro',
  },
  ai: {
    slug: 'ai-and-voice-settings',
    routeKey: 'guideAiVoice',
    headingKey: 'websiteGuide.pages.aiAndVoice.title',
    introKey: 'websiteGuide.pages.aiAndVoice.intro',
  },
  data: {
    slug: 'data-settings',
    routeKey: 'guideData',
    titleKey: 'websiteGuide.dataAndAbout',
    headingKey: 'websiteGuide.pages.dataAndAbout.title',
    introKey: 'websiteGuide.pages.dataAndAbout.intro',
    extraGroups: [ABOUT_GROUP],
  },
};

export const SETTINGS_GUIDE_PAGES: readonly SettingsGuidePage[] = SETTINGS_MENU.map((group) => {
  const { titleKey = group.titleKey, extraGroups = [], ...page } = PAGE_OF_GROUP[group.id];

  return { ...page, titleKey, groups: [menuGroup(group), ...extraGroups] };
});
