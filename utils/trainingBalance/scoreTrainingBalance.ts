import { isTrainingSet, sessionSlugSets } from '@/utils/muscleLoad';
import { trainingRules } from '@/utils/rules/training';
import { isInAnyTimeWindow } from '@/utils/timeWindow';
import {
  activityBonus,
  isWithinRecentDays,
  summarizeActivity,
} from '@/utils/trainingBalance/activity';
import { compareLifts } from '@/utils/trainingBalance/liftProgress';
import { TRAINING_BALANCE_GROUP_SLUGS } from '@/utils/trainingBalance/muscleGroups';
import { splitTrainedWeeks } from '@/utils/trainingBalance/trainedWeeks';
import {
  TRAINING_BALANCE_GROUPS,
  type TrainingBalanceBand,
  type TrainingBalanceGroup,
  type TrainingBalanceGroupResult,
  type TrainingBalanceInput,
  type TrainingBalancePart,
  type TrainingBalancePartId,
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

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function mean(values: readonly number[]): number {
  return values.length ? sum(values) / values.length : 0;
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

function shortestGroupSuggestion(
  kind: 'less' | 'sets',
  groups: readonly TrainingBalanceGroupResult[],
  credit: (group: TrainingBalanceGroupResult) => number
): TrainingBalanceSuggestion | null {
  const short = groups.filter((group) => credit(group) < 1);
  if (short.length === 0) {
    return null;
  }

  const lowest = short.reduce((low, group) => (credit(group) < credit(low) ? group : low));

  return { kind, group: lowest.group };
}

function partSuggestion(
  id: TrainingBalancePartId,
  groups: readonly TrainingBalanceGroupResult[]
): TrainingBalanceSuggestion | null {
  switch (id) {
    case 'spread':
      return shortestGroupSuggestion('less', groups, (group) => group.spreadCredit);
    case 'sets':
      return shortestGroupSuggestion('sets', groups, (group) => group.setsCredit);
    case 'lifts':
      return { kind: 'lifts' };
  }
}

function suggestionFor(
  groups: readonly TrainingBalanceGroupResult[],
  parts: readonly TrainingBalancePart[]
): TrainingBalanceSuggestion | null {
  const missing = groups.find((group) => group.totalSets === 0);
  if (missing) {
    return { kind: 'missing', group: missing.group };
  }

  const [biggest] = parts
    .flatMap((part) => {
      const lost = part.known ? part.maxPoints - part.earnedPoints : 0;
      const suggestion = Math.round(lost) > 0 ? partSuggestion(part.id, groups) : null;

      return suggestion ? [{ lost, suggestion }] : [];
    })
    .sort((left, right) => right.lost - left.lost);

  return biggest?.suggestion ?? null;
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

  const counted = training.filter((set) => !isInAnyTimeWindow(excludedWindows, set.startedAt));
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

  const parts: TrainingBalancePart[] = [
    {
      id: 'spread',
      known: true,
      maxPoints: spread.points,
      earnedPoints: mean(groups.map((group) => group.spreadCredit)) * spread.points,
    },
    {
      id: 'sets',
      known: true,
      maxPoints: setRules.points,
      earnedPoints: mean(groups.map((group) => group.setsCredit)) * setRules.points,
    },
    compareLifts(
      currentSets,
      baseline.flat(),
      currentSets.some((set) => isInAnyTimeWindow(cutWindows, set.startedAt))
    ),
  ];
  const judged = parts.flatMap((part) => (part.known ? [part] : []));
  const liftingScore =
    (sum(judged.map((part) => part.earnedPoints)) / sum(judged.map((part) => part.maxPoints))) *
    100;
  const bonusPoints = activityBonus(activity);
  const score = Math.round(Math.min(100, liftingScore + bonusPoints));

  return {
    status: 'scored',
    score,
    band: bandFor(score),
    parts,
    weeklySetsTarget,
    bonusPoints,
    sessions,
    trainedWeeks,
    groups,
    suggestion: Math.round(liftingScore) < 100 ? suggestionFor(groups, parts) : null,
    activity,
  };
}
