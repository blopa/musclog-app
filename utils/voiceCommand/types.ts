import type { CameraMode } from '@/constants/camera';
import type { NavItemKey, Units } from '@/constants/settings';
import type { MealType } from '@/database/models/NutritionLog';
import type { CardioActivity } from '@/utils/cardioEnergy';

export const VOICE_ACTION_TOOLS = [
  'copy_meal',
  'search_food',
  'log_weight',
  'log_meal',
  'add_note',
  'go_to',
  'ask_coach',
  'start_workout',
  'log_cardio',
  'open_camera',
  'log_measurement',
  'log_body_fat',
] as const;
export type VoiceActionTool = (typeof VOICE_ACTION_TOOLS)[number];

export const VOICE_NON_ACTION_TOOLS = ['none', 'cant_determine_tool'] as const;
export type VoiceNonActionTool = (typeof VOICE_NON_ACTION_TOOLS)[number];

export const VOICE_TOOL_NAMES = [...VOICE_ACTION_TOOLS, ...VOICE_NON_ACTION_TOOLS] as const;
export type VoiceToolName = (typeof VOICE_TOOL_NAMES)[number];

export const VOICE_MEALS = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'other',
] as const satisfies readonly MealType[];

export const VOICE_DAYS = ['today', 'yesterday', 'tomorrow'] as const;
export type VoiceDay = (typeof VOICE_DAYS)[number];

export const VOICE_WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;
export type VoiceWeekday = (typeof VOICE_WEEKDAYS)[number];

export const VOICE_SOURCE_DAYS = ['today', 'yesterday', 'two_days_ago', ...VOICE_WEEKDAYS] as const;
export type VoiceSourceDay = (typeof VOICE_SOURCE_DAYS)[number];

export type VoiceWeightUnit = 'kg' | 'lb';

export type NativeVoiceModel = 'main' | 'text';

export const VOICE_SCREENS = [
  'home',
  'food',
  'workouts',
  'profile',
  'progress',
  'cycle',
  'checkin',
  'notes',
  'settings',
  'coach',
] as const satisfies readonly (NavItemKey | 'home')[];
export type VoiceScreen = (typeof VOICE_SCREENS)[number];

export const VOICE_CAMERA_MODES = ['barcode', 'food_photo', 'label'] as const;
export type VoiceCameraMode = (typeof VOICE_CAMERA_MODES)[number];

export const VOICE_ACTIVITIES = ['walk', 'run'] as const satisfies readonly CardioActivity[];

export const VOICE_MEASUREMENT_PARTS = [
  'chest',
  'waist',
  'hips',
  'arms',
  'thighs',
  'calves',
  'neck',
  'shoulders',
] as const;
export type VoiceMeasurementPart = (typeof VOICE_MEASUREMENT_PARTS)[number];

export type VoiceMeasurementEntry = { type: VoiceMeasurementPart; cm: number };

export const MAX_VOICE_COMMANDS = 1;
export const MAX_VOICE_FOOD_CHARS = 80;
export const MAX_VOICE_NOTE_CHARS = 2000;
export const MAX_VOICE_WEIGHT_CHARS = 20;

export type VoiceCommand = {
  tool: VoiceToolName;
  meal: MealType | null;
  day: VoiceDay | null;
  fromMeal: MealType | null;
  fromDay: VoiceSourceDay | null;
  food: string | null;
  weight: string | null;
  text: string | null;
  screen: VoiceScreen | null;
  cameraMode: VoiceCameraMode | null;
  activity: CardioActivity | null;
  bodyPart: VoiceMeasurementPart | null;
};

export type VoiceAction =
  | {
      kind: 'copyMeal';
      targetDay: Date;
      sourceDay: Date | null;
      meals: { source: MealType; target: MealType } | null;
    }
  | {
      kind: 'searchFood';
      day: Date;
      mealType: MealType;
      query: string;
    }
  | {
      kind: 'logWeight';
      day: Date;
      weightKg: number | null;
    }
  | {
      kind: 'logMeal';
      day: Date;
      mealType: MealType;
      description: string;
    }
  | { kind: 'logBodyFat'; day: Date; percentage: number | null }
  | { kind: 'logMeasurement'; day: Date; entries: VoiceMeasurementEntry[] }
  | { kind: 'addNote'; body: string }
  | { kind: 'goTo'; screen: VoiceScreen }
  | { kind: 'askCoach'; text: string }
  | { kind: 'openCamera'; mode: CameraMode | null }
  | { kind: 'startWorkout'; said: string }
  | { kind: 'previewWorkout'; templateId: string; planId?: string }
  | {
      kind: 'logCardio';
      day: Date;
      activity: CardioActivity;
      distanceM: number | null;
      durationS: number | null;
    };

export type VoiceActionKind = VoiceAction['kind'];

export type VoiceConfirmAction = Extract<
  VoiceAction,
  { kind: 'logWeight' | 'logBodyFat' | 'logMeasurement' }
>;

export type VoiceRejection =
  'noAction' | 'cantDetermine' | 'missingFood' | 'sourceNotEarlier' | 'unreadable';

export type VoiceResolution =
  { ok: true; action: VoiceAction } | { ok: false; reason: VoiceRejection };

export type VoiceResolveContext = {
  now: Date;
  transcript: string;
  weightUnit: VoiceWeightUnit;
  units: Units;
  chosen?: boolean;
};
