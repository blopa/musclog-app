import type {
  DietQualityComponentId,
  DietQualityComponentResult,
  DietQualityScoredSummary,
  DietQualityScoreSummary,
} from '@/utils/dietQuality/types';

export type DietSummaryPlacement = 'card' | 'screen';

export type DietShortfallSummary = Exclude<DietQualityScoreSummary, DietQualityScoredSummary>;

export type DietSummaryBlock =
  | { kind: 'score'; summary: DietQualityScoredSummary }
  | { kind: 'shortfall'; summary: DietShortfallSummary }
  | { kind: 'components'; components: DietQualityComponentResult[]; isKnownSoFar: boolean }
  | { kind: 'opportunity'; componentId: DietQualityComponentId }
  | { kind: 'missing'; summary: DietShortfallSummary }
  | { kind: 'tip' };

export function dietSummaryBlocks(
  summary: DietQualityScoreSummary,
  placement: DietSummaryPlacement
): DietSummaryBlock[] {
  const components = (
    list: DietQualityComponentResult[],
    isKnownSoFar = false
  ): DietSummaryBlock[] =>
    placement === 'card' && list.length > 0
      ? [{ kind: 'components', components: list, isKnownSoFar }]
      : [];

  if (summary.status === 'scored') {
    const { topOpportunity } = summary;

    return [
      { kind: 'score', summary },
      ...components(summary.components),
      ...(topOpportunity === null
        ? []
        : [{ kind: 'opportunity' as const, componentId: topOpportunity }]),
    ];
  }

  const shortfall: DietSummaryBlock = { kind: 'shortfall', summary };

  if (summary.status === 'insufficient_days') {
    const known = summary.components.filter((component) => component.known);

    return [shortfall, ...components(known, true)];
  }

  return [
    shortfall,
    ...components(summary.components),
    { kind: 'missing', summary },
    { kind: 'tip' },
  ];
}
