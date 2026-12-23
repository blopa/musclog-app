import type { Meta, StoryObj } from '@storybook/react-native';
import { Dumbbell, Utensils } from 'lucide-react-native';

import { ActivityDayGrid as DayGrid } from '@/components/charts/ActivityDayGrid';
import { ActivityHeatmap as Heatmap } from '@/components/charts/ActivityHeatmap';
import { ActivityHeatmapStrip as HeatmapStrip } from '@/components/charts/ActivityHeatmapStrip';
import { ActivityRingsChart as Rings } from '@/components/charts/ActivityRingsChart';
import { AreaChart as Area } from '@/components/charts/AreaChart';
import { BarChart as Bar } from '@/components/charts/BarChart';
import { BarLineChart as BarLine } from '@/components/charts/BarLineChart';
import { CycleTrackingChart as Cycle } from '@/components/charts/CycleTrackingChart';
import { LineChart as Line } from '@/components/charts/LineChart';
import { MultipleLinesChart as MultipleLines } from '@/components/charts/MultipleLinesChart';
import { SpiderChart as Spider } from '@/components/charts/SpiderChart';
import { StackedBarChart as Stacked } from '@/components/charts/StackedBarChart';
import { StackedBarLineChart as StackedLine } from '@/components/charts/StackedBarLineChart';
import { TrainingConsistencyChart as Consistency } from '@/components/charts/TrainingConsistencyChart';
import { useTheme } from '@/hooks/useTheme';
import type { ActivityHeatmapDay } from '@/utils/activityHeatmap';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

