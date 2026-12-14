import type { WorkoutAutonomy } from '@/constants/settings';
import workoutTemplatesData from '@/data/workoutTemplatesData.json';
import type { EquipmentType } from '@/database/models/Exercise';
import type { LiftingExperience, WeightGoal } from '@/database/models/User';
import type { BreakLength } from '@/utils/comeback/comebackState';
import { EQUIPMENT_TYPES } from '@/utils/gym';

export const TRAINING_LOCATIONS = ['gym', 'home', 'minimal'] as const;
export type TrainingLocation = (typeof TRAINING_LOCATIONS)[number];

export const TRAINING_DAYS_OPTIONS = [1, 2, 3, 4] as const;
export const DEFAULT_TRAINING_DAYS = 3;

export const clampTrainingDays = (days: number): number =>
  Math.min(
    TRAINING_DAYS_OPTIONS[TRAINING_DAYS_OPTIONS.length - 1],
    Math.max(TRAINING_DAYS_OPTIONS[0], Math.round(days))
  );

export type TrainingSetupData = {
  location: TrainingLocation;
  experience?: LiftingExperience;
  daysPerWeek: number;
  autonomy: WorkoutAutonomy;
  comingBack?: { breakLength: BreakLength };
};

const isLocation = (value: unknown): value is TrainingLocation =>
  TRAINING_LOCATIONS.includes(value as TrainingLocation);

const isExperience = (value: unknown): value is LiftingExperience =>
  value === 'beginner' || value === 'intermediate' || value === 'advanced';

const BREAK_LENGTH_VALUES = [
  'under1m',
  '1to3m',
  '3to6m',
  'over6m',
] as const satisfies readonly BreakLength[];

export const isBreakLength = (value: unknown): value is BreakLength =>
  (BREAK_LENGTH_VALUES as readonly unknown[]).includes(value);

export function parseTrainingSetup(raw: string | null | undefined): TrainingSetupData | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<TrainingSetupData> | null;
    if (!parsed || !isLocation(parsed.location)) {
      return null;
    }

    const days = Number(parsed.daysPerWeek);
    return {
      location: parsed.location,
      experience: isExperience(parsed.experience) ? parsed.experience : undefined,
      daysPerWeek: Number.isFinite(days) ? clampTrainingDays(days) : DEFAULT_TRAINING_DAYS,
      autonomy: parsed.autonomy === 'manual' ? 'manual' : 'suggest',
      ...(isBreakLength(parsed.comingBack?.breakLength)
        ? { comingBack: { breakLength: parsed.comingBack.breakLength } }
        : {}),
    };
  } catch {
    return null;
  }
}

export function inferTrainingLocation(equipment: readonly EquipmentType[]): TrainingLocation {
  if (
    equipment.some((item) => ['barbell', 'plate_machine', 'cable', 'smith_machine'].includes(item))
  ) {
    return 'gym';
  }

  return equipment.some((item) => item === 'dumbbell' || item === 'kettlebell')
    ? 'home'
    : 'minimal';
}

export function equipmentForLocation(location: TrainingLocation): EquipmentType[] {
  switch (location) {
    case 'gym':
      return [...EQUIPMENT_TYPES];
    case 'home':
      return ['dumbbell', 'kettlebell', 'resistance_band', 'bodyweight', 'other'];
    case 'minimal':
      return ['resistance_band', 'bodyweight', 'other'];
  }
}

const FULL_BODY_2 = '2-Day Full Body (A/B)';
const FULL_BODY_3 = 'Full Body (3-Day)';
const STRENGTH_3 = '3-Day Strength Builder';
const UPPER_LOWER_4 = 'Upper/Lower 4-Day Split';

export const STARTER_PLAN_TITLES: Record<LiftingExperience, Record<number, string>> = {
  beginner: { 1: FULL_BODY_2, 2: FULL_BODY_2, 3: FULL_BODY_3, 4: FULL_BODY_3 },
  intermediate: { 1: FULL_BODY_2, 2: FULL_BODY_2, 3: FULL_BODY_3, 4: UPPER_LOWER_4 },
  advanced: { 1: FULL_BODY_2, 2: FULL_BODY_2, 3: STRENGTH_3, 4: UPPER_LOWER_4 },
};

export const SHORT_PLAN_TITLES: Record<TrainingLocation, string> = {
  gym: 'Short Full Body — Gym',
  home: 'Short Full Body — Home',
  minimal: 'Short Full Body — No Equipment',
};

export function shortPlanTemplateIndex(location: TrainingLocation): number | null {
  const index = (workoutTemplatesData as { __title?: string }[]).findIndex(
    (template) => template.__title === SHORT_PLAN_TITLES[location]
  );

  return index >= 0 ? index : null;
}

export function pickStarterTemplateIndex(
  location: TrainingLocation,
  experience: LiftingExperience,
  daysPerWeek: number
): number | null {
  if (location !== 'gym') {
    return shortPlanTemplateIndex(location);
  }

  const days = clampTrainingDays(daysPerWeek);
  const title = STARTER_PLAN_TITLES[experience][days];
  const index = (workoutTemplatesData as { __title?: string }[]).findIndex(
    (template) => template.__title === title
  );

  return index >= 0 ? index : null;
}

export function planWeightGoal(
  training: Pick<TrainingSetupData, 'comingBack'> | null,
  weightGoal: WeightGoal
): WeightGoal {
  return training?.comingBack ? 'maintain' : weightGoal;
}
