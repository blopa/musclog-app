import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinReadout } from 'platework/src/skin/SkinReadout';
import { isPlated } from 'platework/src/theme/skin';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View, type ViewStyle } from 'react-native';

import { MUSCLE_LABEL_KEYS } from '@/components/progress/muscleLoadCopy';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import {
  type MuscleLoadEntry,
  pushPullComparison,
  quadHamstringComparison,
  WEEKLY_SETS_RANGE,
} from '@/utils/muscleLoad';

interface WeeklyMuscleSetsCardProps {
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>;
}

interface WeeklyMuscleSetsLook {
  plated: boolean;
  nonWithinStatusClass: string;
  trackClass: string;
  trackStyle?: ViewStyle;
  rangeClass: string;
  rangeBackground?: string;
  rangeBorderColor: string;
  fillClass: string;
  pairBarClass: string;
  pairBarBorderStyle?: ViewStyle;
  readoutBorder: string | null;
  pairsSectionClass: string;
  pairsSectionStyle?: ViewStyle;
}

function resolveWeeklyMuscleSetsLook(theme: Theme): WeeklyMuscleSetsLook {
  if (isPlated(theme.skin)) {
    const outline = theme.skin.tones.dark.outline;
    return {
      plated: true,
      nonWithinStatusClass: 'text-xs font-medium text-text-secondary',
      trackClass: 'relative h-3 overflow-hidden rounded-tag',
      trackStyle: {
        backgroundColor: theme.colors.background.primary,
        borderWidth: 1.5,
        borderColor: outline,
      },
      rangeClass: 'absolute bottom-0 top-0',
      rangeBackground: theme.colors.background.ink10,
      rangeBorderColor: outline,
      fillClass: 'h-full',
      pairBarClass: 'mt-2 h-2 flex-row overflow-hidden rounded-tag',
      pairBarBorderStyle: { borderWidth: 1, borderColor: outline },
      readoutBorder: outline,
      pairsSectionClass: 'mt-4 gap-2.5 pt-4',
      pairsSectionStyle: {
        borderTopWidth: theme.skin.outline.regular,
        borderTopColor: outline,
      },
    };
  }

  return {
    plated: false,
    nonWithinStatusClass: 'text-xs text-text-tertiary',
    trackClass: 'relative h-2 overflow-hidden rounded-tag bg-ink/5',
    trackStyle: undefined,
    rangeClass: 'absolute bottom-0 top-0 bg-ink/15',
    rangeBackground: undefined,
    rangeBorderColor: theme.colors.border.default,
    fillClass: 'h-full rounded-tag',
    pairBarClass: 'mt-2 h-1.5 flex-row overflow-hidden rounded-tag',
    pairBarBorderStyle: undefined,
    readoutBorder: null,
    pairsSectionClass: 'mt-4 gap-2.5 border-t border-border-light pt-4',
    pairsSectionStyle: undefined,
  };
}

interface MuscleSetRowProps {
  label: string;
  setsLabel: string;
  statusLabel: string;
  status: MuscleLoadEntry['weeklyStatus'];
  weeklySets: number;
  scale: number;
  rangeMinPercent: number;
  rangeMaxPercent: number;
  look: WeeklyMuscleSetsLook;
  theme: Theme;
}

function MuscleSetRow({
  label,
  setsLabel,
  statusLabel,
  status,
  weeklySets,
  scale,
  rangeMinPercent,
  rangeMaxPercent,
  look,
  theme,
}: MuscleSetRowProps) {
  const statusClassName =
    status === 'within' ? 'text-xs font-semibold text-accent-primary' : look.nonWithinStatusClass;

  return (
    <View className="gap-1.5">
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Text className="text-sm font-semibold text-text-primary">{label}</Text>
        <View className="flex-row items-baseline gap-2">
          <Text className="text-sm font-semibold tabular-nums text-text-primary">{setsLabel}</Text>
          <Text className={statusClassName}>{statusLabel}</Text>
        </View>
      </View>

      <View className={look.trackClass} style={look.trackStyle}>
        <View
          className={look.rangeClass}
          style={{
            left: `${rangeMinPercent}%`,
            width: `${rangeMaxPercent - rangeMinPercent}%`,
            backgroundColor: look.rangeBackground,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: look.rangeBorderColor,
          }}
        />
        <View
          className={look.fillClass}
          style={{
            width: `${(weeklySets / scale) * 100}%`,
            backgroundColor: theme.colors.accent.primary,
          }}
        />
      </View>
    </View>
  );
}

interface BalancePairRowProps {
  first: number;
  second: number;
  firstLabel: string;
  secondLabel: string;
  accessibilityLabel: string;
  look: WeeklyMuscleSetsLook;
  theme: Theme;
}

