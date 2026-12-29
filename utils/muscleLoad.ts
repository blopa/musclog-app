import { MUSCLE_TO_SLUGS, type MuscleSlug } from '@/utils/muscleGroupMapping';

export const SECONDARY_SET_WEIGHT = 0.5;

export const MUSCLE_SESSION_SET_CAP = 10;

export const MUSCLE_LOAD_HALF_LIFE_HOURS = 48;

export const MUSCLE_LOAD_WINDOW_DAYS = 7;

export const WEEKLY_SETS_RANGE = { min: 10, max: 20 } as const;

export const MUSCLE_LOAD_LEVEL_EDGES = [0.5, 3, 6] as const;

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const WINDOW_MS = MUSCLE_LOAD_WINDOW_DAYS * MS_PER_DAY;

const EXCLUDED_MECHANIC_TYPES: ReadonlySet<string> = new Set(['cardio', 'stretching']);

export interface MuscleLoadSet {
  performedAt: number;
  sessionId: string;
  muscles: readonly { name: string; role: 'primary' | 'secondary' }[];
  isWorkingSet: boolean;
  mechanicType?: string | null;
  muscleGroup?: string | null;
}

export interface MuscleLoadEntry {
  slug: MuscleSlug;
  recentLoad: number;
  weeklySets: number;
  level: 0 | 1 | 2 | 3;
  weeklyStatus: 'below' | 'within' | 'above';
}

export interface VolumeComparison {
  first: number;
  second: number;
}

const PUSH_SLUGS: readonly MuscleSlug[] = ['chest', 'deltoids', 'triceps'];
const PULL_SLUGS: readonly MuscleSlug[] = ['upper-back', 'trapezius', 'biceps'];

export interface SessionSlugSets {
  sets: number;
  latestAt: number;
}

function slugsForMuscleName(name: string): MuscleSlug[] {
  if (!Object.prototype.hasOwnProperty.call(MUSCLE_TO_SLUGS, name)) {
    return [];
  }

  return MUSCLE_TO_SLUGS[name];
}

function weightBySlugForSet(set: MuscleLoadSet): Map<MuscleSlug, number> {
  const weights = new Map<MuscleSlug, number>();
  const add = (slug: MuscleSlug, weight: number) =>
    weights.set(slug, Math.max(weights.get(slug) ?? 0, weight));

  for (const muscle of set.muscles) {
    for (const slug of slugsForMuscleName(muscle.name)) {
      add(slug, muscle.role === 'primary' ? 1 : SECONDARY_SET_WEIGHT);
    }
  }

  if (!set.muscles.some((muscle) => muscle.role === 'primary')) {
    const slugs = slugsForMuscleName(set.muscleGroup ?? '');
    const weight = slugs.length > 1 ? SECONDARY_SET_WEIGHT : 1;
    for (const slug of slugs) {
      add(slug, weight);
    }
  }

  return weights;
}

export function isTrainingSet(set: MuscleLoadSet): boolean {
  if (!set.isWorkingSet) {
    return false;
  }

  return !set.mechanicType || !EXCLUDED_MECHANIC_TYPES.has(set.mechanicType);
}

function isCountedSet(set: MuscleLoadSet, now: number): boolean {
  if (!isTrainingSet(set) || set.performedAt > now) {
    return false;
  }

  return now - set.performedAt <= WINDOW_MS;
}

export function sessionSlugSets(
  sets: readonly MuscleLoadSet[]
): Map<string, Map<MuscleSlug, SessionSlugSets>> {
  const bySessionSlug = new Map<string, Map<MuscleSlug, SessionSlugSets>>();

  for (const set of sets) {
    let slugs = bySessionSlug.get(set.sessionId);
    if (!slugs) {
      slugs = new Map();
      bySessionSlug.set(set.sessionId, slugs);
    }

    for (const [slug, weight] of weightBySlugForSet(set)) {
      const acc = slugs.get(slug) ?? { sets: 0, latestAt: set.performedAt };
      acc.sets = Math.min(acc.sets + weight, MUSCLE_SESSION_SET_CAP);
      acc.latestAt = Math.max(acc.latestAt, set.performedAt);
      slugs.set(slug, acc);
    }
  }

  return bySessionSlug;
}

function levelFor(recentLoad: number): MuscleLoadEntry['level'] {
  const [edge1, edge2, edge3] = MUSCLE_LOAD_LEVEL_EDGES;

  if (recentLoad < edge1) {
    return 0;
  }

  if (recentLoad < edge2) {
    return 1;
  }

  if (recentLoad < edge3) {
    return 2;
  }

  return 3;
}

function weeklyStatusFor(weeklySets: number): MuscleLoadEntry['weeklyStatus'] {
  if (weeklySets < WEEKLY_SETS_RANGE.min) {
    return 'below';
  }

  if (weeklySets > WEEKLY_SETS_RANGE.max) {
    return 'above';
  }

  return 'within';
}

export function computeMuscleLoad(
  sets: readonly MuscleLoadSet[],
  now: number
): Map<MuscleSlug, MuscleLoadEntry> {
  const bySessionSlug = sessionSlugSets(sets.filter((set) => isCountedSet(set, now)));

  const totals = new Map<MuscleSlug, { recentLoad: number; weeklySets: number }>();

  for (const slugs of bySessionSlug.values()) {
    for (const [slug, acc] of slugs) {
      const ageHours = (now - acc.latestAt) / MS_PER_HOUR;
      const decayed = acc.sets * 0.5 ** (ageHours / MUSCLE_LOAD_HALF_LIFE_HOURS);

      const total = totals.get(slug) ?? { recentLoad: 0, weeklySets: 0 };
      total.recentLoad += decayed;
      total.weeklySets += acc.sets;
      totals.set(slug, total);
    }
  }

  const result = new Map<MuscleSlug, MuscleLoadEntry>();
  for (const [slug, total] of totals) {
    result.set(slug, {
      slug,
      recentLoad: total.recentLoad,
      weeklySets: total.weeklySets,
      level: levelFor(total.recentLoad),
      weeklyStatus: weeklyStatusFor(total.weeklySets),
    });
  }

  return result;
}

function sumWeeklySets(
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>,
  slugs: readonly MuscleSlug[]
): number {
  let total = 0;
  for (const slug of slugs) {
    total += load.get(slug)?.weeklySets ?? 0;
  }

  return total;
}

export function pushPullComparison(
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>
): VolumeComparison {
  return {
    first: sumWeeklySets(load, PUSH_SLUGS),
    second: sumWeeklySets(load, PULL_SLUGS),
  };
}

export function quadHamstringComparison(
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>
): VolumeComparison {
  return {
    first: sumWeeklySets(load, ['quadriceps']),
    second: sumWeeklySets(load, ['hamstring']),
  };
}

export function muscleLoadSlugIntensity(
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>
): Map<MuscleSlug, number> {
  const intensity = new Map<MuscleSlug, number>();

  for (const entry of load.values()) {
    if (entry.level > 0) {
      intensity.set(entry.slug, entry.level);
    }
  }

  return intensity;
}

export function countedSetsForSlug<T extends MuscleLoadSet>(
  sets: readonly T[],
  slug: MuscleSlug,
  now: number
): T[] {
  return sets
    .filter((set) => isCountedSet(set, now) && weightBySlugForSet(set).has(slug))
    .sort((a, b) => b.performedAt - a.performedAt);
}
