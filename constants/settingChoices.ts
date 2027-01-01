import {
  ArrowLeftRight,
  Camera,
  Clock,
  Columns2,
  Dumbbell,
  EyeOff,
  Flame,
  Gauge,
  LayoutGrid,
  type LucideIcon,
  Mic,
  Rows2,
  Rows3,
  Ruler,
  Scale,
  Utensils,
} from 'lucide-react-native';

import type {
  AiMealCameraFlow,
  CycleNotificationStyle,
  EnergyUnit,
  FoodDiaryGrouping,
  FoodSearchProvider,
  HomeBalanceScores,
  HomeHeatmapLayout,
  HomeHeatmaps,
  HomeSummaryCard,
  NavCenterAction,
  NavItemKey,
  SpeechEngineChoice,
  Units,
} from '@/constants/settings';
import type { SpeechModelId } from '@/constants/speechModels';
import type { TrackingFocus } from '@/constants/trackingFocus';
import type { AiImageTier } from '@/utils/aiImagePlan';
import type { ThinkingLevel } from '@/utils/aiThinkingLevel';
import type { CycleGoal } from '@/utils/cycle/types';
import type {
  AccountabilityStyle,
  LockScreenDetail,
  PauseChoice,
} from '@/utils/notificationPolicy';
import type { NutritionDisplayMacro } from '@/utils/nutritionDisplay';
import type { OnDeviceEngine } from '@/utils/onDeviceEngine';

export type ChoiceText = { labelKey: string; descriptionKey?: string };
export type DescribedChoice = Required<ChoiceText>;
export type ChoiceCopy = DescribedChoice & { icon: LucideIcon };

export const TRACKING_FOCUS_COPY: Record<TrackingFocus, DescribedChoice> = {
  both: {
    labelKey: 'settings.trackingFocus.options.both.label',
    descriptionKey: 'settings.trackingFocus.options.both.description',
  },
  workout: {
    labelKey: 'settings.trackingFocus.options.workout.label',
    descriptionKey: 'settings.trackingFocus.options.workout.description',
  },
  nutrition: {
    labelKey: 'settings.trackingFocus.options.nutrition.label',
    descriptionKey: 'settings.trackingFocus.options.nutrition.description',
  },
};

export const NAV_CENTER_ACTION_COPY: Record<
  NavCenterAction,
  ChoiceCopy & { webDescriptionKey?: string }
> = {
  auto: {
    icon: ArrowLeftRight,
    labelKey: 'settings.visualSettings.centerButton.options.auto.label',
    descriptionKey: 'settings.visualSettings.centerButton.options.auto.description',
  },
  camera: {
    icon: Camera,
    labelKey: 'settings.visualSettings.centerButton.options.camera.label',
    descriptionKey: 'settings.visualSettings.centerButton.options.camera.description',
  },
  voice: {
    icon: Mic,
    labelKey: 'settings.visualSettings.centerButton.options.voice.label',
    descriptionKey: 'settings.visualSettings.centerButton.options.voice.description',
    webDescriptionKey: 'settings.visualSettings.centerButton.options.voice.descriptionWeb',
  },
};

export const NAV_ITEM_COPY: Record<NavItemKey, ChoiceText> = {
  workouts: { labelKey: 'settings.visualSettings.navItems.workouts' },
  food: { labelKey: 'settings.visualSettings.navItems.food' },
  profile: { labelKey: 'settings.visualSettings.navItems.profile' },
  coach: { labelKey: 'settings.visualSettings.navItems.coach' },
  cycle: { labelKey: 'settings.visualSettings.navItems.cycle' },
  settings: { labelKey: 'settings.visualSettings.navItems.settings' },
  progress: { labelKey: 'settings.visualSettings.navItems.progress' },
  checkin: { labelKey: 'settings.visualSettings.navItems.checkin' },
  notes: { labelKey: 'settings.visualSettings.navItems.notes' },
};

export const HOME_SUMMARY_CARD_COPY: Record<HomeSummaryCard, ChoiceCopy> = {
  daily_summary: {
    icon: LayoutGrid,
    labelKey: 'settings.homeSummaryCard.options.daily_summary.label',
    descriptionKey: 'settings.homeSummaryCard.options.daily_summary.description',
  },
  weekly_streak: {
    icon: Flame,
    labelKey: 'settings.homeSummaryCard.options.weekly_streak.label',
    descriptionKey: 'settings.homeSummaryCard.options.weekly_streak.description',
  },
};

export const HOME_HEATMAPS_COPY: Record<HomeHeatmaps, ChoiceCopy> = {
  none: {
    icon: EyeOff,
    labelKey: 'settings.homeHeatmaps.options.none.label',
    descriptionKey: 'settings.homeHeatmaps.options.none.description',
  },
  workouts: {
    icon: Dumbbell,
    labelKey: 'settings.homeHeatmaps.options.workouts.label',
    descriptionKey: 'settings.homeHeatmaps.options.workouts.description',
  },
  nutrition: {
    icon: Utensils,
    labelKey: 'settings.homeHeatmaps.options.nutrition.label',
    descriptionKey: 'settings.homeHeatmaps.options.nutrition.description',
  },
  both: {
    icon: LayoutGrid,
    labelKey: 'settings.homeHeatmaps.options.both.label',
    descriptionKey: 'settings.homeHeatmaps.options.both.description',
  },
};