const meta = { title: 'Charts/Chart gallery' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const values = [20, 35, 28, 45, 38, 52, 48, 65, 58];
const samples = values.map((y, x) => ({ x, y }));
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const week = [45, 62, 38, 71, 54, 83, 16].map((y, x) => ({ x, y }));
const axis = getXAxisLabels(week, (x) => weekdays[x]);
const today = new Date(2026, 10, 22);
const days: ActivityHeatmapDay[] = Array.from({ length: 84 }, (_, i) => ({
  date: formatLocalCalendarDayIso(new Date(2026, 10, 22 - i)),
  value: i % 6 === 0 || i % 7 === 0 ? 0 : (i % 4) + 1,
}));
const stack = week.map(({ x, y }) => ({
  x,
  segments: [Math.round(y * 0.4), Math.round(y * 0.3), Math.round(y * 0.2)] as [
    number,
    number,
    number,
  ],
}));
const describeSets = (n: number) => `${n} sets`;

export const ActivityDayGrid: Story = {
  render: (_args) => (
    <DayGrid
      title="Last 28 days"
      days={days}
      endDate={today}
      dayCount={28}
      columns={7}
      maxValue={4}
      describeValue={describeSets}
    />
  ),
};

export const ActivityHeatmap: Story = {
  render: (_args) => (
    <Heatmap
      title="Workout consistency"
      subtitle="12 weeks of training"
      days={days}
      endDate={today}
      weeks={12}
      weekStartsOn={1}
      maxValue={4}
      legend={{ less: 'Less', more: 'More' }}
    />
  ),
};

export const ActivityHeatmapStrip: Story = {
  render: (_args) => (
    <HeatmapStrip
      title="Daily activity"
      endDate={today}
      dayCount={14}
      rows={[
        {
          key: 'workouts',
          label: 'Workout',
          icon: Dumbbell,
          days,
          maxValue: 4,
          describeValue: describeSets,
        },
        {
          key: 'nutrition',
          label: 'Nutrition',
          icon: Utensils,
          days: days.map((day, i) => ({ ...day, value: i % 3 === 0 ? 0 : 1 })),
          maxValue: 1,
          describeValue: (n) => (n ? 'Logged' : 'Not logged'),
        },
      ]}
    />
  ),
};

export const ActivityRingsChart: Story = {
  render: function Render(_args) {
    const { colors } = useTheme();
    return (
      <Rings
        title="Daily goals"
        centerValue="82"
        centerLabel="Score"
        rings={[
          { progress: 0.82, color: colors.accent.primary, label: 'Move', value: '82%' },
          { progress: 0.66, color: colors.accent.tertiary, label: 'Steps', value: '66%' },
          { progress: 0.45, color: colors.status.purple, label: 'Rest', value: '45%' },
        ]}
      />
    );
  },
};

export const AreaChart: Story = {
  render: function Render(_args) {
    const { colors } = useTheme();
    return (
      <Area
        title="Training load"
        data={week.map(({ x, y }) => ({ x, active: y, resting: Math.round(y * 0.6) }))}
        series={[
          { key: 'active', label: 'Active', color: colors.accent.primary },
          { key: 'resting', label: 'Resting', color: colors.status.purple },
        ]}
        xAxisLabels={axis}
        interactive
      />
    );
  },
};
export const BarChart: Story = {
  render: (_args) => (
    <Bar
      data={week}
      height={220}
      xAxisLabels={axis}
      interactive
      showGridLines
      tooltipFormatter={(p) => `${p.y} reps`}
    />
  ),
};
export const BarChartEmpty: Story = {
  render: (_args) => <Bar data={[]} height={160} />,
};
export const BarLineChart: Story = {
  render: (_args) => (
    <BarLine
      title="Steps and heart rate"
      data={week.map(({ x, y }) => ({ x, steps: y * 130, heartRate: 64 + Math.round(y * 0.5) }))}
      xAxisLabels={axis}
      interactive
    />
  ),
};
export const CycleTrackingChart: Story = {
  render: function Render(_args) {
    const { colors } = useTheme();
    return (
      <Cycle
        title="Cycle tracking"
        phaseLabel="Follicular phase • day 12"
        todayPosition={0.42}
        badge={{ title: 'Estimated window', value: 'Approaching' }}
        segments={[
          { width: 0.2, color: colors.status.purple, label: 'Menstrual' },
          { width: 0.3, color: colors.accent.primary, label: 'Follicular' },
          { width: 0.15, color: colors.status.warning, label: 'Ovulatory' },
          { width: 0.35, color: colors.accent.tertiary, label: 'Luteal' },
        ]}
      />
    );
  },
};
export const LineChart: Story = {
  render: (_args) => (
    <Line data={samples} height={230} showGridLines interactive showLastPoint lineWidth={3} />
  ),
};
export const LineChartSparse: Story = {
  render: (_args) => <Line data={[{ x: 0, y: 40 }]} height={160} showLastPoint />,
};
export const MultipleLinesChart: Story = {
  render: function Render(_args) {
    const { colors } = useTheme();
    return (
      <MultipleLines
        title="Actual versus target"
        data={week.map(({ x, y }) => ({ x, actual: y, target: 65 }))}
        series={[
          { key: 'actual', label: 'Actual', color: colors.accent.primary },
          { key: 'target', label: 'Target', color: colors.status.purple, dashed: true },
        ]}
        xAxisLabels={axis}
        interactive
        callouts={[{ seriesKey: 'actual', pointIndex: 5, label: 'Best' }]}
      />
    );
  },
};
export const SpiderChart: Story = {
  render: (_args) => (
    <Spider
      title="Muscle balance"
      axes={['Chest', 'Back', 'Legs', 'Core', 'Arms']}
      values={[80, 65, 90, 45, 75]}
      centerScore={71}
      centerScoreLabel="Balance"
    />
  ),
};
export const StackedBarChart: Story = {
  render: (_args) => <Stacked data={stack} xAxisLabels={axis} showTotalLabels interactive />,
};
export const StackedBarLineChart: Story = {
  render: (_args) => (
    <StackedLine
      title="Sets and effort"
      barSeriesLabel="Sets"
      lineSeriesLabel="Effort"
      data={stack.map((day) => ({ ...day, lineValue: 65 + day.x * 6 }))}
      xAxisLabels={axis}
      interactive
    />
  ),
};
export const TrainingConsistencyChart: Story = {
  render: (_args) => (
    <Consistency
      title="Training consistency"
      subtitle="Last 12 weeks"
      percentage={78}
      data={Array.from({ length: 84 }, (_, i) => i % 5)}
    />
  ),
};
