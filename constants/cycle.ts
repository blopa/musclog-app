import type { CyclePhase } from '@/utils/cycle/cycleTimeline';

export type PeriodLogMode = 'start' | 'end' | 'past';

export const CYCLE_PHASE_LABEL_KEYS: Record<CyclePhase, string> = {
  menstrual: 'cycle.phase.menstrual',
  between: 'cycle.phase.between',
  follicular: 'cycle.phase.follicular',
  ovulatory: 'cycle.phase.ovulatory',
  luteal: 'cycle.phase.luteal',
};

export const ENERGY_LEVEL_LABEL_KEYS = {
  1: 'cycle.daySheet.energyLevel.1',
  2: 'cycle.daySheet.energyLevel.2',
  3: 'cycle.daySheet.energyLevel.3',
  4: 'cycle.daySheet.energyLevel.4',
  5: 'cycle.daySheet.energyLevel.5',
} as const;
export type EnergyLevel = keyof typeof ENERGY_LEVEL_LABEL_KEYS;

export const DEFAULT_PERIOD_DURATION = 5;

export const FLOW_LEVELS = [1, 2, 3, 4, 5] as const;

export const FLOW_LEVEL_KEYS: Record<number, string> = {
  1: 'cycle.flow.spotting',
  2: 'cycle.flow.light',
  3: 'cycle.flow.medium',
  4: 'cycle.flow.heavy',
  5: 'cycle.flow.veryHeavy',
};

export const PHYSICAL_SYMPTOM_KEYS: { key: string; value: string }[] = [
  { key: 'cycle.symptoms.cramps', value: 'cramps' },
  { key: 'cycle.symptoms.bloating', value: 'bloating' },
  { key: 'cycle.symptoms.breastTenderness', value: 'breast_tenderness' },
  { key: 'cycle.symptoms.headache', value: 'headache' },
  { key: 'cycle.symptoms.migraine', value: 'migraine' },
  { key: 'cycle.symptoms.nausea', value: 'nausea' },
  { key: 'cycle.symptoms.backPain', value: 'back_pain' },
  { key: 'cycle.symptoms.fatigue', value: 'fatigue' },
  { key: 'cycle.symptoms.acne', value: 'acne' },
  { key: 'cycle.symptoms.foodCravings', value: 'food_cravings' },
  { key: 'cycle.symptoms.digestiveIssues', value: 'digestive_issues' },
  { key: 'cycle.symptoms.hotFlashes', value: 'hot_flashes' },
  { key: 'cycle.symptoms.insomnia', value: 'insomnia' },
];

export const EMOTIONAL_SYMPTOM_KEYS: { key: string; value: string }[] = [
  { key: 'cycle.symptoms.moodSwings', value: 'mood_swings' },
  { key: 'cycle.symptoms.anxiety', value: 'anxiety' },
  { key: 'cycle.symptoms.irritability', value: 'irritability' },
  { key: 'cycle.symptoms.lowMood', value: 'low_mood' },
  { key: 'cycle.symptoms.brainFog', value: 'brain_fog' },
  { key: 'cycle.symptoms.lowLibido', value: 'low_libido' },
];

export const MIN_PLAUSIBLE_CYCLE_DAYS = 15;
export const MISSED_PERIOD_RATIO = 1.8;
export const MAX_CYCLES_FOR_STATS = 12;
export const REGULAR_SPREAD_MAX_DAYS = 9;
export const HIGHLY_VARIABLE_SPREAD_DAYS = 20;
export const MIN_CYCLES_MODERATE_CONFIDENCE = 2;
export const MIN_CYCLES_HIGH_CONFIDENCE = 4;
export const MIN_CYCLES_TO_DISCOUNT_OUTLIER = 6;
export const RECENT_CYCLE_HALF_LIFE = 6;
export const MIN_CYCLES_MEDIUM_WINDOW_MARGIN = 3;
export const MIN_CYCLES_SMALL_WINDOW_MARGIN = 5;
export const LUTEAL_PHASE_DAYS = 14;
export const OVULATORY_HALF_WINDOW_DAYS = 2;

export const STALE_OPEN_PERIOD_DAYS = 14;
export const PERIOD_REMINDER_LEAD_DAYS = 2;

export const SYMPTOM_LABEL_KEYS: Record<string, string> = Object.fromEntries(
  [...PHYSICAL_SYMPTOM_KEYS, ...EMOTIONAL_SYMPTOM_KEYS].map((option) => [option.value, option.key])
);

export const BLEEDING_LABEL_KEYS = {
  none: 'cycle.calendar.bleeding.none',
  spotting: 'cycle.calendar.bleeding.spotting',
  light: 'cycle.calendar.bleeding.light',
  medium: 'cycle.calendar.bleeding.medium',
  heavy: 'cycle.calendar.bleeding.heavy',
  very_heavy: 'cycle.calendar.bleeding.very_heavy',
} as const;

export const SEVERITY_LABEL_KEYS = {
  1: 'cycle.severity.mild',
  2: 'cycle.severity.moderate',
  3: 'cycle.severity.severe',
} as const;

export const CYCLE_BACKUP_STATUS_KEY = 'musclog_cycle_backup_prepared_at';
