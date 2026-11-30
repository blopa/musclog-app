export type PeriodEndKind = 'open' | 'logged' | 'estimated' | 'unknown';

export interface CyclePeriodInput {
  startDate: number;
  endDate: number | null;
  endKind?: PeriodEndKind;
  excludedFromStats?: boolean;
  confirmedLongCycle?: boolean;
}

export type CycleExclusionReason =
  | 'too_short'
  | 'possible_missed_period'
  | 'user_excluded'
  | 'hormonal_context'
  | 'postpartum_context'
  | 'life_context';

export interface CycleHistoryEntry {
  start: number;
  nextStart?: number;
  lengthDays?: number;
  durationDays?: number;
  durationKnown: boolean;
  status: 'used' | 'excluded' | 'in_progress';
  reason?: CycleExclusionReason;
}

export type PredictionConfidence = 'none' | 'low' | 'moderate' | 'high';
export type CycleVariability = 'regular' | 'variable' | 'highly_variable';

export type BleedingLevel = 'none' | 'spotting' | 'light' | 'medium' | 'heavy' | 'very_heavy';
export type SymptomSeverity = 1 | 2 | 3;

export interface CyclePeriodDto extends CyclePeriodInput {
  id: string;
  cycleId: string;
  endKind: PeriodEndKind;
  timezone: string;
  excludedFromStats: boolean;
  note: string;
}

export interface DaySymptom {
  key: string;
  severity: SymptomSeverity | null;
}

export interface CycleDayLogDto {
  id: string;
  date: number;
  timezone: string;
  bleeding: BleedingLevel | null;
  symptoms: DaySymptom[];
  noSymptoms: boolean;
  pain: number | null;
  energy: number | null;
  note: string;
  observations?: CycleObservations;
}

export type CycleGoal = 'timing' | 'symptoms' | 'mood' | 'record';
export type ObservationField =
  | 'sleepHours'
  | 'temperatureC'
  | 'discharge'
  | 'medication'
  | 'sex'
  | 'tags'
  | 'impact'
  | 'leakage'
  | 'clots'
  | 'lhTest'
  | 'pregnancyTest';
export interface CustomCycleField {
  id: string;
  label: string;
  kind: 'text' | 'number' | 'toggle' | 'rating';
  min?: number;
  max?: number;
}
export interface CycleObservations {
  impact?: number;
  leakage?: boolean;
  clots?: boolean;
  lhTest?: 'negative' | 'positive' | 'unclear';
  pregnancyTest?: 'negative' | 'positive' | 'unclear';
  health?: HealthCycleObservation[];
  sleepHours?: number;
  temperatureC?: number;
  discharge?: string;
  medication?: string;
  pill?: 'taken' | 'skipped';
  sex?: boolean;
  tags?: string;
  custom?: Record<string, string | number | boolean>;
  customLabels?: Record<string, string>;
}

export const CONTRACEPTION_METHOD_KEYS = [
  'none',
  'combined_pill',
  'progestin_pill',
  'pill_unspecified',
  'hormonal_iud',
  'copper_iud',
  'iud_unspecified',
  'implant',
  'patch',
  'ring',
  'injection',
  'other',
] as const;
export type ContraceptionMethod = (typeof CONTRACEPTION_METHOD_KEYS)[number];

export const CYCLE_LIFE_STAGES = [
  'regular',
  'pcos',
  'perimenopause',
  'postpartum',
  'post_pill',
  'no_bleeding',
  'pregnancy',
  'pregnancy_loss',
  'hysterectomy',
  'menopause',
] as const;
export type CycleLifeStage = (typeof CYCLE_LIFE_STAGES)[number];

export interface CycleContextDto {
  id: string;
  cycleId: string;
  effectiveFrom: number;
  timezone: string;
  lifeStage: CycleLifeStage;
  contraception: ContraceptionMethod;
  note: string;
}

export interface CycleConfig {
  cycleLengthKnown?: boolean;
  reminders?: CycleReminderPreferences;
  backupReminderDays?: number;
  fallbackCycleLength: number;
  fallbackPeriodDuration: number;
  goals?: CycleGoal[];
  customSymptoms?: string[];
  enabledFields?: ObservationField[];
  customFields?: CustomCycleField[];
  quickLog?: string[];
  pinSuggested?: string[];
}

export interface CycleReminderPreferences {
  hour: number;
  minute: number;
  leadDays: number;
  period: boolean;
  fertility: boolean;
  daily: boolean;
  endCheck: boolean;
  due?: boolean;
  late?: boolean;
  pill?: PillSchedule;
  pause?: { until: number | null } | null;
}

export interface PillSchedule {
  enabled: boolean;
  hour: number;
  minute: number;
  packStart: number;
  activeDays: number;
  breakDays: number;
}

export interface HealthCycleObservation {
  id: string;
  source: 'health_connect' | 'healthkit';
  kind: 'bleeding' | 'temperatureC';
  value: string | number;
}

export type CycleConfigPatch = Omit<Partial<CycleConfig>, 'reminders'> & {
  reminders?: Partial<CycleReminderPreferences>;
};
export type CycleConfigUpdate = CycleConfigPatch | ((current: CycleConfig) => CycleConfigPatch);
