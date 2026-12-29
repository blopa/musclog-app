import type { LiftingExperience } from '@/database/models/User';
import type { CardioActivity } from '@/utils/cardioEnergy';
import type { MuscleLoadSet } from '@/utils/muscleLoad';
import type { TimeWindow } from '@/utils/timeWindow';

export const TRAINING_BALANCE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'quads',
  'hamstrings',
  'glutes',
  'biceps',
  'triceps',
  'calves',
  'core',
] as const;

export type TrainingBalanceGroup = (typeof TRAINING_BALANCE_GROUPS)[number];

export type TrainingBalanceBand = 'strong' | 'solid' | 'moderate' | 'focused';

export type TrainingBalanceSet = MuscleLoadSet & {
  exerciseId: string;
  startedAt: number;
  reps: number;
  weightKg: number;
  repsInReserve: number;
  rirRecorded: boolean;
  equipmentType?: string | null;
};

export type TrainingBalanceCardioEntry = {
  startedAt: number;
  completedAt: number;
  activity: CardioActivity;
  distanceM: number;
};

export type TrainingBalanceData = {
  sets: TrainingBalanceSet[];
  cardio: TrainingBalanceCardioEntry[];
  lighterWindows: TimeWindow[];
  cutWindows: TimeWindow[];
  experience: LiftingExperience;
  now: number;
};

export type TrainingBalanceInput = {
  sets: readonly TrainingBalanceSet[];
  cardio: readonly TrainingBalanceCardioEntry[];
  excludedWindows: readonly TimeWindow[];
  easingBackIn: boolean;
  excludedGroups: readonly TrainingBalanceGroup[];
  experience: LiftingExperience;
  cutWindows: readonly TimeWindow[];
  now: number;
};

export type TrainingBalanceActivity = {
  sessions: number;
  days: number;
  minutes: number;
  distanceM: number;
  weeklyMinutes: number;
};

export type TrainingBalanceGroupResult = {
  group: TrainingBalanceGroup;
  totalSets: number;
  weeklySets: number;
  spreadCredit: number;
  setsCredit: number;
};

export type TrainingBalanceLiftsPart = { id: 'lifts'; maxPoints: number } & (
  | {
      known: true;
      earnedPoints: number;
      compared: number;
      holding: number;
      easedForCut: boolean;
    }
  | { known: false; earnedPoints: null }
);

export type TrainingBalancePart =
  | { id: 'spread' | 'sets'; known: true; maxPoints: number; earnedPoints: number }
  | TrainingBalanceLiftsPart;

export type TrainingBalancePartId = TrainingBalancePart['id'];

export type TrainingBalanceSuggestion =
  { kind: 'missing' | 'less' | 'sets'; group: TrainingBalanceGroup } | { kind: 'lifts' };

export type TrainingBalanceScored = {
  status: 'scored';
  score: number;
  band: TrainingBalanceBand;
  parts: TrainingBalancePart[];
  weeklySetsTarget: number;
  bonusPoints: number;
  sessions: number;
  trainedWeeks: number;
  groups: TrainingBalanceGroupResult[];
  suggestion: TrainingBalanceSuggestion | null;
  activity: TrainingBalanceActivity | null;
};

export type TrainingBalanceSummary =
  | { status: 'hidden' }
  | { status: 'easing' }
  | { status: 'activity'; activity: TrainingBalanceActivity }
  | {
      status: 'building';
      sessions: number;
      trainedWeeks: number;
      weeklySetsTarget: number;
      groups: TrainingBalanceGroupResult[];
      activity: TrainingBalanceActivity | null;
    }
  | TrainingBalanceScored;
