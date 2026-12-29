import type { Meta, StoryObj } from '@storybook/react-native';
import { Button } from 'platework/src/components/Button';
import { type ReactNode, useState } from 'react';
import { fn } from 'storybook/test';

import {
  cycleConfig,
  cycleLogs,
  CyclePreviewProvider,
  cycleToday,
  useMenstrualCycle,
} from '@/.rnstorybook/fixtures/trainingCycle';
import { AppointmentSummarySheet as Appointment } from '@/components/cycle/AppointmentSummarySheet';
import { ContextFields as Fields } from '@/components/cycle/ContextFields';
import { ContextTimeline as ContextHistory } from '@/components/cycle/ContextTimeline';
import { CycleCalendar as Calendar } from '@/components/cycle/CycleCalendar';
import { CycleCareCard as Care } from '@/components/cycle/CycleCareCard';
import { CycleComparison as Comparison } from '@/components/cycle/CycleComparison';
import { CycleDaySheet as DaySheet } from '@/components/cycle/CycleDaySheet';
import { CycleDiaryPresets as DiaryPresets } from '@/components/cycle/CycleDiaryPresets';
import { CycleGoals as Goals } from '@/components/cycle/CycleGoals';
import { CycleHealthSettings as HealthSettings } from '@/components/cycle/CycleHealthSettings';
import { CycleImportMapping as ImportMapping } from '@/components/cycle/CycleImportMapping';
import { CycleInsightsCard as Insights } from '@/components/cycle/CycleInsightsCard';
import { CycleObservationInputs as Observations } from '@/components/cycle/CycleObservationInputs';
import { CyclePreferences as Preferences } from '@/components/cycle/CyclePreferences';
import { CycleReminderSettings as ReminderSettings } from '@/components/cycle/CycleReminderSettings';
import { CycleSharingSettings as SharingSettings } from '@/components/cycle/CycleSharingSettings';
import { CycleTrackingModeSettings as TrackingSettings } from '@/components/cycle/CycleTrackingModeSettings';
import { CycleTrendChart as TrendChart } from '@/components/cycle/CycleTrendChart';
import { CycleTrends as Trends } from '@/components/cycle/CycleTrends';
import { DayLogSummary as LogSummary } from '@/components/cycle/DayLogSummary';
import { PeriodEndChoice as EndChoiceEditor } from '@/components/cycle/PeriodEndChoice';
import { PeriodHistoryList as History } from '@/components/cycle/PeriodHistoryList';
import { PinSuggestionCard as Suggestion } from '@/components/cycle/PinSuggestionCard';
import { PredictionCard as Prediction } from '@/components/cycle/PredictionCard';
import { PredictionDetailsSheet as PredictionDetails } from '@/components/cycle/PredictionDetailsSheet';
import { QuickLogRow as QuickLog } from '@/components/cycle/QuickLogRow';
import { ReminderExplainerSheet as ReminderExplainer } from '@/components/cycle/ReminderExplainerSheet';
import { addCalendarDays } from '@/utils/cycle/dates';
import type { ObservationDraft } from '@/utils/cycle/observationDraft';
import type { EndChoice } from '@/utils/cycle/periodEnd';
import type { ContraceptionMethod, CycleGoal, CycleLifeStage } from '@/utils/cycle/types';