function BalancePairRow({
  first,
  second,
  firstLabel,
  secondLabel,
  accessibilityLabel,
  look,
  theme,
}: BalancePairRowProps) {
  const hasSets = first + second > 0;
  const hasBoth = first > 0 && second > 0;

  const content = (
    <View>
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Text className="text-xs font-semibold tabular-nums text-text-primary">{firstLabel}</Text>
        <Text
          className={`text-xs font-semibold tabular-nums ${
            second > 0 ? 'text-text-primary' : 'text-text-secondary'
          }`}
        >
          {secondLabel}
        </Text>
      </View>

      <View
        className={look.pairBarClass}
        style={{
          backgroundColor: hasSets
            ? theme.colors.background.primary
            : theme.colors.background.ink10,
          ...look.pairBarBorderStyle,
          ...(hasBoth ? { gap: 1 } : {}),
        }}
      >
        {first > 0 ? (
          <View style={{ flex: first, backgroundColor: theme.colors.accent.primary }} />
        ) : null}
        {second > 0 ? (
          <View style={{ flex: second, backgroundColor: theme.colors.text.secondary }} />
        ) : null}
      </View>
    </View>
  );

  if (look.readoutBorder !== null) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel}>
        <SkinReadout
          background={theme.colors.background.primary}
          border={look.readoutBorder}
          accent={hasSets ? theme.colors.accent.primary : undefined}
          padding={{ paddingHorizontal: 12, paddingVertical: 8 }}
        >
          {content}
        </SkinReadout>
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      className="rounded-control border border-border-light px-3 py-2"
      style={{ backgroundColor: theme.colors.background.primary }}
    >
      {content}
    </View>
  );
}

export function WeeklyMuscleSetsCard({ load }: WeeklyMuscleSetsCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const look = resolveWeeklyMuscleSetsLook(theme);

  const rows = useMemo(
    () =>
      [...load.values()]
        .filter((entry) => entry.weeklySets > 0)
        .sort((a, b) => b.weeklySets - a.weeklySets),
    [load]
  );

  if (rows.length === 0) {
    return null;
  }

  const scale = Math.max(WEEKLY_SETS_RANGE.max, ...rows.map((row) => row.weeklySets));
  const rangeMinPercent = (WEEKLY_SETS_RANGE.min / scale) * 100;
  const rangeMaxPercent = (WEEKLY_SETS_RANGE.max / scale) * 100;

  const statusText = (status: MuscleLoadEntry['weeklyStatus']) => {
    if (status === 'below') {
      return t('muscleLoad.weekly.statusBelow', { min: formatInteger(WEEKLY_SETS_RANGE.min) });
    }

    if (status === 'above') {
      return t('muscleLoad.weekly.statusAbove', { max: formatInteger(WEEKLY_SETS_RANGE.max) });
    }

    return t('muscleLoad.weekly.statusWithin', {
      min: formatInteger(WEEKLY_SETS_RANGE.min),
      max: formatInteger(WEEKLY_SETS_RANGE.max),
    });
  };

  const setsText = (value: number) =>
    t('muscleLoad.weekly.setCount', { count: value, value: formatDecimal(value, 1) });

  const formatBalancePair = (
    pair: { first: number; second: number },
    firstKey: 'muscleLoad.weekly.pushSets' | 'muscleLoad.weekly.quadSets',
    secondKey: 'muscleLoad.weekly.pullSets' | 'muscleLoad.weekly.hamstringSets'
  ) => {
    const firstLabel = t(firstKey, { count: pair.first, value: formatDecimal(pair.first, 1) });
    const secondLabel = t(secondKey, { count: pair.second, value: formatDecimal(pair.second, 1) });
    return {
      first: pair.first,
      second: pair.second,
      firstLabel,
      secondLabel,
      accessibilityLabel: t('muscleLoad.weekly.pairLine', {
        first: firstLabel,
        second: secondLabel,
      }),
    };
  };

  const pushPull = formatBalancePair(
    pushPullComparison(load),
    'muscleLoad.weekly.pushSets',
    'muscleLoad.weekly.pullSets'
  );
  const quadHamstring = formatBalancePair(
    quadHamstringComparison(load),
    'muscleLoad.weekly.quadSets',
    'muscleLoad.weekly.hamstringSets'
  );

  const body = (
    <>
      <View className="gap-3.5">
        {rows.map((row) => (
          <MuscleSetRow
            key={row.slug}
            label={t(MUSCLE_LABEL_KEYS[row.slug])}
            setsLabel={setsText(row.weeklySets)}
            statusLabel={statusText(row.weeklyStatus)}
            status={row.weeklyStatus}
            weeklySets={row.weeklySets}
            scale={scale}
            rangeMinPercent={rangeMinPercent}
            rangeMaxPercent={rangeMaxPercent}
            look={look}
            theme={theme}
          />
        ))}
      </View>

      <View className={look.pairsSectionClass} style={look.pairsSectionStyle}>
        <BalancePairRow {...pushPull} look={look} theme={theme} />
        <BalancePairRow {...quadHamstring} look={look} theme={theme} />
      </View>

      <Text className="mt-3.5 text-xs leading-relaxed text-text-tertiary">
        {t('muscleLoad.weekly.footnote')}
      </Text>
    </>
  );

  if (look.plated) {
    return (
      <PlatedBandCard tone="cyan" title={t('muscleLoad.weekly.title')}>
        <View className="p-4">{body}</View>
      </PlatedBandCard>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className="p-4">
        <Text className="mb-4 text-lg font-semibold text-text-primary">
          {t('muscleLoad.weekly.title')}
        </Text>
        {body}
      </View>
    </GenericCard>
  );
}
