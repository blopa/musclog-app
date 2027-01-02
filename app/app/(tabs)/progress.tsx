import { useRouter } from 'expo-router';
import { RefreshCw, Ruler, Scale, Utensils } from 'lucide-react-native';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import { type ReactNode, startTransition, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';

import { BottomPopUpMenu, BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { CaloriesBurnedCard } from '@/components/cards/CaloriesBurnedCard';
import { LineChart } from '@/components/charts/LineChart';
import { PeriodReviewButton } from '@/components/coach/PeriodReviewButton';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { DataSettingsModal } from '@/components/modals/DataSettingsModal';
import { AdherenceHistoryChart } from '@/components/progress/AdherenceHistoryChart';
import { BodyCompProteinChart } from '@/components/progress/BodyCompProteinChart';
import { BodyMetricsCharts } from '@/components/progress/BodyMetricsCharts';
import { DietBalanceCard } from '@/components/progress/DietBalanceCard';
import { MacroMuscleChart } from '@/components/progress/MacroMuscleChart';
import { MenstrualPerformanceChart } from '@/components/progress/MenstrualPerformanceChart';
import { MoodCaloriesChart } from '@/components/progress/MoodCaloriesChart';
import { MoodHistoryChart } from '@/components/progress/MoodHistoryChart';
import { MoodMacrosChart } from '@/components/progress/MoodMacrosChart';
import { MoodVolumeChart } from '@/components/progress/MoodVolumeChart';
import { MuscleLoadCard } from '@/components/progress/MuscleLoadCard';
import { NutritionCharts } from '@/components/progress/NutritionCharts';
import { ProgressChartSection } from '@/components/progress/ProgressChartSection';
import { ProgressDateFilter } from '@/components/progress/ProgressDateFilter';
import { ProgressEmptyPeriodNotice } from '@/components/progress/ProgressEmptyPeriodNotice';
import { ProgressInsightsSection } from '@/components/progress/ProgressInsightsSection';
import { RecoveryTrainingChart } from '@/components/progress/RecoveryTrainingChart';
import { StrengthLevelsCard } from '@/components/progress/StrengthLevelsCard';
import { TrainingBalanceCard } from '@/components/progress/TrainingBalanceCard';
import { VolumeCaloriesChart } from '@/components/progress/VolumeCaloriesChart';
import { WeeklyMuscleSetsCard } from '@/components/progress/WeeklyMuscleSetsCard';
import { WorkoutCharts } from '@/components/progress/WorkoutCharts';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { useAppLock } from '@/context/AppLockContext';
import { ChartTooltipProvider, useChartTooltip } from '@/context/ChartTooltipContext';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useMuscleLoad } from '@/hooks/useMuscleLoad';
import { useProgressData } from '@/hooks/useProgressData';
import { useSettings } from '@/hooks/useSettings';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { inBackground } from '@/utils/inBackground';
import { emptyProgressSections } from '@/utils/progressEmptyPeriod';
import { scheduleIdle } from '@/utils/scheduleIdle';

function UnlessLocked({ area, children }: { area: 'workout'; children: ReactNode }) {
  const { isLocked } = useAppLock();
  return isLocked(area) ? null : <>{children}</>;
}

function ProgressReviewButton({ range }: { range: { start: number; end: number } }) {
  const { isLocked } = useAppLock();
  const { trackingFocus } = useSettings();

  return (
    <PeriodReviewButton
      startDate={formatLocalCalendarDayIso(new Date(range.start))}
      endDate={formatLocalCalendarDayIso(new Date(range.end))}
      areas={{
        training: tracksWorkouts(trackingFocus) && !isLocked('workout'),
        nutrition: tracksNutrition(trackingFocus) && !isLocked('nutrition'),
      }}
      style={{ marginBottom: 16 }}
    />
  );
}

function IntakeChart({ children }: { children: ReactNode }) {
  return useHidesIntake() ? null : <>{children}</>;
}

export default function ProgressScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { units, chartTooltipPosition } = useSettings();
  const {
    data,
    allAggregationData,
    isLoading,
    preset,
    changePreset,
    appliedCustomRange,
    applyCustomRange,
    range,
    useWeeklyAverages,
    setUseWeeklyAverages,
    refresh,
    hasAnyAggregationData,
  } = useProgressData();

  const { isSyncing, syncNow } = useSyncTracking();
  const [showMenu, setShowMenu] = useState(false);
  const [isAdvancedSettingsVisible, setAdvancedSettingsVisible] = useState(false);

  const [chartPhase, setChartPhase] = useState(0);
  const effectiveChartPhase = isLoading ? 0 : chartPhase;
  const phaseTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const prevIsLoadingRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (prevIsLoadingRef.current === isLoading) {
      return;
    }

    prevIsLoadingRef.current = isLoading;

    phaseTimersRef.current.forEach(clearTimeout);
    phaseTimersRef.current = [];

    if (isLoading) {
      return;
    }

    startTransition(() => setChartPhase(1));
    const advanceToPhase2 = () => {
      setChartPhase(2);
      const t1 = setTimeout(() => setChartPhase(3), 400);
      phaseTimersRef.current.push(t1);
    };

    const cancelIdle = scheduleIdle(advanceToPhase2);

    return () => {
      prevIsLoadingRef.current = null;
      cancelIdle();
      phaseTimersRef.current.forEach(clearTimeout);
    };
  }, [isLoading]);

  const handleSync = async () => {
    try {
      await syncNow({ lookbackDays: 30 });
      inBackground(refresh(), 'ProgressScreen.refresh');
    } finally {
      setShowMenu(false);
    }
  };

  const menuItems: BottomPopUpMenuItem[] = [
    {
      title: t('progress.manageMetrics'),
      description: t('progress.manageMetricsDescription'),
      icon: Scale,
      onPress: () => {
        router.navigate('/app/settings');
      },
      iconColor: theme.colors.accent.primary,
    },
    {
      title: t('progress.manageNutrition'),
      description: t('progress.manageNutritionDescription'),
      icon: Utensils,
      onPress: () => {
        setShowMenu(false);
        setAdvancedSettingsVisible(true);
      },
      iconColor: theme.colors.accent.primary,
    },
    {
      title: t('progress.listMeasurements'),
      description: t('progress.listMeasurementsDescription'),
      icon: Ruler,
      onPress: () => {
        router.navigate('/app/profile');
      },
      iconColor: theme.colors.accent.primary,
    },
    {
      title: t(Platform.OS === 'ios' ? 'progress.syncAppleHealth' : 'progress.syncHealthConnect'),
      description: isSyncing
        ? t('progress.syncing')
        : t(
            Platform.OS === 'ios'
              ? 'progress.syncAppleHealthDescription'
              : 'progress.syncHealthConnectDescription'
          ),
      icon: RefreshCw,
      onPress: isSyncing ? () => {} : handleSync,
      iconColor: isSyncing ? theme.colors.text.secondary : theme.colors.accent.primary,
    },
  ];

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('progress.title')}
        lockArea="progress"
        actions={
          <HeaderMenuButton
            onPress={() => setShowMenu(true)}
            accessibilityLabel={t('progress.quickActions')}
          />
        }
      />
      <AreaLockGate area="progress">
        <ChartTooltipProvider tooltipPosition={chartTooltipPosition}>
          <ProgressScreenContent
            allAggregationData={allAggregationData}
            chartPhase={effectiveChartPhase}
            data={data}
            hasAnyAggregationData={hasAnyAggregationData}
            isLoading={isLoading}
            isAdvancedSettingsVisible={isAdvancedSettingsVisible}
            menuItems={menuItems}
            preset={preset}
            changePreset={changePreset}
            appliedCustomRange={appliedCustomRange}
            onApplyCustomRange={applyCustomRange}
            range={range}
            setUseWeeklyAverages={setUseWeeklyAverages}
            setAdvancedSettingsVisible={setAdvancedSettingsVisible}
            showMenu={showMenu}
            setShowMenu={setShowMenu}
            t={t}
            theme={theme}
            units={units}
            useWeeklyAverages={useWeeklyAverages}
          />
        </ChartTooltipProvider>
      </AreaLockGate>
    </ScreenLayout>
  );
}

