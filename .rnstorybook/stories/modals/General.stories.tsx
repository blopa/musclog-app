import type { Meta, StoryObj } from '@storybook/react-native';
import { CalendarDays, CheckCircle, Dumbbell, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { GenericEditModal } from '@/components/modals/GenericEditModal';
import { GoalCreationMethodModal } from '@/components/modals/GoalCreationMethodModal';
import { GoalOptionItem } from '@/components/modals/GoalOptionItem';
import { HeightPickerInput } from '@/components/modals/HeightPickerInput';
import { HeightPickerModal } from '@/components/modals/HeightPickerModal';
import { ModalScrollBody } from '@/components/modals/ModalScrollBody';
import { PickerFieldSurface } from '@/components/modals/PickerFieldSurface';
import { SelectModal } from '@/components/modals/SelectModal';
import { ThemePickerModal } from '@/components/modals/ThemePickerModal';
import { ThemePickerPreview } from '@/components/modals/ThemePickerPreview';
import { ThirdPartyNoticesModal } from '@/components/modals/ThirdPartyNoticesModal';
import { TimePickerInput } from '@/components/modals/TimePickerInput';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { Button } from '@/components/theme/Button';
import { useTheme } from '@/hooks/useTheme';

import { DAY, finishModal, finishModalAsync, modalStory } from './ModalStoryHost';

const meta = { title: 'Modals/General and pickers' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const FullScreen: Story = modalStory('full-screen modal', (close) => (
  <FullScreenModal
    visible
    onClose={close}
    title="Workout preferences"
    subtitle="Review your preferences"
    footer={<Button label="Done" onPress={close} />}
  >
    <View className="gap-3 px-4 py-6">
      {Array.from({ length: 14 }, (_, index) => (
        <Text key={index} className="text-text-primary">
          Preference {index + 1}: review your settings for this workout.
        </Text>
      ))}
    </View>
  </FullScreenModal>
));

export const GenericEdit: Story = modalStory('generic edit', (close) => (
  <GenericEditModal
    visible
    onClose={close}
    title="Edit preference"
    fields={[
      { key: 'name', label: 'Name', type: 'text', required: true },
      {
        key: 'category',
        label: 'Category',
        type: 'select',
        options: [
          { value: 'a', label: 'Option A' },
          { value: 'b', label: 'Option B' },
        ],
      },
      { key: 'amount', label: 'Amount', type: 'number', required: true },
      { key: 'active', label: 'Active', type: 'boolean' },
    ]}
    initialValues={{ name: 'Training', category: 'a', amount: 100, active: true }}
    onSave={finishModalAsync(close, 'Save preference')}
  />
));

export const GoalCreationMethod: Story = modalStory('goal creation method', (close) => (
  <GoalCreationMethodModal
    visible
    onClose={close}
    onSelectManual={finishModal(close, 'Select manual goal')}
    onSelectGuided={finishModal(close, 'Select guided goal')}
    onSelectAutoCalculate={finishModal(close, 'Select automatic goal')}
  />
));

export const GoalCreationNeedsBodyData: Story = modalStory(
  'goal creation without body data',
  (close) => (
    <GoalCreationMethodModal
      visible
      needsBodyData
      onClose={close}
      onSelectManual={finishModal(close, 'Select manual goal')}
      onSelectGuided={finishModal(close, 'Select guided goal')}
      onSelectAutoCalculate={finishModal(close, 'Select automatic goal')}
    />
  )
);

function GoalOptionsExample() {
  const theme = useTheme();
  const [selected, setSelected] = useState('guided');
  return (
    <View className="gap-3">
      <GoalOptionItem
        icon={<CheckCircle color={theme.colors.accent.primary} size={24} />}
        title="Guided goal"
        description="Follow a plan based on your current habits."
        onPress={() => {
          action('Select guided goal')();
          setSelected('guided');
        }}
        isRecommended
        isSelected={selected === 'guided'}
      />
      <GoalOptionItem
        icon={<Dumbbell color={theme.colors.text.secondary} size={24} />}
        title="Manual goal"
        description="Choose calories and macros yourself."
        onPress={() => {
          action('Select manual goal')();
          setSelected('manual');
        }}
        isSelected={selected === 'manual'}
        index={1}
      />
      <GoalOptionItem
        icon={<Plus color={theme.colors.text.secondary} size={24} />}
        title="Automatic"
        description="Add body data to enable this option."
        onPress={action('Select automatic goal')}
        disabled
        index={2}
      />
    </View>
  );
}

export const GoalOption: Story = { render: (_args) => <GoalOptionsExample /> };

function HeightPickerExample() {
  const [height, setHeight] = useState(70);
  const [visible, setVisible] = useState(false);
  return (
    <View className="gap-4">
      <HeightPickerInput
        totalInches={height}
        label="Height"
        onPress={() => setVisible(true)}
        required
      />
      <HeightPickerInput
        totalInches={0}
        unset
        label="Unset height"
        onPress={() => setVisible(true)}
      />
      <HeightPickerInput
        totalInches={height}
        disabled
        label="Disabled height"
        onPress={action('Press disabled height')}
      />
      {visible ? (
        <HeightPickerModal
          visible
          totalInches={height}
          title="Choose height"
          onClose={() => setVisible(false)}
          onHeightSelect={(v: number) => {
            action('Select height')(v);
            setHeight(v);
            setVisible(false);
          }}
        />
      ) : null}
    </View>
  );
}

export const HeightField: Story = { render: (_args) => <HeightPickerExample /> };
export const HeightModal: Story = modalStory('height picker', (close) => (
  <HeightPickerModal
    visible
    totalInches={70}
    title="Choose height"
    onClose={close}
    onHeightSelect={finishModal(close, 'Select height')}
  />
));

export const ScrollBody: Story = {
  render: (_args) => (
    <View className="h-64 rounded-control border border-border-default p-3">
      <ModalScrollBody contentContainerStyle={{ gap: 12 }}>
        {Array.from({ length: 16 }, (_, i) => (
          <Text key={i} className="text-text-primary">
            Scroll content {i + 1}
          </Text>
        ))}
      </ModalScrollBody>
    </View>
  ),
};

export const PickerSurface: Story = {
  render: (_args) => (
    <View className="gap-4">
      <PickerFieldSurface
        onPress={action('Press date field')}
        disabled={false}
        embedded={false}
        isCompact={false}
      >
        <View className="flex-row items-center gap-2">
          <CalendarDays size={20} />
          <Text className="text-text-primary">20 December 2026</Text>
        </View>
      </PickerFieldSurface>
      <PickerFieldSurface
        onPress={action('Press compact date field')}
        disabled={false}
        embedded
        isCompact
        clear={{
          label: 'Clear',
          accessibilityLabel: 'Clear date',
          onPress: action('Clear date field'),
        }}
      >
        <Text className="text-text-primary">Compact embedded date</Text>
      </PickerFieldSurface>
      <PickerFieldSurface
        onPress={action('Press disabled field')}
        disabled
        embedded={false}
        isCompact={false}
      >
        <Text className="text-text-secondary">Disabled</Text>
      </PickerFieldSurface>
    </View>
  ),
};

function SelectionExample({ close }: { close: () => void }) {
  const [value, setValue] = useState('a');
  return (
    <SelectModal
      visible
      onClose={close}
      title="Select training goal"
      options={[
        { value: 'a', label: 'Build strength' },
        { value: 'b', label: 'General fitness' },
        { value: 'c', label: 'A longer endurance and conditioning goal' },
      ]}
      selectedValue={value}
      onSelect={(v: string) => {
        action('Select training goal')(v);
        setValue(v);
        close();
      }}
    />
  );
}

export const Selection: Story = modalStory('select modal', (close) => (
  <SelectionExample close={close} />
));

export const ThemePicker: Story = modalStory('theme picker', (close) => (
  <ThemePickerModal
    initial={{ preference: 'kinetic-retro', plated: null, background: null }}
    onClose={close}
    onApply={finishModalAsync(close, 'Apply theme')}
  />
));
export const ThemePreview: Story = {
  render: (_args) => (
    <View className="gap-3">
      <ThemePickerPreview themeId="kinetic-retro" isPlated hasBackground />
      <ThemePickerPreview themeId="kinetic-retro" isPlated={false} hasBackground={false} />
    </View>
  ),
};
export const ThirdPartyNotices: Story = modalStory('third-party notices', (close) => (
  <ThirdPartyNoticesModal visible onClose={close} />
));

function TimePickerExample() {
  const [time, setTime] = useState(DAY);
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-3">
      <TimePickerInput selectedTime={time} onPress={() => setOpen(true)} label="Time" />
      <TimePickerInput
        selectedTime={time}
        onPress={() => setOpen(true)}
        variant="compact"
        label="Compact"
        showClearButton
        onClear={action('Clear time')}
      />
      <TimePickerInput
        selectedTime={time}
        onPress={action('Press disabled time')}
        disabled
        label="Disabled"
      />
      {open ? (
        <TimePickerModal
          visible
          selectedTime={time}
          title="Choose a time"
          onClose={() => setOpen(false)}
          onTimeSelect={(v: Date) => {
            action('Select time')(v.toISOString());
            setTime(v);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

export const TimeField: Story = { render: (_args) => <TimePickerExample /> };
export const TimeModal: Story = modalStory('time picker', (close) => (
  <TimePickerModal
    visible
    title="Choose a time"
    selectedTime={DAY}
    onClose={close}
    onTimeSelect={finishModal(close, 'Select time')}
  />
));
