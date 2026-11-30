import type { LoggyPoseName } from '@/components/LoggyPose';
import { WEEKLY_REVIEW_ROUTE } from '@/constants/weeklyReviewRoute';
import { YEAR_IN_REVIEW_ROUTE } from '@/constants/yearInReviewRoute';
import { aiSetupRoute, aiStepRoute, ON_DEVICE_AI_ROUTE } from '@/utils/onboardingRoutes';

export const WHATS_NEW_ICONS = [
  'layout',
  'list',
  'target',
  'trendingUp',
  'timer',
  'dumbbell',
  'calendar',
  'heart',
  'shuffle',
  'shield',
  'flame',
  'settings',
  'bot',
  'smile',
  'fileUp',
  'undo',
  'share',
  'scale',
  'activity',
  'camera',
  'mic',
  'wifiOff',
  'circleCheck',
  'key',
  'languages',
  'database',
  'lock',
  'trash',
] as const;
export type WhatsNewIconName = (typeof WHATS_NEW_ICONS)[number];

/**
 * Loggy poses a release may name (a subset of `LoggyPoseName`). Each is the joke or the job of the
 * page that names it: `running` introduces him, `writing` is the import (and, in 2.18.0, the meal
 * camera's notes: you write a few lines beside your photos), `trophy` the year story, `flex`
 * strength levels and `magnify` the training-load map; `iron` (dumbbell overhead, VIP rosette, an
 * IRON kettlebell) opens the Musclog Iron tour. The on-device AI pages use `celebrating` (the AI
 * now on the phone), `magnify` (it looks at your meal photo) and `reading` (you read and check
 * every result). On the voice page (2.18.15) he acts out whichever sentence is tapped: `eating`
 * (a meal), `coffee` (the same breakfast again), `magnify` (a food search), `flex` (a weigh-in),
 * `lifting` (a workout), `running` (a run), `salad` (the camera), `writing` (a note), `pointing`
 * (a screen) and `thinking` (a question). The 2.19.0 supporter screen uses `lifting` under
 * "Spot me?".
 */
export const WHATS_NEW_POSES = [
  'celebrating',
  'iron',
  'running',
  'writing',
  'trophy',
  'flex',
  'magnify',
  'reading',
  'eating',
  'coffee',
  'lifting',
  'salad',
  'pointing',
  'thinking',
] as const satisfies readonly LoggyPoseName[];
export type WhatsNewPoseName = (typeof WHATS_NEW_POSES)[number];

/** Facts about the person's data that can gate a whole page of a release. */
export const WHATS_NEW_CONDITIONS = [
  'cycleTracking',
  'premium',
  'onDeviceAiPossible',
  'supporter',
] as const;
export type WhatsNewCondition = (typeof WHATS_NEW_CONDITIONS)[number];
export type WhatsNewContext = Record<WhatsNewCondition, boolean>;
/** Nothing is known: every conditional page stays hidden. */
export const EMPTY_WHATS_NEW_CONTEXT: WhatsNewContext = {
  cycleTracking: false,
  premium: false,
  onDeviceAiPossible: false,
  supporter: false,
};

export const WHATS_NEW_SETTINGS = [
  'workoutView',
  'workoutAutonomy',
  'progressionMode',
  'autoStartRestTimer',
  'restTimerHaptics',
  'reviewWeekday',
  'showLoggy',
  'animatedLoggy',
  'aiMealCameraFlow',
  'navCenterAction',
] as const;
export type WhatsNewSetting = (typeof WHATS_NEW_SETTINGS)[number];

type SettingSpec = { kind: 'enum'; values: readonly string[] } | { kind: 'boolean' | 'weekday' };
export const WHATS_NEW_SETTING_CATALOG = {
  workoutView: { kind: 'enum', values: ['guided', 'inline'] },
  workoutAutonomy: { kind: 'enum', values: ['suggest', 'manual'] },
  progressionMode: { kind: 'enum', values: ['reps_first', 'weight_first'] },
  autoStartRestTimer: { kind: 'boolean' },
  restTimerHaptics: { kind: 'boolean' },
  reviewWeekday: { kind: 'weekday' },
  showLoggy: { kind: 'boolean' },
  animatedLoggy: { kind: 'boolean' },
  aiMealCameraFlow: { kind: 'enum', values: ['detailed', 'quick'] },
  navCenterAction: { kind: 'enum', values: ['camera', 'voice'] },
} as const satisfies Record<WhatsNewSetting, SettingSpec>;

export type WhatsNewSettingValues = {
  [K in WhatsNewSetting]: (typeof WHATS_NEW_SETTING_CATALOG)[K] extends {
    values: readonly (infer V)[];
  }
    ? V
    : (typeof WHATS_NEW_SETTING_CATALOG)[K]['kind'] extends 'boolean'
      ? boolean
      : number;
};
export type WhatsNewSettingValue = WhatsNewSettingValues[WhatsNewSetting];

export function isWhatsNewSettingValue<K extends WhatsNewSetting>(
  setting: K,
  value: unknown
): value is WhatsNewSettingValues[K] {
  const spec = WHATS_NEW_SETTING_CATALOG[setting];
  switch (spec.kind) {
    case 'enum':
      return typeof value === 'string' && (spec.values as readonly string[]).includes(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'weekday':
      return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6;
  }
}

export const WHATS_NEW_ACTIONS = [
  'openWorkoutSettings',
  'openCardioLog',
  'openWeeklyReview',
  'openWorkouts',
  'openProfileAiSetup',
  'openWorkoutImport',
  'openYearInReview',
  'openProgress',
  'openPremium',
  'openOnDeviceAiSetup',
  'openSupporter',
] as const;
export type WhatsNewAction = (typeof WHATS_NEW_ACTIONS)[number];
export const WHATS_NEW_ACTION_CATALOG = {
  openWorkoutSettings: { kind: 'modal' },
  openCardioLog: { kind: 'modal' },
  openWeeklyReview: { kind: 'route', route: WEEKLY_REVIEW_ROUTE },
  openWorkouts: { kind: 'route', route: '/app/workout/workouts' },
  openProfileAiSetup: { kind: 'route', route: aiSetupRoute('setup', 'profile') },
  openWorkoutImport: { kind: 'modal' },
  openYearInReview: { kind: 'route', route: YEAR_IN_REVIEW_ROUTE },
  openProgress: { kind: 'route', route: '/app/progress' },
  openPremium: { kind: 'modal' },
  openSupporter: { kind: 'modal' },
  openOnDeviceAiSetup: {
    kind: 'route',
    route: aiStepRoute(ON_DEVICE_AI_ROUTE, { nextRoute: '/app/settings' }),
  },
} as const satisfies Record<WhatsNewAction, { kind: 'modal' } | { kind: 'route'; route: string }>;
export type WhatsNewRoute = Extract<
  (typeof WHATS_NEW_ACTION_CATALOG)[WhatsNewAction],
  { kind: 'route' }
>['route'];
export type WhatsNewModalAction = {
  [K in WhatsNewAction]: (typeof WHATS_NEW_ACTION_CATALOG)[K]['kind'] extends 'modal' ? K : never;
}[WhatsNewAction];
