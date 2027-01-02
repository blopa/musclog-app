import { SkinTag } from 'platework/src/components/SkinTag';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ViewInstance } from 'react-native';
import { ScrollView, Text, View } from 'react-native';

import BodyHighlighter from '@/components/BodyHighlighter';
import { SpiderChart } from '@/components/charts/SpiderChart';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { buildSlugIntensityMap, MuscleSlug } from '@/utils/muscleGroupMapping';

type WorkoutMusclesDetailsProps = {
  muscleGroups: (string | null | undefined)[];
  captureRef?: RefObject<ViewInstance | null>;
  embedded?: boolean;
};

const SPIDER_CHART_SIZE = 260;

const SPIDER_REGIONS: { key: string; slugs: MuscleSlug[] }[] = [
  { key: 'chest', slugs: ['chest'] },
  { key: 'back', slugs: ['upper-back', 'lower-back', 'trapezius'] },
  { key: 'shoulders', slugs: ['deltoids'] },
  { key: 'arms', slugs: ['biceps', 'triceps', 'forearm'] },
  { key: 'core', slugs: ['abs', 'obliques'] },
  { key: 'legs', slugs: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'] },
];

export function WorkoutMusclesDetails({
  muscleGroups,
  captureRef,
  embedded = false,
}: WorkoutMusclesDetailsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { describeItems } = useChartSummary();
  const { width: chartRoom, onLayout: onChartRoomLayout } = useMeasuredWidth();
  const chartSize =
    embedded && chartRoom ? Math.min(SPIDER_CHART_SIZE, chartRoom) : SPIDER_CHART_SIZE;

  const intensityMap = buildSlugIntensityMap(muscleGroups);
  const hasData = intensityMap.size > 0;

  const regionScores = SPIDER_REGIONS.map(({ key, slugs }) => ({
    key,
    score: slugs.reduce((sum, slug) => sum + (intensityMap.get(slug) ?? 0), 0),
  }));

  const maxScore = Math.max(...regionScores.map((r) => r.score), 1);
  const spiderValues = regionScores.map((r) => Math.round((r.score / maxScore) * 100));
  const spiderAxes = SPIDER_REGIONS.map(({ key }) => t(`workoutDetail.region_${key}`));

  const activeRegions = regionScores.filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  const primaryFocus = activeRegions[0]
    ? t(`workoutDetail.region_${activeRegions[0].key}`)
    : undefined;
  const areaToImprove =
    activeRegions.length > 1
      ? t(`workoutDetail.region_${activeRegions[activeRegions.length - 1].key}`)
      : undefined;

  const totalMuscles = intensityMap.size;

  const details = (
    <View ref={captureRef} collapsable={false} className="p-4">
      {hasData ? (
        <>
          <Text className="mb-1 text-center text-xs font-semibold text-text-tertiary">
            {t('workoutDetail.muscleBalance')}
          </Text>
          <View pointerEvents="none" style={{ height: theme.spacing.padding.base }} />
          <View onLayout={onChartRoomLayout}>
            <SpiderChart
              accessibilityLabel={describeItems(
                spiderAxes.map((label, index) => ({
                  label,
                  value: `${formatInteger(spiderValues[index])}%`,
                }))
              )}
              axes={spiderAxes}
              values={spiderValues}
              primaryFocus={primaryFocus}
              areaToImprove={areaToImprove}
              size={chartSize}
              className="mb-2"
              secondaryLabel={t('workoutDetail.secondaryFocus')}
            />
          </View>
          <View className="mb-4 items-center">
            <SkinTag
              tone="highlight"
              label={t('workoutDetail.musclesTargeted', { count: totalMuscles })}
              className="rounded-tag bg-bg-tint px-4 py-1.5"
              textClassName="text-xs font-semibold text-text-secondary"
            />
          </View>
          <View className="mb-4 h-px bg-border-default" />
        </>
      ) : null}
      <BodyHighlighter muscleGroups={muscleGroups} />
    </View>
  );

  if (embedded) {
    return details;
  }

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      {details}
    </ScrollView>
  );
}
