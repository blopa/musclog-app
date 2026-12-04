import { isRecord } from '@/utils/isRecord';

export type CoachContextSource =
  | { kind: 'profile' }
  | { kind: 'today' }
  | { kind: 'memories' }
  | { kind: 'conversation' }
  | { kind: 'foodToday'; itemized: boolean }
  | { kind: 'foodDay'; day: string; itemized: boolean }
  | { kind: 'foodDays'; from: string; to: string; days: number | null }
  | { kind: 'foodEntries'; count: number }
  | { kind: 'recentWorkouts'; count: number }
  | { kind: 'workoutDays'; from: string; to: string }
  | { kind: 'liftSessions'; exercise: string; count: number }
  | { kind: 'muscleLoad'; days: number }
  | { kind: 'plan'; day: string }
  | { kind: 'body' }
  | { kind: 'goals' }
  | { kind: 'weeklyReview' }
  | { kind: 'appHelp'; count: number }
  | { kind: 'meal' }
  | { kind: 'workout' };

export type CoachContextSourceKind = CoachContextSource['kind'];

export type CoachContextReport = {
  sources: CoachContextSource[];
  onDevice: boolean;
};

export type SourceForms = { short: CoachContextSource; long: CoachContextSource };

export function bothForms(source: CoachContextSource): SourceForms {
  return { short: source, long: source };
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_EXERCISE_NAME_CHARS = 120;

function isDay(value: unknown): value is string {
  return typeof value === 'string' && DAY_PATTERN.test(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isCountOrZero(value: unknown): value is number {
  return value === 0 || isCount(value);
}

export function parseCoachContextSource(value: unknown): CoachContextSource | null {
  if (!isRecord(value) || typeof value.kind !== 'string') {
    return null;
  }

  const kind = value.kind as CoachContextSourceKind;
  switch (kind) {
    case 'profile':
    case 'today':
    case 'memories':
    case 'conversation':
    case 'body':
    case 'goals':
    case 'weeklyReview':
    case 'meal':
    case 'workout':
      return { kind };
    case 'foodToday':
      return typeof value.itemized === 'boolean' ? { kind, itemized: value.itemized } : null;
    case 'foodDay':
      return isDay(value.day) && typeof value.itemized === 'boolean'
        ? { kind, day: value.day, itemized: value.itemized }
        : null;
    case 'foodDays':
      return isDay(value.from) && isDay(value.to) && (value.days === null || isCount(value.days))
        ? { kind, from: value.from, to: value.to, days: value.days }
        : null;
    case 'workoutDays':
      return isDay(value.from) && isDay(value.to) ? { kind, from: value.from, to: value.to } : null;
    case 'foodEntries':
    case 'recentWorkouts':
    case 'appHelp':
      return isCount(value.count) ? { kind, count: value.count } : null;
    case 'muscleLoad':
      return isCount(value.days) ? { kind, days: value.days } : null;
    case 'plan':
      return isDay(value.day) ? { kind, day: value.day } : null;
    case 'liftSessions':
      return typeof value.exercise === 'string' &&
        value.exercise.trim() !== '' &&
        isCountOrZero(value.count)
        ? {
            kind,
            exercise: value.exercise.trim().slice(0, MAX_EXERCISE_NAME_CHARS),
            count: value.count,
          }
        : null;
    default:
      return null;
  }
}

export function parseCoachContextReport(value: unknown): CoachContextReport | null {
  if (!isRecord(value) || !Array.isArray(value.sources) || typeof value.onDevice !== 'boolean') {
    return null;
  }

  const sources = value.sources
    .map(parseCoachContextSource)
    .filter((source): source is CoachContextSource => source !== null);

  return sources.length > 0 ? { sources, onDevice: value.onDevice } : null;
}

export type DescribeContextDeps = {
  t: (key: CoachContextCopyKey, options?: Record<string, unknown>) => string;
  formatDay: (isoDay: string) => string;
};

export type CoachContextCopyKey = `coach.contextInfo.${string}`;

const SIMPLE_SOURCE_KEYS = {
  profile: 'coach.contextInfo.sources.profile',
  today: 'coach.contextInfo.sources.today',
  memories: 'coach.contextInfo.sources.memories',
  conversation: 'coach.contextInfo.sources.conversation',
  body: 'coach.contextInfo.sources.body',
  goals: 'coach.contextInfo.sources.goals',
  weeklyReview: 'coach.contextInfo.sources.weeklyReview',
  meal: 'coach.contextInfo.sources.meal',
  workout: 'coach.contextInfo.sources.workout',
} satisfies Record<string, CoachContextCopyKey>;

export function describeCoachContextSource(
  source: CoachContextSource,
  { t, formatDay }: DescribeContextDeps
): string {
  switch (source.kind) {
    case 'profile':
    case 'today':
    case 'memories':
    case 'conversation':
    case 'body':
    case 'goals':
    case 'weeklyReview':
    case 'meal':
    case 'workout':
      return t(SIMPLE_SOURCE_KEYS[source.kind]);
    case 'foodToday':
      return t(
        source.itemized
          ? 'coach.contextInfo.sources.foodTodayItems'
          : 'coach.contextInfo.sources.foodTodayTotals'
      );
    case 'foodDay':
      return t(
        source.itemized
          ? 'coach.contextInfo.sources.foodDayItems'
          : 'coach.contextInfo.sources.foodDayTotals',
        { day: formatDay(source.day) }
      );
    case 'foodDays':
      return source.days === null
        ? t('coach.contextInfo.sources.foodDaysRange', {
            from: formatDay(source.from),
            to: formatDay(source.to),
          })
        : t('coach.contextInfo.sources.foodDays', {
            from: formatDay(source.from),
            to: formatDay(source.to),
            count: source.days,
          });
    case 'foodEntries':
      return t('coach.contextInfo.sources.foodEntries', { count: source.count });
    case 'recentWorkouts':
      return t('coach.contextInfo.sources.recentWorkouts', { count: source.count });
    case 'workoutDays':
      return t('coach.contextInfo.sources.workoutDays', {
        from: formatDay(source.from),
        to: formatDay(source.to),
      });
    case 'liftSessions':
      return source.count === 0
        ? t('coach.contextInfo.sources.liftSessionsNone', { exercise: source.exercise })
        : t('coach.contextInfo.sources.liftSessions', {
            exercise: source.exercise,
            count: source.count,
          });
    case 'muscleLoad':
      return t('coach.contextInfo.sources.muscleLoad', { count: source.days });
    case 'plan':
      return t('coach.contextInfo.sources.plan', { day: formatDay(source.day) });
    case 'appHelp':
      return t('coach.contextInfo.sources.appHelp', { count: source.count });
  }
}

function sourceIdentity(source: CoachContextSource): string {
  return JSON.stringify(source);
}

export function mergeCoachContextSources(
  ...groups: readonly (readonly CoachContextSource[])[]
): CoachContextSource[] {
  const seen = new Set<string>();
  const merged: CoachContextSource[] = [];
  for (const source of groups.flat()) {
    const identity = sourceIdentity(source);
    if (!seen.has(identity)) {
      seen.add(identity);
      merged.push(source);
    }
  }

  return merged;
}
