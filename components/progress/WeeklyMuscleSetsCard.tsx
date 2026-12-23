import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { MUSCLE_LABEL_KEYS } from '@/components/progress/muscleLoadCopy';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinReadout } from '@/components/skin/SkinReadout';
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
import { isPlated, type PlatedSkin } from '@/utils/skin';

interface WeeklyMuscleSetsCardProps {
  load: ReadonlyMap<MuscleSlug, MuscleLoadEntry>;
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
  platedSkin: PlatedSkin | null;
  theme: Theme;
}

function statusClassNameFor(status: MuscleLoadEntry['weeklyStatus'], plated: boolean): string {
  if (status === 'within') {
    return 'text-xs font-semibold text-accent-primary';
  }

  return plated ? 'text-xs font-medium text-text-secondary' : 'text-xs text-text-tertiary';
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
  platedSkin,
  theme,
}: MuscleSetRowProps) {
  const statusClassName = statusClassNameFor(status, platedSkin !== null);

  return (
    <View className="gap-1.5">
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Text className="text-sm font-semibold text-text-primary">{label}</Text>
        <View className="flex-row items-baseline gap-2">
          <Text className="text-sm font-semibold tabular-nums text-text-primary">{setsLabel}</Text>
          <Text className={statusClassName}>{statusLabel}</Text>
        </View>
      </View>

      <View
        className={
          platedSkin
            ? 'relative h-3 overflow-hidden rounded-tag'
            : 'relative h-2 overflow-hidden rounded-tag bg-ink/5'
        }
        style={
          platedSkin
            ? {
                backgroundColor: theme.colors.background.primary,
                borderWidth: 1.5,
                borderColor: platedSkin.tones.dark.outline,
              }
            : undefined
        }
      >
        <View
          className={platedSkin ? 'absolute bottom-0 top-0' : 'absolute bottom-0 top-0 bg-ink/15'}
          style={{
            left: `${rangeMinPercent}%`,
            width: `${rangeMaxPercent - rangeMinPercent}%`,
            backgroundColor: platedSkin ? theme.colors.background.ink10 : undefined,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: platedSkin ? platedSkin.tones.dark.outline : theme.colors.border.default,
          }}
        />
        <View
          className={platedSkin ? 'h-full' : 'h-full rounded-tag'}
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
  platedSkin: PlatedSkin | null;
  theme: Theme;
}

function BalancePairRow({
  first,
  second,
  firstLabel,
  secondLabel,
  accessibilityLabel,
  platedSkin,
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
        className={
          platedSkin
            ? 'mt-2 h-2 flex-row overflow-hidden rounded-tag'
            : 'mt-2 h-1.5 flex-row overflow-hidden rounded-tag'
        }
        style={{
          backgroundColor: hasSets
            ? theme.colors.background.primary
            : theme.colors.background.ink10,
          ...(platedSkin ? { borderWidth: 1, borderColor: platedSkin.tones.dark.outline } : {}),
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

  if (platedSkin) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel}>
        <SkinReadout
          background={theme.colors.background.primary}
          border={platedSkin.tones.dark.outline}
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
  const platedSkin = isPlated(theme.skin) ? theme.skin : null;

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

  const push = pushPullComparison(load);
  const quads = quadHamstringComparison(load);
  const pushLabel = t('muscleLoad.weekly.pushSets', {
    count: push.first,
    value: formatDecimal(push.first, 1),
  });
  const pullLabel = t('muscleLoad.weekly.pullSets', {
    count: push.second,
    value: formatDecimal(push.second, 1),
  });
  const quadLabel = t('muscleLoad.weekly.quadSets', {
    count: quads.first,
    value: formatDecimal(quads.first, 1),
  });
  const hamstringLabel = t('muscleLoad.weekly.hamstringSets', {
    count: quads.second,
    value: formatDecimal(quads.second, 1),
  });
  const pushPullAccessibility = t('muscleLoad.weekly.pairLine', {
    first: pushLabel,
    second: pullLabel,
  });
  const quadsHamstringsAccessibility = t('muscleLoad.weekly.pairLine', {
    first: quadLabel,
    second: hamstringLabel,
  });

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
            platedSkin={platedSkin}
            theme={theme}
          />
        ))}
      </View>

      <View
        className={
          platedSkin ? 'mt-4 gap-2.5 pt-4' : 'mt-4 gap-2.5 border-t border-border-light pt-4'
        }
        style={
          platedSkin
            ? {
                borderTopWidth: platedSkin.outline.regular,
                borderTopColor: platedSkin.tones.dark.outline,
              }
            : undefined
        }
      >
        <BalancePairRow
          first={push.first}
          second={push.second}
          firstLabel={pushLabel}
          secondLabel={pullLabel}
          accessibilityLabel={pushPullAccessibility}
          platedSkin={platedSkin}
          theme={theme}
        />
        <BalancePairRow
          first={quads.first}
          second={quads.second}
          firstLabel={quadLabel}
          secondLabel={hamstringLabel}
          accessibilityLabel={quadsHamstringsAccessibility}
          platedSkin={platedSkin}
          theme={theme}
        />
      </View>

      <Text className="mt-3.5 text-xs leading-relaxed text-text-tertiary">
        {t('muscleLoad.weekly.footnote')}
      </Text>
    </>
  );

  if (platedSkin) {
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