const meta = { title: 'Cycle tracking/Components' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
const activity = fn();
function Fixture({ children }: { children: ReactNode }) {
  return <CyclePreviewProvider>{children}</CyclePreviewProvider>;
}

function Sheet({
  label,
  render,
}: {
  label: string;
  render: (visible: boolean, close: () => void) => ReactNode;
}) {
  const [visible, setVisible] = useState(true);
  return (
    <>
      <Button label={label} onPress={() => setVisible(true)} />
      {render(visible, () => setVisible(false))}
    </>
  );
}

function CalendarFixture() {
  const [selected, setSelected] = useState(cycleToday);
  const { periods, dayLogs, timeline } = useMenstrualCycle();
  return (
    <Calendar
      periods={periods}
      dayLogs={dayLogs}
      timeline={timeline}
      today={cycleToday}
      selectedDay={selected}
      onSelectDay={setSelected}
      showFertile
    />
  );
}

export const AppointmentSummarySheet: Story = {
  render: (_args) => (
    <Fixture>
      <Sheet
        label="Open summary"
        render={(visible, onClose) => <Appointment visible={visible} onClose={onClose} />}
      />
    </Fixture>
  ),
};
export const ContextFields: Story = {
  render: function Render(_args) {
    const [lifeStage, changeStage] = useState<CycleLifeStage>('regular');
    const [method, changeMethod] = useState<ContraceptionMethod>('none');
    return (
      <Fields
        lifeStage={lifeStage}
        contraception={method}
        onLifeStageChange={changeStage}
        onContraceptionChange={changeMethod}
      />
    );
  },
};
export const ContextTimeline: Story = {
  render: function Render(_args) {
    const { contexts } = useMenstrualCycle();
    return <ContextHistory contexts={contexts} onEdit={activity} />;
  },
};
export const CycleCalendar: Story = {
  render: (_args) => (
    <Fixture>
      <CalendarFixture />
    </Fixture>
  ),
};
export const CycleCareCard: Story = {
  render: (_args) => (
    <Fixture>
      <Care day={cycleLogs[cycleLogs.length - 3].date} onAppointment={activity} />
    </Fixture>
  ),
};
export const CycleComparison: Story = {
  render: (_args) => (
    <Fixture>
      <Comparison onSelectDay={activity} />
    </Fixture>
  ),
};
export const CycleDaySheet: Story = {
  render: (_args) => (
    <Fixture>
      <Sheet
        label="Open day log"
        render={(visible, onClose) => (
          <DaySheet
            visible={visible}
            onClose={onClose}
            day={cycleLogs[cycleLogs.length - 3].date}
          />
        )}
      />
    </Fixture>
  ),
};
export const CycleDiaryPresets: Story = {
  render: (_args) => (
    <Fixture>
      <DiaryPresets />
    </Fixture>
  ),
};
export const CycleGoals: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState<CycleGoal[]>(['timing', 'symptoms']);
    return <Goals value={value} onChange={setValue} />;
  },
};
export const CycleHealthSettings: Story = {
  render: (_args) => (
    <Fixture>
      <HealthSettings />
    </Fixture>
  ),
};
export const CycleImportMapping: Story = {
  render: (_args) => (
    <ImportMapping
      text={'date,bleeding,notes\n2026-10-10,medium,Demo\n2026-10-11,light,Feeling better'}
      onPrepared={activity}
      onCancel={activity}
    />
  ),
};
export const CycleInsightsCard: Story = {
  render: (_args) => (
    <Fixture>
      <Insights />
    </Fixture>
  ),
};
export const CycleObservationInputs: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState<ObservationDraft>({
      sleepHours: '7.5',
      temperatureC: '36.7',
      medication: 'Ibuprofen',
      'custom:focus': '8',
    });
    return <Observations config={cycleConfig} value={value} onChange={setValue} />;
  },
};
export const CyclePreferences: Story = {
  render: (_args) => (
    <Fixture>
      <Preferences />
    </Fixture>
  ),
};
export const CycleReminderSettings: Story = {
  render: (_args) => (
    <Fixture>
      <ReminderSettings />
    </Fixture>
  ),
};
export const CycleSharingSettings: Story = {
  render: (_args) => (
    <Fixture>
      <SharingSettings />
    </Fixture>
  ),
};
export const CycleTrackingModeSettings: Story = {
  render: (_args) => (
    <Fixture>
      <TrackingSettings onClose={activity} />
    </Fixture>
  ),
};
export const CycleTrendChart: Story = {
  render: (_args) => (
    <TrendChart
      label="Pain over time"
      points={Array.from({ length: 12 }, (_, i) => ({
        date: addCalendarDays(cycleToday, i - 12),
        value: (i % 4) + 1,
      }))}
    />
  ),
};
export const CycleTrends: Story = {
  render: (_args) => (
    <Fixture>
      <Trends onSelectDay={activity} />
    </Fixture>
  ),
};
export const DayLogSummary: Story = {
  render: (_args) => (
    <LogSummary log={cycleLogs[cycleLogs.length - 3]} onEdit={activity} mood={2} />
  ),
};
export const DayLogSummaryEmpty: Story = {
  render: (_args) => <LogSummary log={undefined} onEdit={activity} />,
};
export const PeriodEndChoice: Story = {
  render: function Render(_args) {
    const startDate = addCalendarDays(cycleToday, -5);
    const [value, setValue] = useState<EndChoice>({
      kind: 'logged',
      date: addCalendarDays(startDate, 4),
    });
    return (
      <EndChoiceEditor
        value={value}
        onChange={setValue}
        usualDuration={5}
        startDate={startDate}
        allowOpen
        onPickDate={activity}
      />
    );
  },
};
function PeriodHistoryFixture() {
  const { periods, history } = useMenstrualCycle();
  return <History periods={periods} history={history} onEdit={activity} onLogPast={activity} />;
}

export const PeriodHistoryList: Story = {
  render: (_args) => (
    <Fixture>
      <PeriodHistoryFixture />
    </Fixture>
  ),
};
export const PeriodHistoryListEmpty: Story = {
  render: (_args) => <History periods={[]} history={[]} onEdit={activity} onLogPast={activity} />,
};
export const PinSuggestionCard: Story = {
  render: (_args) => (
    <Fixture>
      <Suggestion />
    </Fixture>
  ),
};
export const PredictionCard: Story = {
  render: (_args) => (
    <Fixture>
      <Prediction onOpenDetails={activity} />
    </Fixture>
  ),
};
export const PredictionDetailsSheet: Story = {
  render: (_args) => (
    <Fixture>
      <Sheet
        label="Open prediction details"
        render={(visible, onClose) => <PredictionDetails visible={visible} onClose={onClose} />}
      />
    </Fixture>
  ),
};
export const QuickLogRow: Story = {
  render: (_args) => (
    <Fixture>
      <QuickLog day={cycleToday} />
    </Fixture>
  ),
};
export const ReminderExplainerSheet: Story = {
  render: (_args) => (
    <Fixture>
      <Sheet
        label="Explain reminder"
        render={(visible, onClose) => (
          <ReminderExplainer
            kind={visible ? 'period-start' : null}
            onClose={onClose}
            onChangeReminders={activity}
          />
        )}
      />
    </Fixture>
  ),
};
