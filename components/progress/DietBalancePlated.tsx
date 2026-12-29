import { Apple, CalendarDays, ChartPie, Lightbulb, type LucideIcon } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { PlatedList } from 'platework/src/skin/PlatedList';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { listCardTone, listCardTones, tiltFor } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_COMPONENT_KEYS,
  DIET_BALANCE_COVERAGE_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
  formatTrendText,
  getBandToneColor,
} from '@/components/progress/dietBalanceCopy';
import {
  coveragePercentOf,
  DietAiEstimatesNote,
  DietBalanceBar,
  DietComponentRow,
  useDietScoredSummaryLine,
  useDietShortfallCopy,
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
  DietQualityMissingFood,
  DietQualityScoredSummary,
  DietQualityScoreSummary,
  DietQualityTrend,
} from '@/utils/dietQuality/types';

const SHORTFALL_ICONS: Record<DietShortfallSummary['status'], LucideIcon> = {
  insufficient_days: CalendarDays,
  insufficient_coverage: ChartPie,
};

function PlatedShortfallSticker({ status }: { status: DietShortfallSummary['status'] }) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const Icon = SHORTFALL_ICONS[status];

  if (cramped) {
    return null;
  }

  return (
    <Sticker tone="primary" tilt={-4}>
      {(ink) => <Icon size={theme.iconSize.md} color={ink} strokeWidth={2.5} />}
    </Sticker>
  );
}

