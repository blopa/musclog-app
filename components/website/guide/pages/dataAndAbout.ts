import { Cloud, FileText, HardDrive, LifeBuoy, Megaphone } from 'lucide-react-native';

import type { GuideScreenContent, SettingsGuideGroup } from '@/components/website/guide/guideTypes';
import type { SettingsScreenId } from '@/constants/settingsMenu';
import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';

export const DATA_SCREENS = {
  'musclog-cloud': {
    icon: Cloud,
    introKey: 'websiteGuide.screens.cloud',
    isAvailable: () => cloudBaseUrl() !== null,
    blocks: [
      {
        entries: [
          {
            id: 'cloud-uploaded',
            titleKey: 'cloud.intro.uploaded.title',
            descriptionKey: 'cloud.intro.uploaded.description',
          },
          {
            id: 'cloud-stays',
            titleKey: 'cloud.intro.stays.title',
            descriptionKey: 'cloud.intro.stays.description',
          },
          {
            id: 'cloud-readable',
            titleKey: 'cloud.intro.readable.title',
            descriptionKey: 'cloud.intro.readable.description',
          },
          {
            id: 'cloud-assistants',
            titleKey: 'cloud.assistants.title',
            descriptionKey: 'cloud.assistants.intro',
          },
          {
            id: 'cloud-delete',
            titleKey: 'cloud.delete.action',
            descriptionKey: 'cloud.delete.body',
          },
        ],
      },
    ],
  },
  'backups-and-data': {
    icon: HardDrive,
    introKey: 'settings.advancedSettings.backupReminder',
    blocks: [
      {
        titleKey: 'settings.advancedSettings.dataPortability',
        entries: [
          {
            id: 'export-data',
            titleKey: 'settings.advancedSettings.exportFitnessData',
            descriptionKey: 'settings.advancedSettings.exportFitnessDataSubtitle',
            hintKey: 'websiteGuide.entries.exportHint',
          },
          {
            id: 'local-backups',
            titleKey: 'settings.advancedSettings.manageLocalBackups',
            descriptionKey: 'settings.advancedSettings.manageLocalBackupsSubtitle',
          },
          {
            id: 'storage',
            titleKey: 'settings.advancedSettings.storage.title',
            descriptionKey: 'settings.advancedSettings.storageSubtitle',
            platform: 'phone',
          },
          {
            id: 'import-data',
            titleKey: 'settings.advancedSettings.importFitnessData',
            descriptionKey: 'settings.advancedSettings.importFitnessDataSubtitle',
            hintKey: 'websiteGuide.entries.importHint',
          },
          {
            id: 'optical-transfer',
            titleKey: 'settings.advancedSettings.opticalTransfer',
            descriptionKey: 'settings.advancedSettings.opticalTransferSubtitle',
            hintKey: 'websiteGuide.entries.opticalHint',
          },
          {
            id: 'import-workouts',
            titleKey: 'workoutImport.entry.title',
            descriptionKey: 'workoutImport.entry.subtitle',
            hintKey: 'websiteGuide.entries.importWorkoutsHint',
          },
          {
            id: 'export-encryption',
            titleKey: 'settings.advancedSettings.requireExportEncryption',
            descriptionKey: 'settings.advancedSettings.requireExportEncryptionSubtitle',
            setting: 'requireExportEncryption',
          },
        ],
      },
      {
        titleKey: 'bleWorkoutData.sectionTitle',
        entries: [
          {
            id: 'sensor-files',
            titleKey: 'bleWorkoutData.title',
            descriptionKey: 'bleWorkoutData.subtitle',
          },
        ],
      },
      {
        titleKey: 'settings.advancedSettings.dataManagement',
        entries: [
          {
            id: 'advanced-data',
            titleKey: 'settings.advancedSettings.enableAdvancedDataManagement',
            descriptionKey: 'settings.advancedSettings.enableAdvancedDataManagementSubtitle',
            hintKey: 'websiteGuide.entries.advancedDataHint',
            setting: 'advancedDataManagement',
            choices: [
              {
                titleKey: 'settings.advancedSettings.manageFoodData',
                descriptionKey: 'settings.advancedSettings.manageFoodDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageNutritionLogsData',
                descriptionKey: 'settings.advancedSettings.manageNutritionLogsDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageMealsData',
                descriptionKey: 'settings.advancedSettings.manageMealsDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.managePortionsData',
                descriptionKey: 'settings.advancedSettings.managePortionsDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageWorkoutsData',
                descriptionKey: 'settings.advancedSettings.manageWorkoutsDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageWorkoutsLogData',
                descriptionKey: 'settings.advancedSettings.manageWorkoutsLogDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageMetricsData',
                descriptionKey: 'settings.advancedSettings.manageMetricsDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageExercisesData',
                descriptionKey: 'settings.advancedSettings.manageExercisesDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageGoalsData',
                descriptionKey: 'settings.advancedSettings.manageGoalsDataSubtitle',
              },
              {
                titleKey: 'settings.advancedSettings.manageCheckinsData',
                descriptionKey: 'settings.advancedSettings.manageCheckinsDataSubtitle',
              },
              {
                titleKey: 'settings.chatMessages.title',
                descriptionKey: 'settings.chatMessages.subtitle',
              },
            ],
          },
        ],
      },
      {
        titleKey: 'settings.advancedSettings.dangerZone',
        entries: [
          {
            id: 'clear-app-data',
            titleKey: 'settings.advancedSettings.clearAppData',
            descriptionKey: 'settings.advancedSettings.clearAppDataSubtitle',
            hintKey: 'settings.advancedSettings.clearAppDataWarning',
          },
        ],
      },
    ],
  },
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;

export const ABOUT_GROUP: SettingsGuideGroup = {
  titleKey: 'settings.groups.about',
  screens: [
    {
      id: 'help-and-feedback',
      icon: LifeBuoy,
      titleKey: 'settings.helpAndFeedback.title',
      subtitleKey: 'settings.helpAndFeedback.subtitle',
      introKey: 'websiteGuide.screens.help',
      blocks: [
        {
          entries: [
            {
              id: 'report-bug',
              titleKey: 'settings.helpAndFeedback.reportBug',
              descriptionKey: 'settings.helpAndFeedback.githubHint',
            },
            {
              id: 'request-feature',
              titleKey: 'settings.helpAndFeedback.requestFeature',
              descriptionKey: 'settings.helpAndFeedback.githubHint',
            },
            {
              id: 'sources',
              titleKey: 'common.sources.title',
              descriptionKey: 'common.sources.subtitle',
            },
            {
              id: 'email-support',
              titleKey: 'settings.helpAndFeedback.email',
              descriptionKey: 'settings.helpAndFeedback.emailHint',
            },
            {
              id: 'rate-musclog',
              titleKey: 'settings.helpAndFeedback.rate',
              descriptionKey: 'settings.helpAndFeedback.rateHint',
              platform: 'android',
            },
            {
              id: 'support-musclog',
              titleKey: 'supporter.row.title',
              descriptionKey: 'supporter.explanation',
              platform: 'phone',
            },
          ],
        },
      ],
    },
    {
      id: 'whats-new',
      icon: Megaphone,
      titleKey: 'whatsNew.settingsCard.title',
      subtitleKey: 'whatsNew.settingsCard.subtitle',
      introKey: 'websiteGuide.screens.whatsNew',
      blocks: [],
    },
    {
      id: 'legal',
      icon: FileText,
      titleKey: 'websiteGuide.legal.title',
      subtitleKey: 'websiteGuide.legal.subtitle',
      introKey: 'websiteGuide.screens.legal',
      blocks: [
        {
          entries: [
            {
              id: 'terms',
              titleKey: 'settings.termsOfService',
              descriptionKey: 'websiteGuide.entries.terms',
            },
            {
              id: 'privacy-policy',
              titleKey: 'settings.privacyPolicy',
              descriptionKey: 'websiteGuide.entries.privacyPolicy',
            },
            {
              id: 'notices',
              titleKey: 'onDeviceAi.notices.link',
              descriptionKey: 'onDeviceAi.notices.linkSubtitle',
            },
            {
              id: 'support-project',
              titleKey: 'settings.supportProject.title',
              descriptionKey: 'websiteGuide.entries.supportProject',
            },
          ],
        },
      ],
    },
  ],
};
