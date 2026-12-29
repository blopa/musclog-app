import type { Meta, StoryObj } from '@storybook/react-native';
import { GenericCard } from 'platework/src/components/GenericCard';

import { PhaseWheel } from '@/components/PhaseWheel';
import { WorkoutSetTable } from '@/components/WorkoutHistorySetRow';

const meta = { title: 'Training and cycle/Readouts' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const WorkoutSets: Story = {
  render: (_args) => (
    <GenericCard>
      <WorkoutSetTable
        weightUnitSuffix="kg"
        sets={[
          { setNumber: 1, weight: 20, reps: 12, partials: 0, isWarmup: true },
          { setNumber: 2, weight: 50, reps: 8, partials: 0, isCurrent: true },
          { setNumber: 3, weight: 50, reps: 6, partials: 2, setNote: 'Last set felt hard' },
          { setNumber: 4, weight: 50, reps: 8, partials: 0, isSkipped: true },
        ]}
      />
    </GenericCard>
  ),
};

export const CycleTimeline: Story = {
  render: (_args) => (
    <PhaseWheel
      currentPhase="follicular"
      cycleDay={8}
      totalDays={28}
      segments={[
        { key: 'menstrual', startDay: 1, length: 5 },
        { key: 'follicular', startDay: 6, length: 8 },
        { key: 'ovulatory', startDay: 14, length: 2 },
        { key: 'luteal', startDay: 16, length: 13 },
      ]}
    />
  ),
};

export const CycleUnknown: Story = {
  render: (_args) => <PhaseWheel currentPhase={null} cycleDay={1} totalDays={28} segments={null} />,
};