export const HOME_HEATMAP_LAYOUT_COPY: Record<HomeHeatmapLayout, ChoiceCopy> = {
  full: {
    icon: Rows2,
    labelKey: 'settings.homeHeatmaps.layout.options.full.label',
    descriptionKey: 'settings.homeHeatmaps.layout.options.full.description',
  },
  side_by_side: {
    icon: Columns2,
    labelKey: 'settings.homeHeatmaps.layout.options.side_by_side.label',
    descriptionKey: 'settings.homeHeatmaps.layout.options.side_by_side.description',
  },
  compact: {
    icon: Rows3,
    labelKey: 'settings.homeHeatmaps.layout.options.compact.label',
    descriptionKey: 'settings.homeHeatmaps.layout.options.compact.description',
  },
};

export const HOME_BALANCE_SCORES_COPY: Record<HomeBalanceScores, ChoiceCopy> = {
  none: {
    icon: EyeOff,
    labelKey: 'settings.homeBalanceScores.options.none.label',
    descriptionKey: 'settings.homeBalanceScores.options.none.description',
  },
  training: {
    icon: Dumbbell,
    labelKey: 'settings.homeBalanceScores.options.training.label',
    descriptionKey: 'settings.homeBalanceScores.options.training.description',
  },
  diet: {
    icon: Utensils,
    labelKey: 'settings.homeBalanceScores.options.diet.label',
    descriptionKey: 'settings.homeBalanceScores.options.diet.description',
  },
  both: {
    icon: Gauge,
    labelKey: 'settings.homeBalanceScores.options.both.label',
    descriptionKey: 'settings.homeBalanceScores.options.both.description',
  },
};

export const LOCK_SCREEN_DETAIL_COPY: Record<LockScreenDetail, ChoiceText> = {
  full: { labelKey: 'settings.notificationsSettings.lockScreenOptions.full' },
  minimal: { labelKey: 'settings.notificationsSettings.lockScreenOptions.minimal' },
};

export const ACCOUNTABILITY_COPY: Record<AccountabilityStyle, DescribedChoice> = {
  structured: {
    labelKey: 'settings.notificationsSettings.accountability.structured',
    descriptionKey: 'settings.notificationsSettings.accountabilityHints.structured',
  },
  gentle: {
    labelKey: 'settings.notificationsSettings.accountability.gentle',
    descriptionKey: 'settings.notificationsSettings.accountabilityHints.gentle',
  },
  flexible: {
    labelKey: 'settings.notificationsSettings.accountability.flexible',
    descriptionKey: 'settings.notificationsSettings.accountabilityHints.flexible',
  },
};

export const NOTIFICATION_PAUSE_COPY: Record<PauseChoice, ChoiceText> = {
  off: { labelKey: 'settings.notificationsSettings.pauseOptions.off' },
  '3': { labelKey: 'settings.notificationsSettings.pauseOptions.days3' },
  '7': { labelKey: 'settings.notificationsSettings.pauseOptions.week' },
};

export const FOOD_DIARY_GROUPING_COPY: Record<FoodDiaryGrouping, ChoiceCopy> = {
  categories: {
    icon: Rows3,
    labelKey: 'settings.foodDiary.grouping.options.categories.label',
    descriptionKey: 'settings.foodDiary.grouping.options.categories.description',
  },
  time: {
    icon: Clock,
    labelKey: 'settings.foodDiary.grouping.options.time.label',
    descriptionKey: 'settings.foodDiary.grouping.options.time.description',
  },
};

export const NUTRITION_MACRO_COPY: Record<NutritionDisplayMacro, ChoiceText> = {
  carbs: { labelKey: 'settings.nutritionDisplay.carbs' },
  protein: { labelKey: 'settings.nutritionDisplay.protein' },
  fats: { labelKey: 'settings.nutritionDisplay.fats' },
  fiber: { labelKey: 'settings.nutritionDisplay.fiber' },
  alcohol: { labelKey: 'settings.nutritionDisplay.alcohol' },
};

export const AI_MEAL_CAMERA_FLOW_COPY: Record<AiMealCameraFlow, DescribedChoice> = {
  detailed: {
    labelKey: 'settings.aiSettings.mealCameraFlow.detailed',
    descriptionKey: 'settings.aiSettings.mealCameraFlow.detailedHint',
  },
  quick: {
    labelKey: 'settings.aiSettings.mealCameraFlow.quick',
    descriptionKey: 'settings.aiSettings.mealCameraFlow.quickHint',
  },
};

