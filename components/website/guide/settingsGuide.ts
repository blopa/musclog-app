import {
  SETTINGS_MENU,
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

const [general, training, nutritionHealth, ai, data] = SETTINGS_MENU;

export const SETTINGS_GUIDE_PAGES: readonly SettingsGuidePage[] = [
  {
    slug: 'general-settings',
    routeKey: 'guideGeneral',
    titleKey: 'settings.groups.general',
    headingKey: 'websiteGuide.pages.general.title',
    introKey: 'websiteGuide.pages.general.intro',
    groups: [menuGroup(general)],
  },
  {
    slug: 'training-settings',
    routeKey: 'guideTraining',
    titleKey: 'settings.groups.training',
    headingKey: 'websiteGuide.pages.training.title',
    introKey: 'websiteGuide.pages.training.intro',
    groups: [menuGroup(training)],
  },
  {
    slug: 'food-and-health-settings',
    routeKey: 'guideFoodHealth',
    titleKey: 'settings.groups.nutritionHealth',
    headingKey: 'websiteGuide.pages.foodAndHealth.title',
    introKey: 'websiteGuide.pages.foodAndHealth.intro',
    groups: [menuGroup(nutritionHealth)],
  },
  {
    slug: 'ai-and-voice-settings',
    routeKey: 'guideAiVoice',
    titleKey: 'settings.groups.ai',
    headingKey: 'websiteGuide.pages.aiAndVoice.title',
    introKey: 'websiteGuide.pages.aiAndVoice.intro',
    groups: [menuGroup(ai)],
  },
  {
    slug: 'data-settings',
    routeKey: 'guideData',
    titleKey: 'websiteGuide.dataAndAbout',
    headingKey: 'websiteGuide.pages.dataAndAbout.title',
    introKey: 'websiteGuide.pages.dataAndAbout.intro',
    groups: [menuGroup(data), ABOUT_GROUP],
  },
];
