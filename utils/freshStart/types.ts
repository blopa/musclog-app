export const FRESH_START_TRACKS = ['training', 'food'] as const;
export type FreshStartTrack = (typeof FRESH_START_TRACKS)[number];

export type FreshStartPhase = 'offer' | 'joinedOnly';

export type FreshStartWindow = {
  seasonYear: number;
  start: Date;
  offerLastDay: Date;
  joinedLastDay: Date;
  phase: FreshStartPhase;
};

export type FreshStartTrainingPlan = {
  perWeek: number;
  weekdays: number[];
  time: string;
  remind: boolean;
};

export type FreshStartFoodPlan = {
  daysPerWeek: number;
};

export type FreshStartCommitment = {
  training: FreshStartTrainingPlan | null;
  food: FreshStartFoodPlan | null;
};

export const FRESH_START_STATUSES = ['none', 'dismissed', 'joined'] as const;
export type FreshStartStatus = (typeof FRESH_START_STATUSES)[number];

export type FreshStartState = FreshStartCommitment & {
  seasonYear: number;
  status: FreshStartStatus;
  joinedAt: number | null;
};

export type FreshStartTrackHabit = {
  established: boolean;
  weeklyCounts: number[];
  suggestion: number;
  suggestionFromHistory: boolean;
};

export type FreshStartHabits = Record<FreshStartTrack, FreshStartTrackHabit>;

export type FreshStartViewKind = 'hidden' | 'offer' | 'joined';

export type FreshStartView = {
  kind: FreshStartViewKind;
  tracks: FreshStartTrack[];
  suppressComeback: boolean;
};

export type FreshStartTrackProgress = {
  track: FreshStartTrack;
  target: number;
  done: number;
  behind: boolean;
};

export type FreshStartProgress = {
  tracks: FreshStartTrackProgress[];
  isLastDay: boolean;
  totals: Record<FreshStartTrack, number>;
};
