import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { fn } from 'storybook/test';

import { LineChart } from '@/components/charts/LineChart';
import { AdherenceHistoryChart as Adherence } from '@/components/progress/AdherenceHistoryChart';
import { BodyCompProteinChart as BodyCompProtein } from '@/components/progress/BodyCompProteinChart';
import { BodyMetricsCharts as BodyMetrics } from '@/components/progress/BodyMetricsCharts';
import { MacroMuscleChart as MacroMuscle } from '@/components/progress/MacroMuscleChart';
import { MenstrualPerformanceChart as MenstrualPerformance } from '@/components/progress/MenstrualPerformanceChart';
import { MoodCaloriesChart as MoodCalories } from '@/components/progress/MoodCaloriesChart';
import { MoodHistoryChart as MoodHistory } from '@/components/progress/MoodHistoryChart';
import { MoodMacrosChart as MoodMacros } from '@/components/progress/MoodMacrosChart';
import { MoodVolumeChart as MoodVolume } from '@/components/progress/MoodVolumeChart';
import { MuscleLoadCard as MuscleLoad } from '@/components/progress/MuscleLoadCard';
import { NutritionCharts as Nutrition } from '@/components/progress/NutritionCharts';
import { ProgressChartSection as Section } from '@/components/progress/ProgressChartSection';
import { ProgressDateFilter as DateFilter } from '@/components/progress/ProgressDateFilter';
import { ProgressEmptyPeriodNotice as EmptyNotice } from '@/components/progress/ProgressEmptyPeriodNotice';
import { ProgressInsightsSection as Insights } from '@/components/progress/ProgressInsightsSection';
import { RecoveryTrainingChart as Recovery } from '@/components/progress/RecoveryTrainingChart';
import { StrengthLevelsCard as Strength } from '@/components/progress/StrengthLevelsCard';
import { VolumeCaloriesChart as VolumeCalories } from '@/components/progress/VolumeCaloriesChart';
import { WeeklyMuscleSetsCard as WeeklySets } from '@/components/progress/WeeklyMuscleSetsCard';
import { WeightTrendChart as WeightTrend } from '@/components/progress/WeightTrendChart';
import { WorkoutCharts as Workout } from '@/components/progress/WorkoutCharts';
import type { MuscleLoadSetDetail } from '@/database/repositories/MuscleLoadRepository';
import type {
  AdherencePoint,
  BodyCompProteinPoint,
  CorrelationPoint,
  CycleBandPoint,
  DailyNutrition,
  MacroMusclePoint,
  MetricPoint,
  MoodCaloriesPoint,
  MoodMacrosPoint,
  MoodPoint,
  MoodVolumePoint,
  RecoveryTrainingPoint,
  TimeAggregation,
  WorkoutVolumePoint,
} from '@/database/services/ProgressService';
import type { DateRangePreset } from '@/hooks/useProgressData';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import type { MuscleLoadEntry } from '@/utils/muscleLoad';

const formatStoryValue = (value: number) => String(Math.round(value));

