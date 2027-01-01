import { Bluetooth, ChartNoAxesCombined, Dumbbell, TrendingUp } from 'lucide-react-native';

import type { GuideScreenContent } from '@/components/website/guide/guideTypes';
import type { SettingsScreenId } from '@/constants/settingsMenu';

export const TRAINING_SCREENS = {
  'workout-settings': {
    icon: Dumbbell,
    introKey: 'websiteGuide.screens.workoutSettings',
    blocks: [
      {
        titleKey: 'workoutSettings.autonomy.title',
        entries: [
          {
            id: 'suggest-weights',
            titleKey: 'workoutSettings.autonomy.suggest',
            descriptionKey: 'workoutSettings.autonomy.suggestHint',
            hintKey: 'websiteGuide.entries.suggestWeightsHint',
            setting: 'workoutAutonomy',
            byDefault: true,
          },
          {
            id: 'weight-first',
            titleKey: 'settings.advancedSettings.progressionModeWeightFirst',
            descriptionKey: 'settings.advancedSettings.progressionModeWeightFirstSubtitle',
            hintKey: 'websiteGuide.entries.weightFirstHint',
            setting: 'progressionMode',
            byDefault: false,
          },
        ],
      },
      {
        titleKey: 'workoutSettings.restTimer.title',
        entries: [
          {
            id: 'rest-auto-start',
            titleKey: 'workoutSettings.restTimer.autoStart',
            descriptionKey: 'workoutSettings.restTimer.autoStartHint',
            setting: 'autoStartRestTimer',
          },
          {
            id: 'rest-game',
            titleKey: 'workoutSettings.restTimer.restGame',
            descriptionKey: 'workoutSettings.restTimer.restGameDescription',
            setting: 'restGame',
          },
          {
            id: 'rest-haptics',
            titleKey: 'workoutSettings.restTimer.haptics',
            descriptionKey: 'workoutSettings.restTimer.hapticsHint',
            setting: 'restTimerHaptics',
            platform: 'phone',
          },
          {
            id: 'stronger-haptics',
            titleKey: 'workoutSettings.restTimer.strongHaptics',
            descriptionKey: 'workoutSettings.restTimer.strongHapticsHint',
            setting: 'restHapticStrength',
            byDefault: false,
            platform: 'phone',
          },
          {
            id: 'alert-sound',
            titleKey: 'workoutSettings.restTimer.alertSound',
            descriptionKey: 'workoutSettings.restTimer.alertSoundHint',
            setting: 'restAlertSound',
            byDefault: true,
            platform: 'phone',
          },
          {
            id: 'heads-up',
            titleKey: 'workoutSettings.restTimer.headsUp',
            descriptionKey: 'workoutSettings.restTimer.headsUpHint',
            setting: 'restHeadsUpSeconds',
          },
          {
            id: 'default-rest',
            titleKey: 'workoutSettings.restTimer.defaultRest',
            descriptionKey: 'workoutSettings.restTimer.defaultRestHint',
            setting: 'defaultRestSeconds',
          },
        ],
      },
      {
        titleKey: 'workoutSettings.gyms.title',
        entries: [
          {
            id: 'my-gyms',
            titleKey: 'workoutSettings.gyms.add',
            descriptionKey: 'workoutSettings.gyms.subtitle',
            hintKey: 'websiteGuide.entries.gymsHint',
            setting: 'activeGymId',
          },
        ],
      },
      {
        titleKey: 'workoutSettings.restrictions.title',
        entries: [
          {
            id: 'exercises-to-avoid',
            titleKey: 'websiteGuide.entries.restrictions.title',
            descriptionKey: 'workoutSettings.restrictions.subtitle',
            hintKey: 'websiteGuide.entries.restrictions.hint',
            choices: [
              { titleKey: 'workoutSettings.restrictions.kind.never' },
              { titleKey: 'workoutSettings.restrictions.kind.injury' },
              { titleKey: 'workoutSettings.restrictions.kind.dislike' },
            ],
          },
        ],
      },
    ],
  },
  devices: {
    icon: Bluetooth,
    introKey: 'websiteGuide.screens.devices',
    platform: 'phone',
    blocks: [
      {
        entries: [
          {
            id: 'add-device',
            titleKey: 'devices.add',
            descriptionKey: 'websiteGuide.entries.addDevice',
          },
        ],
      },
      {
        titleKey: 'devices.inWorkouts.title',
        entries: [
          {
            id: 'sensor-auto-connect',
            titleKey: 'devices.inWorkouts.autoConnect',
            descriptionKey: 'devices.inWorkouts.autoConnectHint',
            setting: 'sensorAutoConnect',
          },
          {
            id: 'sensor-chart-data',
            titleKey: 'devices.inWorkouts.chartData',
            descriptionKey: 'devices.inWorkouts.chartDataHint',
            setting: 'bleGenerateChartPayload',
          },
        ],
      },
    ],
  },
  'comeback-plan': {
    icon: TrendingUp,
    introKey: 'websiteGuide.screens.comeback',
    blocks: [],
  },
  'your-year': {
    icon: ChartNoAxesCombined,
    introKey: 'websiteGuide.screens.yourYear',
    blocks: [],
  },
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;