function ProgressScreenContent({
  allAggregationData,
  chartPhase,
  data,
  hasAnyAggregationData,
  isLoading,
  isAdvancedSettingsVisible,
  menuItems,
  preset,
  changePreset,
  appliedCustomRange,
  onApplyCustomRange,
  range,
  setUseWeeklyAverages,
  setAdvancedSettingsVisible,
  showMenu,
  setShowMenu,
  t,
  theme,
  units,
  useWeeklyAverages,
}: any) {
  const { dismissAll } = useChartTooltip();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { describeSeries } = useChartSummary();
  const muscleLoad = useMuscleLoad();
  const supplementSeriesDefinitions = Array.from(
    (['daily', 'weekly', 'monthly'] as const).reduce((map, aggregationKey) => {
      for (const series of allAggregationData[aggregationKey]?.supplementIntakeSeries ?? []) {
        if (!map.has(series.supplementId)) {
          map.set(series.supplementId, series.supplementName);
        }
      }

      return map;
    }, new Map<string, string>())
  ).map(([supplementId, supplementName]) => ({ supplementId, supplementName }));

  return (
    <View className="flex-1" style={{ paddingTop: 8 }}>
      <ProgressDateFilter
        activePreset={preset}
        onPresetChange={changePreset}
        appliedRange={appliedCustomRange}
        onApplyCustomRange={onApplyCustomRange}
        useWeeklyAverages={useWeeklyAverages}
        onToggleWeeklyAverages={setUseWeeklyAverages}
      />

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 32 }}
          onScrollBeginDrag={dismissAll}
        >
          {preset !== 'ALL' ? (
            <ProgressEmptyPeriodNotice
              sections={emptyProgressSections(data)}
              onShowAll={() => changePreset('ALL')}
            />
          ) : null}

          <AnimatedContent>
            <View className="px-4">
              <ProgressReviewButton range={range} />
              {data?.insights ? <ProgressInsightsSection insights={data.insights} /> : null}

              {chartPhase >= 1 ? (
                <>
                  <View style={{ marginBottom: 16 }}>
                    <CaloriesBurnedCard />
                  </View>
                  <BodyMetricsCharts
                    weightHistory={data?.weightHistory || []}
                    weightTrendHistory={data?.weightTrendHistory || []}
                    fatHistory={data?.fatHistory || []}
                    ffmiHistory={data?.ffmiHistory || []}
                    units={units}
                  />
                </>
              ) : null}

              {chartPhase >= 2 ? (
                <>
                  <IntakeChart>
                    <NutritionCharts
                      nutritionHistory={data?.nutritionHistory || []}
                      weightHistory={data?.weightTrendHistory || []}
                      units={units}
                    />
                    <DietBalanceCard />
                  </IntakeChart>

                  <UnlessLocked area="workout">
                    <>
                      <WorkoutCharts
                        workoutVolumeHistory={data?.workoutVolumeHistory || []}
                        muscleGroupSets={data?.muscleGroupSets || []}
                      />

                      <TrainingBalanceCard />

                      <View style={{ marginBottom: 16 }}>
                        <MuscleLoadCard
                          load={muscleLoad.load}
                          sets={muscleLoad.sets}
                          isLoading={muscleLoad.isLoading}
                        />
                      </View>
                      <View style={{ marginBottom: 16 }}>
                        <WeeklyMuscleSetsCard load={muscleLoad.load} />
                      </View>
                    </>
                  </UnlessLocked>
                  <View style={{ marginBottom: 16 }}>
                    <StrengthLevelsCard />
                  </View>
                </>
              ) : null}

              {chartPhase >= 3 && data ? (
                <>
                  <IntakeChart>
                    <UnlessLocked area="workout">
                      {hasAnyAggregationData((d: any) => d.correlationHistory) ? (
                        <VolumeCaloriesChart
                          allData={{
                            daily: allAggregationData.daily?.correlationHistory ?? [],
                            weekly: allAggregationData.weekly?.correlationHistory ?? [],
                            monthly: allAggregationData.monthly?.correlationHistory ?? [],
                          }}
                          units={units}
                        />
                      ) : null}
                    </UnlessLocked>
                  </IntakeChart>
                  <IntakeChart>
                    {hasAnyAggregationData((d: any) => d.bodyCompProteinHistory) ? (
                      <BodyCompProteinChart
                        allData={{
                          daily: allAggregationData.daily?.bodyCompProteinHistory ?? [],
                          weekly: allAggregationData.weekly?.bodyCompProteinHistory ?? [],
                          monthly: allAggregationData.monthly?.bodyCompProteinHistory ?? [],
                        }}
                        units={units}
                      />
                    ) : null}
                  </IntakeChart>
                  {hasAnyAggregationData((d: any) => d.cycleBandHistory) ? (
                    <MenstrualPerformanceChart
                      allData={{
                        daily: allAggregationData.daily?.cycleBandHistory ?? [],
                        weekly: allAggregationData.weekly?.cycleBandHistory ?? [],
                        monthly: allAggregationData.monthly?.cycleBandHistory ?? [],
                      }}
                    />
                  ) : null}
                  <UnlessLocked area="workout">
                    {hasAnyAggregationData((d: any) => d.recoveryTrainingHistory) ? (
                      <RecoveryTrainingChart
                        allData={{
                          daily: allAggregationData.daily?.recoveryTrainingHistory ?? [],
                          weekly: allAggregationData.weekly?.recoveryTrainingHistory ?? [],
                          monthly: allAggregationData.monthly?.recoveryTrainingHistory ?? [],
                        }}
                      />
                    ) : null}
                  </UnlessLocked>
                  <IntakeChart>
                    <UnlessLocked area="workout">
                      {hasAnyAggregationData((d: any) => d.macroMuscleHistory) ? (
                        <MacroMuscleChart
                          allData={{
                            daily: allAggregationData.daily?.macroMuscleHistory ?? [],
                            weekly: allAggregationData.weekly?.macroMuscleHistory ?? [],
                            monthly: allAggregationData.monthly?.macroMuscleHistory ?? [],
                          }}
                          units={units}
                        />
                      ) : null}
                    </UnlessLocked>
                  </IntakeChart>

                  {hasAnyAggregationData((d: any) => d.moodHistory) ? (
                    <MoodHistoryChart
                      allData={{
                        daily: allAggregationData.daily?.moodHistory ?? [],
                        weekly: allAggregationData.weekly?.moodHistory ?? [],
                        monthly: allAggregationData.monthly?.moodHistory ?? [],
                      }}
                    />
                  ) : null}
                  <IntakeChart>
                    {hasAnyAggregationData((d: any) => d.moodCaloriesHistory) ? (
                      <MoodCaloriesChart
                        allData={{
                          daily: allAggregationData.daily?.moodCaloriesHistory ?? [],
                          weekly: allAggregationData.weekly?.moodCaloriesHistory ?? [],
                          monthly: allAggregationData.monthly?.moodCaloriesHistory ?? [],
                        }}
                      />
                    ) : null}
                  </IntakeChart>
                  <UnlessLocked area="workout">
                    {hasAnyAggregationData((d: any) => d.moodVolumeHistory) ? (
                      <MoodVolumeChart
                        allData={{
                          daily: allAggregationData.daily?.moodVolumeHistory ?? [],
                          weekly: allAggregationData.weekly?.moodVolumeHistory ?? [],
                          monthly: allAggregationData.monthly?.moodVolumeHistory ?? [],
                        }}
                        units={units}
                      />
                    ) : null}
                  </UnlessLocked>
                  <IntakeChart>
                    {hasAnyAggregationData((d: any) => d.moodMacrosHistory) ? (
                      <MoodMacrosChart
                        allData={{
                          daily: allAggregationData.daily?.moodMacrosHistory ?? [],
                          weekly: allAggregationData.weekly?.moodMacrosHistory ?? [],
                          monthly: allAggregationData.monthly?.moodMacrosHistory ?? [],
                        }}
                      />
                    ) : null}
                  </IntakeChart>
                  {hasAnyAggregationData((d: any) => d.waterIntakeHistory) ? (
                    <AdherenceHistoryChart
                      title={t('progress.correlationView.waterIntake')}
                      subtitle={t('bodyMetrics.metrics.descriptions.water')}
                      allData={{
                        daily: allAggregationData.daily?.waterIntakeHistory ?? [],
                        weekly: allAggregationData.weekly?.waterIntakeHistory ?? [],
                        monthly: allAggregationData.monthly?.waterIntakeHistory ?? [],
                      }}
                      positiveLabel={t('bodyMetrics.addEntry.yes')}
                      negativeLabel={t('bodyMetrics.addEntry.no')}
                      lineColor={theme.colors.status.info}
                      areaOpacity={0.1}
                    />
                  ) : null}
                  {supplementSeriesDefinitions.map(({ supplementId, supplementName }) => (
                    <AdherenceHistoryChart
                      key={supplementId}
                      title={supplementName}
                      subtitle={t('progress.correlationView.supplementIntake')}
                      allData={{
                        daily:
                          allAggregationData.daily?.supplementIntakeSeries?.find(
                            (series: any) => series.supplementId === supplementId
                          )?.history ?? [],
                        weekly:
                          allAggregationData.weekly?.supplementIntakeSeries?.find(
                            (series: any) => series.supplementId === supplementId
                          )?.history ?? [],
                        monthly:
                          allAggregationData.monthly?.supplementIntakeSeries?.find(
                            (series: any) => series.supplementId === supplementId
                          )?.history ?? [],
                      }}
                      positiveLabel={t('bodyMetrics.addEntry.taken')}
                      negativeLabel={t('bodyMetrics.addEntry.notTaken')}
                      lineColor={theme.colors.accent.primary}
                      areaOpacity={0.1}
                    />
                  ))}

                  {data.measurementsHistory
                    ? Object.entries(data.measurementsHistory).map(
                        ([type, history]: [string, any]) => (
                          <ProgressChartSection
                            key={type}
                            title={t(`progress.measurement.${type}`)}
                          >
                            <LineChart
                              accessibilityLabel={describeSeries([
                                {
                                  values: history.map((p: any) => p.value),
                                  format: (value) =>
                                    `${formatRoundedDecimal(value, 1)} ${units === 'imperial' ? 'in' : 'cm'}`,
                                },
                              ])}
                              data={history.map((p: any) => ({ x: p.date, y: p.value }))}
                              height={150}
                              xDomain={[history[0].date, history[history.length - 1].date]}
                              yDomain={[
                                Math.min(...history.map((p: any) => p.value)) * 0.95,
                                Math.max(...history.map((p: any) => p.value)) * 1.05,
                              ]}
                              tooltipFormatter={(p) =>
                                `${formatRoundedDecimal(p.y, 1)} ${units === 'imperial' ? 'in' : 'cm'}`
                              }
                            />
                          </ProgressChartSection>
                        )
                      )
                    : null}
                </>
              ) : null}
            </View>
            <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
          </AnimatedContent>
        </ScrollView>
      )}

      <BottomPopUpMenu
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        title={t('progress.quickActions')}
        items={menuItems}
      />
      <DataSettingsModal
        visible={isAdvancedSettingsVisible}
        onClose={() => setAdvancedSettingsVisible(false)}
      />
    </View>
  );
}
