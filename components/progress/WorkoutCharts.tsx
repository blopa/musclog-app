import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarChart } from '@/components/charts/BarChart';
import { LineChart } from '@/components/charts/LineChart';
import { MuscleGroupSets, WorkoutVolumePoint } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';
import { MUSCLE_FILTER_LABEL_KEYS, setsByMuscleFilter } from '@/utils/muscleGroupSets';

import { ProgressChartSection } from './ProgressChartSection';

interface WorkoutChartsProps {
  workoutVolumeHistory: WorkoutVolumePoint[];
  muscleGroupSets: MuscleGroupSets[];
}

export function WorkoutCharts({ workoutVolumeHistory, muscleGroupSets }: WorkoutChartsProps) {
  const { t, i18n } = useTranslation();
  const { describeItems, describeSeries } = useChartSummary();
  const theme = useTheme();
  const dateFnsLocale = useDateFnsLocale();
  const { formatInteger } = useFormatAppNumber();
  const groupedSets = setsByMuscleFilter(muscleGroupSets);

  return (
    <View>
      {workoutVolumeHistory.length >= 2 ? (
        <ProgressChartSection
          title={t('progress.workoutVolume')}
          subtitle={t('progress.workoutVolumeSubtitle')}
        >
          <LineChart
            accessibilityLabel={describeSeries([
              {
                values: workoutVolumeHistory.map((p) => p.volume),
                format: (value) => formatInteger(Math.round(value)),
              },
            ])}
            data={workoutVolumeHistory.map((p) => ({ x: p.date, y: p.volume }))}
            height={200}
            lineColor={theme.colors.status.purple}
            areaOpacity={0.1}
            xDomain={[
              workoutVolumeHistory[0].date,
              workoutVolumeHistory[workoutVolumeHistory.length - 1].date,
            ]}
            yDomain={[
              Math.min(...workoutVolumeHistory.map((p) => p.volume)) * 0.5,
              Math.max(...workoutVolumeHistory.map((p) => p.volume)) * 1.2,
            ]}
            tooltipFormatter={(p) => formatInteger(Math.round(p.y))}
            xAxisLabels={getXAxisLabels(
              workoutVolumeHistory.map((p) => ({ x: p.date })),
              (x) => formatUtcNormalizedDayIntl(x, i18n.language),
              dateFnsLocale
            )}
          />
        </ProgressChartSection>
      ) : null}

      {groupedSets.length > 0 ? (
        <ProgressChartSection
          title={t('progress.setsPerMuscleGroup')}
          subtitle={t('progress.setsPerMuscleGroupSubtitle')}
        >
          <BarChart
            accessibilityLabel={describeItems(
              groupedSets.map((m) => ({
                label: t(MUSCLE_FILTER_LABEL_KEYS[m.muscleGroup]),
                value: formatInteger(Math.round(m.sets)),
              }))
            )}
            data={groupedSets.map((m, i) => ({ x: i, y: m.sets }))}
            height={200}
            barColor={theme.colors.status.pink}
            xAxisLabels={getXAxisLabels(
              groupedSets.map((m, i) => ({ x: i })),
              (x) => t(MUSCLE_FILTER_LABEL_KEYS[groupedSets[x].muscleGroup])
            )}
            tooltipFormatter={(p) => {
              const translatedMuscleGroup = t(
                MUSCLE_FILTER_LABEL_KEYS[groupedSets[p.x].muscleGroup]
              );
              return t('common.labelColonValue', {
                label: translatedMuscleGroup,
                value: formatInteger(Math.round(p.y)),
              });
            }}
          />
        </ProgressChartSection>
      ) : null}
    </View>
  );
}
