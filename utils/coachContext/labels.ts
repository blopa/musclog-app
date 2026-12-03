import { coachRules } from '@/utils/rules/coach';

export const COACH_DATA_LABELS = [
  'today_food',
  'food_history',
  'lift_history',
  'recent_training',
  'muscle_load',
  'plan',
  'body',
  'goals',
  'review_state',
  'app_help',
] as const;

export type CoachDataLabel = (typeof COACH_DATA_LABELS)[number];

export const COACH_CONTEXT_LABELS = [...COACH_DATA_LABELS, 'none'] as const;

export type CoachContextLabel = (typeof COACH_CONTEXT_LABELS)[number];

export type LabelScores = Partial<Record<CoachContextLabel, number>>;

export type RoutingDecision =
  { kind: 'routed'; labels: CoachDataLabel[] } | { kind: 'none' } | { kind: 'uncertain' };

function thresholdFor(label: CoachContextLabel): number {
  return coachRules.routing.labelThresholdOverrides[label] ?? coachRules.routing.labelThreshold;
}

export function decideLabels(scores: LabelScores): RoutingDecision {
  const labels = COACH_DATA_LABELS.filter((label) => (scores[label] ?? 0) >= thresholdFor(label))
    .sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0))
    .slice(0, coachRules.routing.maxLabels);

  if (labels.length > 0) {
    return { kind: 'routed', labels };
  }

  return (scores.none ?? 0) >= thresholdFor('none') ? { kind: 'none' } : { kind: 'uncertain' };
}

export function isFollowUp(message: string): boolean {
  const words = message.trim().split(/\s+/).filter(Boolean);

  return words.length <= coachRules.routing.followUpMaxWords;
}

export function carryForward(
  current: RoutingDecision,
  previous: RoutingDecision | null,
  message: string
): RoutingDecision {
  if (
    current.kind === 'routed' ||
    !previous ||
    previous.kind !== 'routed' ||
    !isFollowUp(message)
  ) {
    return current;
  }

  return previous;
}