const meta = { title: 'Progress/Charts and insights' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const date = (d: number) => Date.UTC(2026, 9, 1 + d);
const days = Array.from({ length: 42 }, (_, i) => i);
const aggregate = <T,>(
  factory: (date: number, index: number) => T
): Record<TimeAggregation, T[]> => ({
  daily: days.map((i) => factory(date(i), i)),
  weekly: Array.from({ length: 6 }, (_, i) => factory(date(i * 7), i * 7)),
  monthly: [factory(date(0), 0), factory(date(31), 31)],
});
const metric = (base: number, delta: number): MetricPoint[] =>
  days.map((i) => ({ date: date(i), value: base + delta * i + (i % 3) * 0.1 }));
const weight = metric(80, -0.035);
const trend = days.map((i) => ({ date: date(i), value: 80 - i * 0.035 }));
const nutrients: DailyNutrition[] = days.map((i) => ({
  date: date(i),
  calories: 2100 + (i % 7) * 75,
  protein: 130 + (i % 3) * 12,
  carbs: 200 + (i % 7) * 8,
  fat: 64 + (i % 5) * 4,
  fiber: 28 + (i % 3),
}));
const volume: WorkoutVolumePoint[] = days
  .filter((i) => i % 2 === 0)
  .map((i) => ({ date: date(i), volume: 2800 + i * 35 }));
const moods = [2, 3, 3, 4, 1, 2, 4] as const;
const mood = (i: number) => moods[i % 7];
const load = new Map<MuscleSlug, MuscleLoadEntry>([
  ['chest', { slug: 'chest', recentLoad: 7.6, weeklySets: 12, level: 3, weeklyStatus: 'within' }],
  ['triceps', { slug: 'triceps', recentLoad: 3.4, weeklySets: 8, level: 2, weeklyStatus: 'below' }],
  [
    'quadriceps',
    { slug: 'quadriceps', recentLoad: 1.9, weeklySets: 22, level: 1, weeklyStatus: 'above' },
  ],
]);
const sets: MuscleLoadSetDetail[] = [
  {
    performedAt: Date.now() - 3 * 3600000,
    sessionId: 'demo-session',
    muscles: [
      { name: 'chest', role: 'primary' },
      { name: 'triceps', role: 'secondary' },
    ],
    isWorkingSet: true,
    mechanicType: 'compound',
    exerciseId: 'demo-bench',
    exerciseName: 'Barbell bench press',
    equipmentType: 'barbell',
    startedAt: Date.now() - 4 * 3600000,
    reps: 8,
    weightKg: 60,
    repsInReserve: 2,
    rirRecorded: true,
    workoutName: 'Push day',
  },
];

export const AdherenceHistoryChart: Story = {
  render: (_args) => (
    <Adherence
      allData={aggregate<AdherencePoint>((date, i) => ({ date, adherence: i % 6 === 0 ? 0 : 100 }))}
      title="Protein target"
      subtitle="Last six weeks"
      positiveLabel="On target"
      negativeLabel="Below"
    />
  ),
};
export const BodyCompProteinChart: Story = {
  render: (_args) => (
    <BodyCompProtein
      allData={aggregate<BodyCompProteinPoint>((date, i) => ({
        date,
        protein: 135 + (i % 7) * 5,
        weightChange: -0.2 + (i % 4) * 0.05,
        fatChange: -0.12 + (i % 4) * 0.02,
      }))}
      units="metric"
    />
  ),
};
export const BodyMetricsCharts: Story = {
  render: (_args) => (
    <BodyMetrics
      weightHistory={weight}
      weightTrendHistory={trend}
      fatHistory={metric(20, -0.05)}
      ffmiHistory={metric(21, 0.005)}
      units="metric"
    />
  ),
};
export const MacroMuscleChart: Story = {
  render: (_args) => (
    <MacroMuscle
      allData={aggregate<MacroMusclePoint>((date, i) => ({
        date,
        protein: 135 + (i % 4) * 3,
        carbs: 225 + (i % 5) * 10,
        fat: 65,
        muscleGroupVolume: { chest: 2400 + i * 30, back: 3000 + i * 20, legs: 3600 + i * 44 },
      }))}
      units="metric"
    />
  ),
};
export const MenstrualPerformanceChart: Story = {
  render: (_args) => (
    <MenstrualPerformance
      allData={aggregate<CycleBandPoint>((date, i) => ({
        date,
        band: i % 28 < 5 ? 'period' : i % 28 > 23 ? 'before' : 'other',
        workoutScore: 65 + (i % 7) * 3,
        energyLevel: 4 + (i % 4),
        weight: 79 + (i % 3) * 0.3,
      }))}
    />
  ),
};
export const MoodCaloriesChart: Story = {
  render: (_args) => (
    <MoodCalories
      allData={aggregate<MoodCaloriesPoint>((date, i) => ({
        date,
        mood: mood(i),
        calories: 2100 + (i % 7) * 60,
      }))}
    />
  ),
};
export const MoodHistoryChart: Story = {
  render: (_args) => (
    <MoodHistory allData={aggregate<MoodPoint>((date, i) => ({ date, mood: mood(i) }))} />
  ),
};
export const MoodMacrosChart: Story = {
  render: (_args) => (
    <MoodMacros
      allData={aggregate<MoodMacrosPoint>((date, i) => ({
        date,
        mood: mood(i),
        protein: 135 + (i % 5) * 6,
        carbs: 220 + (i % 4) * 10,
        fat: 65 + (i % 3) * 3,
      }))}
    />
  ),
};
export const MoodVolumeChart: Story = {
  render: (_args) => (
    <MoodVolume
      allData={aggregate<MoodVolumePoint>((date, i) => ({
        date,
        mood: mood(i),
        volume: 3200 + (i % 7) * 180,
      }))}
      units="metric"
    />
  ),
};
export const MuscleLoadCard: Story = {
  render: (_args) => <MuscleLoad load={load} sets={sets} isLoading={false} />,
};
export const NutritionCharts: Story = {
  render: (_args) => (
    <Nutrition nutritionHistory={nutrients} weightHistory={weight} units="metric" />
  ),
};
export const ProgressChartSection: Story = {
  render: (_args) => (
    <Section title="Weekly training volume" subtitle="Tap a point to inspect a session">
      <LineChart
        formatValue={formatStoryValue}
        data={volume.map((p) => ({ x: p.date, y: p.volume }))}
        height={180}
        interactive
      />
    </Section>
  ),
};
export const ProgressDateFilter: Story = {
  render: function Render(_args) {
    const [preset, setPreset] = useState<DateRangePreset>('30D');
    const [applied, setApplied] = useState<{ startDate: Date; endDate: Date } | null>(null);
    const [weekly, setWeekly] = useState(false);
    const onPreset = fn();
    return (
      <DateFilter
        activePreset={preset}
        onPresetChange={(value) => {
          setPreset(value);
          onPreset(value);
        }}
        appliedRange={applied}
        onApplyCustomRange={(startDate, endDate) => {
          setApplied({ startDate, endDate });
          setPreset('custom');
        }}
        useWeeklyAverages={weekly}
        onToggleWeeklyAverages={setWeekly}
      />
    );
  },
};
export const ProgressEmptyPeriodNotice: Story = {
  render: (_args) => (
    <EmptyNotice sections={['bodyMetrics', 'nutrition', 'workouts']} onShowAll={fn()} />
  ),
};
export const ProgressInsightsSection: Story = {
  render: (_args) => (
    <Insights
      insights={{
        tdee: 2400,
        empiricalTdee: 2350,
        statisticalTdee: 2480,
        tdeeUsedEmpirical: true,
        avgWeight: 78.5,
        weightChangeWeekly: -0.3,
        avgFatPercent: 19.2,
        fatPercentChangeWeekly: -0.2,
        leanBodyMassChange: 0.1,
        fatMassChange: -0.4,
        weightTrend: 'down',
        eatingPhase: 'cutting',
        targetWeights: { bf5: 65, bf10: 69, bf15: 73, bf20: 78 },
        averageIntake: {
          calories: 2000,
          protein: 140,
          carbs: 220,
          fat: 66,
          fiber: 28,
          dayCount: 35,
        },
      }}
    />
  ),
};
export const RecoveryTrainingChart: Story = {
  render: (_args) => (
    <Recovery
      allData={aggregate<RecoveryTrainingPoint>((date, i) => ({
        date,
        volume: 3000 + (i % 6) * 310,
        exhaustion: 3 + (i % 6),
        caloriesBurned: 320 + (i % 7) * 12,
      }))}
    />
  ),
};
export const StrengthLevelsCard: Story = { render: (_args) => <Strength /> };
export const VolumeCaloriesChart: Story = {
  render: (_args) => (
    <VolumeCalories
      allData={aggregate<CorrelationPoint>((date, i) => ({
        date,
        weeklyVolume: 15000 + i * 250,
        dailyCalories: 2100 + (i % 7) * 60,
      }))}
      units="metric"
    />
  ),
};
export const WeeklyMuscleSetsCard: Story = { render: (_args) => <WeeklySets load={load} /> };
export const WeightTrendChart: Story = {
  render: (_args) => (
    <WeightTrend weightHistory={weight} weightTrendHistory={trend} units="metric" />
  ),
};
export const WorkoutCharts: Story = {
  render: (_args) => (
    <Workout
      workoutVolumeHistory={volume}
      muscleGroupSets={[
        { muscleGroup: 'chest', sets: 12 },
        { muscleGroup: 'back', sets: 18 },
        { muscleGroup: 'legs', sets: 20 },
      ]}
    />
  ),
};
export const MoodHistoryEmpty: Story = {
  render: (_args) => <MoodHistory allData={{ daily: [], weekly: [], monthly: [] }} />,
};
