import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BalanceBar } from '@/components/progress/balance/BalanceBar';
import { formatTrendText } from '@/components/progress/dietBalanceCopy';
import {
  coveragePercentOf,
  DietAiEstimatesNote,
  DietBalanceMissingFoodsList,
  DietComponentRow,
  DietOpportunityCallout,
  DietScorePills,
  DietScoreReadout,
  DietShortfallCopy,
  useDietScoredSummaryLine,
} from '@/components/progress/DietBalanceShared';
import {
  type DietShortfallSummary,
  type DietSummaryBlock,
  dietSummaryBlocks,
  type DietSummaryPlacement,
} from '@/components/progress/dietSummaryBlocks';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type {
  DietQualityComponentResult,
  DietQualityScoredSummary,
  DietQualityScoreSummary,
  DietQualityStatus,
  DietQualityTrend,
} from '@/utils/dietQuality/types';

const BLOCK_GAP = {
  card: { scored: 'gap-4', insufficient_days: 'gap-3.5', insufficient_coverage: 'gap-3.5' },
  screen: { scored: 'gap-3', insufficient_days: 'gap-2', insufficient_coverage: 'gap-2.5' },
} satisfies Record<DietSummaryPlacement, Record<DietQualityStatus, string>>;

function CardScore({
  summary,
  trend,
}: {
  summary: DietQualityScoredSummary;
  trend: DietQualityTrend | null;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (
    <View className="flex-row flex-wrap items-center gap-4">
      <DietScoreReadout score={summary.score} />

      <View className="min-w-0 flex-1 gap-1.5">
        <DietScorePills summary={summary} />

        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
          {trend !== null ? (
            <Text className="text-xs text-text-secondary">
              {formatTrendText(trend, t, formatInteger)}
            </Text>
          ) : null}
          <Text className="text-xs text-text-tertiary">
            {t('dietBalance.daysCount', { count: summary.eligibleDayCount })}
          </Text>
        </View>

        <DietAiEstimatesNote summary={summary} />
      </View>
    </View>
  );
}

function ScreenScore({
  summary,
  trend,
}: {
  summary: DietQualityScoredSummary;
  trend: DietQualityTrend | null;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const summaryLine = useDietScoredSummaryLine(summary);

  return (
    <>
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <DietScoreReadout score={summary.score} />
        <DietScorePills summary={summary} roomy />
      </View>

      {trend !== null ? (
        <Text className="text-xs font-medium text-text-secondary">
          {formatTrendText(trend, t, formatInteger)}
        </Text>
      ) : null}

      <DietAiEstimatesNote summary={summary} />

      <Text className="text-xs text-text-secondary">{summaryLine}</Text>
    </>
  );
}

function CardShortfall({ summary }: { summary: DietShortfallSummary }) {
  const theme = useTheme();

  return (
    <View className="gap-2">
      <DietShortfallCopy summary={summary}>
        {summary.status === 'insufficient_days' ? (
          <View className="flex-row gap-1.5">
            {Array.from({ length: Math.max(1, summary.minEligibleDays) }, (_, index) => (
              <View
                key={index}
                className="h-2 flex-1 rounded-full"
                style={{
                  backgroundColor:
                    index < summary.eligibleDayCount
                      ? theme.colors.accent.primary
                      : theme.colors.background.tint,
                }}
              />
            ))}
          </View>
        ) : (
          <BalanceBar
            height="md"
            fillPercent={coveragePercentOf(summary)}
            fillColor={theme.colors.status.info}
          />
        )}
      </DietShortfallCopy>
    </View>
  );
}

function Components({
  components,
  isKnownSoFar,
}: {
  components: DietQualityComponentResult[];
  isKnownSoFar: boolean;
}) {
  const { t } = useTranslation();

  return (
    <View className={isKnownSoFar ? 'gap-2.5 border-t border-border-light pt-3' : 'gap-2.5'}>
      {isKnownSoFar ? (
        <Text className="text-xs font-semibold text-text-primary">
          {t('dietBalance.insufficientDays.knownSoFar')}
        </Text>
      ) : null}
      {components.map((component) => (
        <DietComponentRow key={component.id} component={component} />
      ))}
    </View>
  );
}

function FlatBlock({
  block,
  placement,
  trend,
}: {
  block: DietSummaryBlock;
  placement: DietSummaryPlacement;
  trend: DietQualityTrend | null;
}) {
  const { t } = useTranslation();

  switch (block.kind) {
    case 'score':
      return placement === 'card' ? (
        <CardScore summary={block.summary} trend={trend} />
      ) : (
        <ScreenScore summary={block.summary} trend={trend} />
      );
    case 'shortfall':
      return placement === 'card' ? (
        <CardShortfall summary={block.summary} />
      ) : (
        <DietShortfallCopy summary={block.summary} />
      );
    case 'components':
      return <Components components={block.components} isKnownSoFar={block.isKnownSoFar} />;
    case 'opportunity':
      return <DietOpportunityCallout componentId={block.componentId} />;
    case 'missing':
      return (
        <DietBalanceMissingFoodsList
          missingComponents={block.summary.missingComponents}
          topMissingFoods={block.summary.topMissingFoods}
        />
      );
    case 'tip':
      return (
        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('dietBalance.insufficientCoverage.tip')}
        </Text>
      );
  }
}

export function DietSummaryFlat({
  summary,
  trend,
  placement,
}: {
  summary: DietQualityScoreSummary;
  trend: DietQualityTrend | null;
  placement: DietSummaryPlacement;
}) {
  const gap = BLOCK_GAP[placement][summary.status];

  return (
    <View className={placement === 'screen' ? `${gap} p-4` : gap}>
      {dietSummaryBlocks(summary, placement).map((block) => (
        <FlatBlock key={block.kind} block={block} placement={placement} trend={trend} />
      ))}
    </View>
  );
}