function PlatedScoreRow({
  summary,
  trend,
  placement,
}: {
  summary: DietQualityScoredSummary;
  trend: DietQualityTrend | null;
  placement: DietSummaryPlacement;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const detailLine = useDietScoredSummaryLine(summary);
  const { ink, inkSoft } = tones.primary;
  const caption =
    placement === 'card'
      ? t('dietBalance.daysCount', { count: summary.eligibleDayCount })
      : detailLine;

  return (
    <View className="flex-row flex-wrap items-center gap-3 p-3">
      <SkinSurface
        tone="primary"
        plate="sm"
        radius={theme.borderRadius.inner}
        faceClassName="items-center justify-center px-3 py-2"
        style={{ minWidth: theme.size['24'], transform: [{ rotate: '-3deg' }] }}
      >
        <Text className="pr-1 text-4xl tabular-nums" style={[{ color: ink }, displayFont]}>
          {formatInteger(Math.round(summary.score))}
        </Text>
        <Text className="text-xs font-semibold" style={{ color: inkSoft }}>
          {t('dietBalance.outOf100', { max: formatInteger(100) })}
        </Text>
      </SkinSurface>

      <View className="min-w-0 grow basis-[150px] gap-1">
        <Text
          className="pr-1 text-lg font-semibold"
          style={[{ color: getBandToneColor(summary.band, theme) }, displayFont]}
        >
          {t(DIET_BALANCE_BAND_KEYS[summary.band])}
        </Text>
        <Text className="text-xs font-semibold text-text-primary">
          {t(DIET_BALANCE_COVERAGE_KEYS[summary.coverageBadge], {
            judged: formatInteger(Math.round(summary.judgedPoints)),
            total: formatInteger(Math.round(summary.totalPossiblePoints)),
          })}
        </Text>
        {trend !== null ? (
          <Text className="text-xs text-text-secondary">
            {formatTrendText(trend, t, formatInteger)}
          </Text>
        ) : null}
        <Text className="text-xs text-text-tertiary">{caption}</Text>
        <DietAiEstimatesNote summary={summary} />
      </View>
    </View>
  );
}

function PlatedDaySegments({ summary }: { summary: DietQualityScoreSummary }) {
  const theme = useTheme();
  const { tones, outline } = usePlatedSkin();
  const segmentCount = Math.max(1, summary.minEligibleDays);

  return (
    <View className="flex-row gap-1.5">
      {Array.from({ length: segmentCount }, (_, index) => (
        <View
          key={index}
          className="h-4 flex-1 rounded-tag"
          style={{
            backgroundColor:
              index < summary.eligibleDayCount ? tones.primary.fill : theme.colors.background.tint,
            borderWidth: outline.regular,
            borderColor: tones.dark.outline,
          }}
        />
      ))}
    </View>
  );
}

function PlatedShortfallRow({
  summary,
  titled,
}: {
  summary: DietShortfallSummary;
  titled: boolean;
}) {
  const displayFont = useDisplayFont();
  const { title, progress, body } = useDietShortfallCopy(summary);

  return (
    <View className="gap-2.5 p-3">
      {titled ? (
        <View className="flex-row items-center gap-3">
          <PlatedShortfallSticker status={summary.status} />
          <Text
            className="min-w-0 flex-1 pr-1 text-base font-semibold text-text-primary"
            style={displayFont}
          >
            {title}
          </Text>
        </View>
      ) : null}

      {summary.status === 'insufficient_days' ? (
        <PlatedDaySegments summary={summary} />
      ) : (
        <DietBalanceBar height="md" fillPercent={coveragePercentOf(summary)} />
      )}

      <Text className="text-sm font-semibold text-text-primary">{progress}</Text>
      <Text className="text-xs leading-relaxed text-text-secondary">{body}</Text>
    </View>
  );
}

function PlatedUntrackedTags({ components }: { components: DietQualityComponentResult[] }) {
  const { t } = useTranslation();
  const { tones, outline } = usePlatedSkin();

  return (
    <View className="gap-2">
      <Text className="text-xs font-semibold text-text-primary">{t('dietBalance.notTracked')}</Text>
      <View className="flex-row flex-wrap gap-2">
        {components.map((component) => (
          <View
            key={component.id}
            className="rounded-tag px-2 py-1"
            style={{
              borderWidth: outline.regular,
              borderStyle: 'dashed',
              borderColor: tones.dark.outline,
            }}
          >
            <Text className="text-xs font-semibold text-text-secondary">
              {t(DIET_BALANCE_COMPONENT_KEYS[component.id])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PlatedComponentsRow({
  components,
  isKnownSoFar,
}: {
  components: DietQualityComponentResult[];
  isKnownSoFar: boolean;
}) {
  const { t } = useTranslation();
  const known = components.filter((component) => component.known);
  const untracked = components.filter((component) => !component.known);

  return (
    <View className="gap-3 p-3">
      {isKnownSoFar ? (
        <Text className="text-xs font-semibold text-text-primary">
          {t('dietBalance.insufficientDays.knownSoFar')}
        </Text>
      ) : null}
      {known.map((component) => (
        <DietComponentRow key={component.id} component={component} />
      ))}
      {untracked.length > 0 ? <PlatedUntrackedTags components={untracked} /> : null}
    </View>
  );
}

function PlatedMissingFoodsHeading() {
  const { t } = useTranslation();
  const { fill, ink } = usePlatedSkin().tones.paper;

  return (
    <View className="px-3 py-2" style={{ backgroundColor: fill }}>
      <Text className="text-xs font-semibold" style={{ color: ink }}>
        {t('dietBalance.insufficientCoverage.missingFoodsLabel')}
      </Text>
    </View>
  );
}

function PlatedMissingFoodRow({ food, index }: { food: DietQualityMissingFood; index: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();

  return (
    <View className="flex-row items-center gap-3 p-3">
      {cramped ? null : (
        <Sticker tone={listCardTone(index)} size={theme.size['8']} tilt={tiltFor(index)}>
          {(ink) => <Apple size={theme.iconSize.md} color={ink} strokeWidth={2.5} />}
        </Sticker>
      )}
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-text-primary">{food.foodName}</Text>
        <Text className="text-xs text-text-secondary">
          {food.missingComponents.map((id) => t(DIET_BALANCE_COMPONENT_KEYS[id])).join(', ')}
        </Text>
      </View>
    </View>
  );
}

function PlatedAdviceRow({ titleKey, textKey }: { titleKey?: string; textKey: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();
  const displayFont = useDisplayFont();
  const { fill, ink } = usePlatedSkin().tones.yellow;

  return (
    <View className="flex-row items-center gap-3 p-3" style={{ backgroundColor: fill }}>
      {cramped ? null : (
        <Sticker tone="primary" tilt={3}>
          {(stickerInk) => (
            <Lightbulb size={theme.iconSize.md} color={stickerInk} strokeWidth={2.5} />
          )}
        </Sticker>
      )}
      <View className="min-w-0 flex-1 gap-0.5">
        {titleKey ? (
          <Text className="pr-1 text-sm font-semibold" style={[{ color: ink }, displayFont]}>
            {t(titleKey)}
          </Text>
        ) : null}
        <Text className="text-xs font-medium leading-relaxed" style={{ color: ink }}>
          {t(textKey)}
        </Text>
      </View>
    </View>
  );
}

function platedRows(
  block: DietSummaryBlock,
  trend: DietQualityTrend | null,
  placement: DietSummaryPlacement
) {
  switch (block.kind) {
    case 'score':
      return (
        <PlatedScoreRow key="score" summary={block.summary} trend={trend} placement={placement} />
      );
    case 'shortfall':
      return (
        <PlatedShortfallRow key="shortfall" summary={block.summary} titled={placement === 'card'} />
      );
    case 'components':
      return (
        <PlatedComponentsRow
          key="components"
          components={block.components}
          isKnownSoFar={block.isKnownSoFar}
        />
      );
    case 'opportunity':
      return (
        <PlatedAdviceRow
          key="opportunity"
          titleKey="dietBalance.opportunityPrefix"
          textKey={DIET_BALANCE_OPPORTUNITY_KEYS[block.componentId]}
        />
      );
    case 'missing':
      return block.summary.topMissingFoods.length === 0
        ? []
        : [
            <PlatedMissingFoodsHeading key="foods" />,
            ...block.summary.topMissingFoods.map((food, index) => (
              <PlatedMissingFoodRow
                key={`${food.foodId ?? food.foodName}:${index}`}
                food={food}
                index={index}
              />
            )),
          ];
    case 'tip':
      return <PlatedAdviceRow key="tip" textKey="dietBalance.insufficientCoverage.tip" />;
  }
}

export function platedDietSummaryRows(
  summary: DietQualityScoreSummary,
  trend: DietQualityTrend | null,
  placement: DietSummaryPlacement
) {
  return dietSummaryBlocks(summary, placement).flatMap((block) =>
    platedRows(block, trend, placement)
  );
}

function PlatedShortfallCard({
  summary,
  children,
}: {
  summary: DietShortfallSummary;
  children: ReactNode;
}) {
  const { title } = useDietShortfallCopy(summary);

  return (
    <PlatedBandCard
      {...listCardTones(0)}
      title={title}
      leading={<PlatedShortfallSticker status={summary.status} />}
      ruled
    >
      {children}
    </PlatedBandCard>
  );
}

export function PlatedDietScreenSummary({
  summary,
  trend,
}: {
  summary: DietQualityScoreSummary;
  trend: DietQualityTrend | null;
}) {
  const rows = platedDietSummaryRows(summary, trend, 'screen');

  return summary.status === 'scored' ? (
    <PlatedList plateTone={listCardTones(0).plateTone}>{rows}</PlatedList>
  ) : (
    <PlatedShortfallCard summary={summary}>{rows}</PlatedShortfallCard>
  );
}
