import { Apple, CalendarDays, ChartPie, Lightbulb, type LucideIcon } from 'lucide-react-native';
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
  useDietShortfallCopy,
} from '@/components/progress/DietBalanceShared';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIsCramped } from '@/hooks/useIsCramped';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import type {
  DietQualityComponentResult,
  DietQualityMissingFood,
  DietQualityScoredSummary,
  DietQualityScoreSummary,
  DietQualityTrend,
} from '@/utils/dietQuality/types';
import { listCardTone, tiltFor } from '@/utils/skin';

type ShortfallSummary = Exclude<DietQualityScoreSummary, DietQualityScoredSummary>;

const SHORTFALL_ICONS: Record<ShortfallSummary['status'], LucideIcon> = {
  insufficient_days: CalendarDays,
  insufficient_coverage: ChartPie,
};

export function PlatedShortfallSticker({ status }: { status: ShortfallSummary['status'] }) {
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
  caption,
}: {
  summary: DietQualityScoredSummary;
  trend: DietQualityTrend | null;
  caption: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const { ink, inkSoft } = tones.primary;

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

function PlatedShortfallRow({ summary, titled }: { summary: ShortfallSummary; titled: boolean }) {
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
  label,
}: {
  components: DietQualityComponentResult[];
  label?: string;
}) {
  const known = components.filter((component) => component.known);
  const untracked = components.filter((component) => !component.known);

  return (
    <View className="gap-3 p-3">
      {label ? <Text className="text-xs font-semibold text-text-primary">{label}</Text> : null}
      {known.map((component) => (
        <DietComponentRow key={component.id} component={component} />
      ))}
      {untracked.length > 0 ? <PlatedUntrackedTags components={untracked} /> : null}
    </View>
  );
}

function PlatedSubheadingRow({ label }: { label: string }) {
  const { fill, ink } = usePlatedSkin().tones.paper;

  return (
    <View className="px-3 py-2" style={{ backgroundColor: fill }}>
      <Text className="text-xs font-semibold" style={{ color: ink }}>
        {label}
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

function PlatedAdviceRow({ title, text }: { title?: string; text: string }) {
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
        {title ? (
          <Text className="pr-1 text-sm font-semibold" style={[{ color: ink }, displayFont]}>
            {title}
          </Text>
        ) : null}
        <Text className="text-xs font-medium leading-relaxed" style={{ color: ink }}>
          {text}
        </Text>
      </View>
    </View>
  );
}

export function platedDietSummaryRows({
  summary,
  trend,
  placement,
  caption,
  t,
}: {
  summary: DietQualityScoreSummary;
  trend: DietQualityTrend | null;
  placement: 'card' | 'screen';
  caption: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const onCard = placement === 'card';

  if (summary.status === 'scored') {
    return [
      <PlatedScoreRow key="score" summary={summary} trend={trend} caption={caption} />,
      onCard ? <PlatedComponentsRow key="components" components={summary.components} /> : null,
      summary.topOpportunity !== null ? (
        <PlatedAdviceRow
          key="opportunity"
          title={t('dietBalance.opportunityPrefix')}
          text={t(DIET_BALANCE_OPPORTUNITY_KEYS[summary.topOpportunity])}
        />
      ) : null,
    ];
  }

  const shortfall = <PlatedShortfallRow key="shortfall" summary={summary} titled={onCard} />;

  if (summary.status === 'insufficient_days') {
    const known = summary.components.filter((component) => component.known);

    return [
      shortfall,
      onCard && known.length > 0 ? (
        <PlatedComponentsRow
          key="components"
          components={known}
          label={t('dietBalance.insufficientDays.knownSoFar')}
        />
      ) : null,
    ];
  }

  const foods = summary.topMissingFoods.slice(0, 3);

  return [
    shortfall,
    onCard ? <PlatedComponentsRow key="components" components={summary.components} /> : null,
    foods.length > 0 ? (
      <PlatedSubheadingRow
        key="foods"
        label={t('dietBalance.insufficientCoverage.missingFoodsLabel')}
      />
    ) : null,
    ...foods.map((food, index) => (
      <PlatedMissingFoodRow
        key={`${food.foodId ?? food.foodName}:${index}`}
        food={food}
        index={index}
      />
    )),
    <PlatedAdviceRow key="tip" text={t('dietBalance.insufficientCoverage.tip')} />,
  ];
}