export const THINKING_LEVEL_COPY: Record<ThinkingLevel, DescribedChoice> = {
  off: {
    labelKey: 'settings.aiSettings.thinkingLevel.levels.off.name',
    descriptionKey: 'settings.aiSettings.thinkingLevel.levels.off.description',
  },
  medium: {
    labelKey: 'settings.aiSettings.thinkingLevel.levels.medium.name',
    descriptionKey: 'settings.aiSettings.thinkingLevel.levels.medium.description',
  },
  high: {
    labelKey: 'settings.aiSettings.thinkingLevel.levels.high.name',
    descriptionKey: 'settings.aiSettings.thinkingLevel.levels.high.description',
  },
  tokenmaxxing: {
    labelKey: 'settings.aiSettings.thinkingLevel.levels.tokenmaxxing.name',
    descriptionKey: 'settings.aiSettings.thinkingLevel.levels.tokenmaxxing.description',
  },
};

export const AI_IMAGE_TIER_COPY: Record<AiImageTier, DescribedChoice> = {
  low: {
    labelKey: 'settings.aiSettings.photoQuality.tier.low.label',
    descriptionKey: 'settings.aiSettings.photoQuality.tier.low.hint',
  },
  medium: {
    labelKey: 'settings.aiSettings.photoQuality.tier.medium.label',
    descriptionKey: 'settings.aiSettings.photoQuality.tier.medium.hint',
  },
  high: {
    labelKey: 'settings.aiSettings.photoQuality.tier.high.label',
    descriptionKey: 'settings.aiSettings.photoQuality.tier.high.hint',
  },
  max: {
    labelKey: 'settings.aiSettings.photoQuality.tier.max.label',
    descriptionKey: 'settings.aiSettings.photoQuality.tier.max.hint',
  },
};

export const SPEECH_ENGINE_COPY: Record<SpeechEngineChoice, DescribedChoice> = {
  auto: {
    labelKey: 'speechRecognition.engine.auto',
    descriptionKey: 'speechRecognition.engine.autoHint',
  },
  system: {
    labelKey: 'speechRecognition.engine.system',
    descriptionKey: 'speechRecognition.engine.systemHint',
  },
  local: {
    labelKey: 'speechRecognition.engine.local',
    descriptionKey: 'speechRecognition.engine.localHint',
  },
};

export const SPEECH_MODEL_COPY: Record<'auto', ChoiceText> &
  Record<SpeechModelId, DescribedChoice> = {
  auto: { labelKey: 'speechRecognition.models.option.auto' },
  tiny: {
    labelKey: 'speechRecognition.models.option.tiny',
    descriptionKey: 'speechRecognition.models.note.tiny',
  },
  base: {
    labelKey: 'speechRecognition.models.option.base',
    descriptionKey: 'speechRecognition.models.note.base',
  },
  small: {
    labelKey: 'speechRecognition.models.option.small',
    descriptionKey: 'speechRecognition.models.note.small',
  },
};

export const CYCLE_GOAL_COPY: Record<CycleGoal, ChoiceText> = {
  timing: { labelKey: 'cycle.personalize.goals.timing' },
  symptoms: { labelKey: 'cycle.personalize.goals.symptoms' },
  mood: { labelKey: 'cycle.personalize.goals.mood' },
  record: { labelKey: 'cycle.personalize.goals.record' },
};

export const CYCLE_NOTIFICATION_STYLE_COPY: Record<CycleNotificationStyle, ChoiceText> = {
  discreet: { labelKey: 'cycle.reminders.style.private' },
  subtle: { labelKey: 'cycle.reminders.style.subtle' },
  detailed: { labelKey: 'cycle.reminders.style.detailed' },
};

export const UNITS_COPY: Record<Units, ChoiceText & { icon: LucideIcon }> = {
  metric: { icon: Ruler, labelKey: 'editFitnessDetails.metric' },
  imperial: { icon: Scale, labelKey: 'editFitnessDetails.imperial' },
};

export const ENERGY_UNIT_COPY: Record<EnergyUnit, ChoiceText> = {
  kcal: { labelKey: 'settings.basicSettings.energyUnitKcal' },
  kj: { labelKey: 'settings.basicSettings.energyUnitKj' },
};

export const FOOD_SEARCH_SOURCE_COPY: Record<FoodSearchProvider, DescribedChoice> = {
  openfood: {
    labelKey: 'settings.basicSettings.foodSearchOpenFoodFacts',
    descriptionKey: 'settings.basicSettings.foodSearchOpenFoodFactsDescription',
  },
  usda: {
    labelKey: 'settings.basicSettings.foodSearchUSDA',
    descriptionKey: 'settings.basicSettings.foodSearchUSDADescription',
  },
  musclog: {
    labelKey: 'settings.basicSettings.foodSearchMusclog',
    descriptionKey: 'settings.basicSettings.foodSearchMusclogDescription',
  },
  cnf: {
    labelKey: 'settings.basicSettings.foodSearchCnf',
    descriptionKey: 'settings.basicSettings.foodSearchCnfDescription',
  },
};

export const ON_DEVICE_ENGINE_COPY: Record<OnDeviceEngine, ChoiceText> = {
  apple: { labelKey: 'onDeviceAi.settings.engine.apple' },
  gguf: { labelKey: 'onDeviceAi.settings.engine.model' },
};
