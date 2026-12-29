import { isTrainingSet, sessionSlugSets } from '@/utils/muscleLoad';
import { trainingRules } from '@/utils/rules/training';
import {
  activityBonus,
  isWithinRecentDays,
  summarizeActivity,
} from '@/utils/trainingBalance/activity';
import { compareLifts } from '@/utils/trainingBalance/liftProgress';
import { TRAINING_BALANCE_GROUP_SLUGS } from '@/utils/trainingBalance/muscleGroups';
import { splitTrainedWeeks } from '@/utils/trainingBalance/trainedWeeks';
import {
  type TimeWindow,
  TRAINING_BALANCE_GROUPS,
  type TrainingBalanceBand,
  type TrainingBalanceGroup,
  type TrainingBalanceGroupResult,
  type TrainingBalanceInput,
  type TrainingBalanceLifts,
  type TrainingBalanceSet,
  type TrainingBalanceSuggestion,
  type TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

function setsByGroup(week: readonly TrainingBalanceSet[]): Map<TrainingBalanceGroup, number> {
  const slugTotals = new Map<string, number>();
  for (const slugs of sessionSlugSets(week).values()) {
    for (const [slug, entry] of slugs) {
      slugTotals.set(slug, (slugTotals.get(slug) ?? 0) + entry.sets);
    }
  }

  return new Map(
    TRAINING_BALANCE_GROUPS.map((group) => [
      group,
      Math.max(...TRAINING_BALANCE_GROUP_SLUGS[group].map((slug) => slugTotals.get(slug) ?? 0)),
    ])
  );
}

function groupResults(
  weeks: readonly (readonly TrainingBalanceSet[])[],
  excluded: readonly TrainingBalanceGroup[],
  weeklySetsTarget: number
): TrainingBalanceGroupResult[] {
  const { spread } = trainingRules.trainingBalance;
  const perWeek = weeks.map(setsByGroup);
  const totals = TRAINING_BALANCE_GROUPS.filter((group) => !excluded.includes(group)).map(
    (group) => {
      const trained = perWeek.map((week) => week.get(group) ?? 0).filter((value) => value > 0);
      const totalSets = trained.reduce((sum, value) => sum + value, 0);

      return { group, totalSets, weeklySets: trained.length ? totalSets / trained.length : 0 };
    }
  );
  const average = totals.reduce((sum, entry) => sum + entry.totalSets, 0) / totals.length;
  const fullSets = average * spread.fullShareOfAverage;

  return totals.map((entry) => ({
    ...entry,
    spreadCredit: fullSets > 0 ? Math.min(1, entry.totalSets / fullSets) : 0,
    setsCredit: Math.min(1, entry.weeklySets / weeklySetsTarget),
  }));
}

function mean(values: readonly number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function bandFor(score: number): TrainingBalanceBand {
  const { bands } = trainingRules.trainingBalance;

  if (score >= bands.strong) {
    return 'strong';
  }

  if (score >= bands.solid) {
    return 'solid';
  }

  return score >= bands.moderate ? 'moderate' : 'focused';
}

function lowestBelowFull(
  groups: readonly TrainingBalanceGroupResult[],
  credit: (group: TrainingBalanceGroupResult) => number
): TrainingBalanceGroupResult | null {
  const short = groups.filter((group) => credit(group) < 1);

  return short.length
    ? short.reduce((lowest, group) => (credit(group) < credit(lowest) ? group : lowest))
    : null;
}

function suggestionFor(
  groups: readonly TrainingBalanceGroupResult[],
  lifts: TrainingBalanceLifts,
  spreadPoints: number,
  setsPoints: number
): TrainingBalanceSuggestion | null {
  const missing = groups.find((group) => group.totalSets === 0);
  if (missing) {
    return { kind: 'missing', group: missing.group };
  }

  const rules = trainingRules.trainingBalance;
  const less = lowestBelowFull(groups, (group) => group.spreadCredit);
  const few = lowestBelowFull(groups, (group) => group.setsCredit);
  const options: { lost: number; suggestion: TrainingBalanceSuggestion | null }[] = [
    {
      lost: rules.spread.points - spreadPoints,
      suggestion: less && { kind: 'less', group: less.group },
    },
    {
      lost: rules.sets.points - setsPoints,
      suggestion: few && { kind: 'sets', group: few.group },
    },
    {
      lost: lifts.known ? rules.lifts.points - lifts.points : 0,
      suggestion: { kind: 'lifts' },
    },
  ];
  const [biggest] = options
    .filter((option) => option.suggestion && Math.round(option.lost) > 0)
    .sort((left, right) => right.lost - left.lost);

  return biggest?.suggestion ?? null;
}

function isInside(windows: readonly TimeWindow[], at: number): boolean {
  return windows.some((window) => at >= window.from && at < window.until);
}

function sessionCount(sets: readonly { sessionId: string }[]): number {
  return new Set(sets.map((set) => set.sessionId)).size;
}

export function scoreTrainingBalance(input: TrainingBalanceInput): TrainingBalanceSummary {
  const { now, excludedWindows, excludedGroups, experience, cutWindows } = input;
  const { spread, sets: setRules, minSessions, minTrainedWeeks } = trainingRules.trainingBalance;

  if (input.easingBackIn) {
    return { status: 'easing' };
  }

  const training = input.sets.filter(isTrainingSet);
  const activity = summarizeActivity(input.cardio, now);
  const recentSessions = sessionCount(
    training.filter((set) => isWithinRecentDays(set.startedAt, now))
  );

  if (recentSessions === 0 && !activity) {
    return { status: 'hidden' };
  }

  const counted = training.filter((set) => !isInside(excludedWindows, set.startedAt));
  const { current, baseline } = splitTrainedWeeks(counted, now);
  const currentSets = current.flat();
  const sessions = sessionCount(currentSets);
  const trainedWeeks = current.length;
  const scored = sessions >= minSessions && trainedWeeks >= minTrainedWeeks;

  if (!scored && activity && activity.sessions > recentSessions) {
    return { status: 'activity', activity };
  }

  if (sessions === 0) {
    return activity ? { status: 'activity', activity } : { status: 'hidden' };
  }

  const weeklySetsTarget = setRules.fullWeeklySets[experience];
  const groups = groupResults(current, excludedGroups, weeklySetsTarget);

  if (!scored) {
    return { status: 'building', sessions, trainedWeeks, weeklySetsTarget, groups, activity };
  }

  const lifts = compareLifts(
    currentSets,
    baseline.flat(),
    currentSets.some((set) => isInside(cutWindows, set.startedAt))
  );
  const spreadPoints = mean(groups.map((group) => group.spreadCredit)) * spread.points;
  const setsPoints = mean(groups.map((group) => group.setsCredit)) * setRules.points;
  const earned = spreadPoints + setsPoints + (lifts.known ? lifts.points : 0);
  const judged =
    spread.points +
    setRules.points +
    (lifts.known ? trainingRules.trainingBalance.lifts.points : 0);
  const liftingScore = (earned / judged) * 100;
  const bonusPoints = activityBonus(activity);
  const score = Math.round(Math.min(100, liftingScore + bonusPoints));

  return {
    status: 'scored',
    score,
    band: bandFor(score),
    spreadPoints,
    setsPoints,
    weeklySetsTarget,
    lifts,
    bonusPoints,
    sessions,
    trainedWeeks,
    groups,
    suggestion:
      Math.round(liftingScore) < 100
        ? suggestionFor(groups, lifts, spreadPoints, setsPoints)
        : null,
    activity,
  };
}
