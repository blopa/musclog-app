import type { Meta, StoryObj } from '@storybook/react-native';
import { Calendar, Dumbbell, Settings, Utensils, X } from 'lucide-react-native';
import { Accordion } from 'platework/src/components/Accordion';
import { BigNumberInput } from 'platework/src/components/BigNumberInput';
import { CheckBoxIndicator, CheckRadioBox } from 'platework/src/components/CheckRadioBox';
import { FieldError } from 'platework/src/components/FieldError';
import NewNumericalInput from 'platework/src/components/NewNumericalInput';
import { NumericInput } from 'platework/src/components/NumericInput';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import { OptionsMultiSelector } from 'platework/src/components/OptionsMultiSelector/OptionsMultiSelector';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { OptionsSelector } from 'platework/src/components/OptionsSelector';
import { SecretInput } from 'platework/src/components/SecretInput';
import { Slider } from 'platework/src/components/Slider';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';
import { TextInput } from 'platework/src/components/TextInput';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { WeekdayPicker } from 'platework/src/components/WeekdayPicker';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { IconPicker } from '@/components/theme/IconPicker';
import { useTheme } from '@/hooks/useTheme';

const meta = { title: 'Theme/Fields and selectors' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function AccordionExample({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <Accordion
      title="Workout settings"
      icon={Dumbbell}
      count={3}
      isOpen={open}
      onToggle={() => setOpen((v) => !v)}
    >
      <View style={{ padding: 12, gap: 8 }}>
        <Text className="text-text-primary">Warm up</Text>
        <Text className="text-text-secondary">Rest for 90 seconds between sets.</Text>
      </View>
    </Accordion>
  );
}

export const AccordionClosed: Story = { render: (_args) => <AccordionExample /> };
export const AccordionOpen: Story = { render: (_args) => <AccordionExample initialOpen /> };

function CheckExample() {
  const [checked, setChecked] = useState(true);
  const [selection, setSelection] = useState('metric');
  return (
    <View style={{ gap: 12 }}>
      <CheckRadioBox
        label="Include fibre"
        description="Track dietary fibre in totals"
        value={checked}
        onValueChange={setChecked}
      />
      <CheckRadioBox
        label="Metric"
        description="Kilograms and centimetres"
        type="radio"
        value={selection === 'metric'}
        onValueChange={() => setSelection('metric')}
      />
      <CheckRadioBox
        label="Imperial"
        description="Pounds and inches"
        type="radio"
        value={selection === 'imperial'}
        onValueChange={() => setSelection('imperial')}
      />
    </View>
  );
}

export const CheckRadioBoxInteractive: Story = { render: (_args) => <CheckExample /> };
export const CheckIndicators: Story = {
  render: (_args) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
      <CheckBoxIndicator checked />
      <CheckBoxIndicator checked={false} />
      <CheckBoxIndicator checked type="radio" />
      <CheckBoxIndicator checked={false} type="radio" />
      <CheckBoxIndicator checked size="sm" accentFlat />
    </View>
  ),
};

export const ValidationMessage: StoryObj<typeof FieldError> = {
  args: { message: 'A weight between 0 and 500 kg is required.' },
  render: (args) => (
    <View style={{ gap: 8 }}>
      <TextInput label="Weight" value="" onChangeText={fn()} />
      <FieldError {...args} />
    </View>
  ),
};

function IconPickerExample() {
  const [icon, setIcon] = useState('restaurant');
  return <IconPicker label="Meal icon" value={icon} onSelect={setIcon} />;
}

export const SelectIcon: Story = { render: (_args) => <IconPickerExample /> };

function NumericalExample({ compact = false }: { compact?: boolean }) {
  const [value, setValue] = useState(8);
  return (
    <NewNumericalInput
      label="Repetitions"
      value={value}
      onChange={setValue}
      min={0}
      step={1}
      variant={compact ? 'compact' : 'default'}
    />
  );
}

export const NewNumerical: Story = { render: (_args) => <NumericalExample /> };
export const NewNumericalCompact: Story = { render: (_args) => <NumericalExample compact /> };

function NumericInputExample() {
  const [value, setValue] = useState('72.5');
  const step = (delta: number) =>
    setValue((old) => String(Math.max(0, (Number(old) || 0) + delta)));
  return (
    <NumericInput
      label="Weight"
      value={value}
      onChangeText={setValue}
      unit="kg"
      onIncrement={() => step(0.5)}
      onDecrement={() => step(-0.5)}
    />
  );
}

export const NumericInputField: Story = { render: (_args) => <NumericInputExample /> };

function NumericTextExample({
  invalid = false,
  editable = true,
}: {
  invalid?: boolean;
  editable?: boolean;
}) {
  const [value, setValue] = useState(invalid ? '' : '12.5');
  return (
    <View style={{ gap: 12 }}>
      <NumericTextField
        value={value}
        onChangeText={setValue}
        accessibilityLabel="Weight"
        placeholder="0.0"
        invalid={invalid}
        editable={editable}
        size="hero"
        surface
      />
      <NumericTextField
        value={value}
        onChangeText={setValue}
        accessibilityLabel="Weight cell"
        placeholder="—"
        size="cell"
        marked
      />
    </View>
  );
}

export const NumericTextFieldEditable: Story = { render: (_args) => <NumericTextExample /> };
export const NumericTextFieldInvalid: Story = { render: (_args) => <NumericTextExample invalid /> };
export const NumericTextFieldReadOnly: Story = {
  render: (_args) => <NumericTextExample editable={false} />,
};

function InlineStepperExample() {
  const [weight, setWeight] = useState(65.5);
  return (
    <StepperInlineInput
      label="Target weight"
      subtitle="Your next session"
      value={weight}
      unit="kg"
      icon={Dumbbell}
      step={0.5}
      onIncrement={() => setWeight((v) => v + 0.5)}
      onDecrement={() => setWeight((v) => Math.max(0, v - 0.5))}
      onChangeValue={setWeight}
    />
  );
}

export const InlineStepper: Story = { render: (_args) => <InlineStepperExample /> };

function SecretInputExample() {
  const [value, setValue] = useState('example-passcode');
  return (
    <SecretInput
      label="Backup passphrase"
      value={value}
      onChangeText={setValue}
      placeholder="Enter passphrase"
    />
  );
}

export const SecretField: Story = { render: (_args) => <SecretInputExample /> };

function SliderExample({ gradient = false }: { gradient?: boolean }) {
  const [value, setValue] = useState(6);
  return (
    <View style={{ gap: 12 }}>
      <Text className="font-semibold text-text-primary">Difficulty: {value}/10</Text>
      <Slider
        value={value}
        min={1}
        max={10}
        step={1}
        onChange={setValue}
        variant={gradient ? 'gradient' : 'solid'}
      />
    </View>
  );
}

export const SliderSolid: Story = { render: (_args) => <SliderExample /> };
export const SliderGradient: Story = { render: (_args) => <SliderExample gradient /> };

function ToggleInputExample() {
  const [notification, setNotification] = useState(true);
  const [notes, setNotes] = useState(false);
  return (
    <ToggleInput
      items={[
        {
          key: 'notifications',
          label: 'Enable notifications',
          subtitle: 'Receive daily fitness reminders',
          value: notification,
          onValueChange: setNotification,
        },
        {
          key: 'notes',
          label: 'Show training notes',
          icon: <Settings size={20} />,
          value: notes,
          onValueChange: setNotes,
        },
        {
          key: 'disabled',
          label: 'Disabled switch',
          value: false,
          onValueChange: fn(),
          disabled: true,
        },
      ]}
    />
  );
}

export const ToggleRows: Story = { render: (_args) => <ToggleInputExample /> };

function WeekdayPickerExample() {
  const [days, setDays] = useState([0, 2, 4]);
  return (
    <WeekdayPicker
      days={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']}
      selectedDays={days}
      onToggleDay={(index) =>
        setDays((old) => (old.includes(index) ? old.filter((d) => d !== index) : [...old, index]))
      }
    />
  );
}

export const TrainingDays: Story = { render: (_args) => <WeekdayPickerExample /> };

const options: SelectorOption<string>[] = [
  {
    id: 'squat',
    label: 'Squat',
    description: '3 sets × 8 reps',
    icon: Dumbbell,
    iconBgColor: '#21372c',
    iconColor: '#a1dbab',
  },
  {
    id: 'press',
    label: 'Overhead press',
    description: '3 sets × 10 reps',
    icon: Dumbbell,
    iconBgColor: '#39253d',
    iconColor: '#e5acf0',
    hasNotes: true,
  },
  {
    id: 'walk',
    label: 'Evening walk',
    description: '20 minutes',
    icon: Calendar,
    iconBgColor: '#32516b',
    iconColor: '#a6d9fc',
  },
];

function OptionsMultiExample({ editable = false }: { editable?: boolean }) {
  const [items, setItems] = useState(options);
  const [selectedIds, setSelectedIds] = useState<string[]>(['squat']);
  return (
    <OptionsMultiSelector
      title="Exercises"
      options={items}
      selectedIds={selectedIds}
      onChange={setSelectedIds}
      isEditable={editable}
      onOrderChange={setItems}
      onDelete={(ids) => {
        setItems((old) => old.filter((item) => !ids.includes(item.id)));
        setSelectedIds([]);
      }}
    />
  );
}

export const MultiSelect: Story = { render: (_args) => <OptionsMultiExample /> };
export const MultiSelectEditable: Story = { render: (_args) => <OptionsMultiExample editable /> };

// The top-level selectors are part of the existing in-app input QA screen.
function SingleSelectorExample() {
  const [id, setId] = useState('press');
  return (
    <OptionsSelector
      title="Choose one exercise"
      options={options}
      selectedId={id}
      onSelect={setId}
    />
  );
}

export const SingleSelect: Story = { render: (_args) => <SingleSelectorExample /> };

function MacroFieldsExample() {
  const theme = useTheme();
  const [protein, setProtein] = useState('160');
  const [carbs, setCarbs] = useState('240');
  const [fat, setFat] = useState('70');
  const unit = <Text style={{ color: theme.colors.text.secondary }}>g</Text>;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <BigNumberInput
          label="Protein"
          value={protein}
          onChange={setProtein}
          topRightElement={unit}
          variant="success"
          size="half"
        />
        <BigNumberInput
          label="Carbs"
          value={carbs}
          onChange={setCarbs}
          topRightElement={unit}
          variant="warning"
          size="half"
        />
      </View>
      <BigNumberInput
        label="Fat"
        value={fat}
        onChange={setFat}
        topRightElement={unit}
        variant="error"
        size="full"
      />
    </View>
  );
}

export const MacroFields: Story = { render: (_args) => <MacroFieldsExample /> };

function AdditionalInputExamples() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('alex@example.invalid');
  const theme = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <TextInput
        label="Name (Mandatory)"
        value={name}
        onChangeText={setName}
        placeholder="Enter your name"
        required
      />
      <TextInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <TextInput
        label="Meal name"
        value={name}
        onChangeText={setName}
        icon={<Utensils size={20} color={theme.colors.text.tertiary} />}
        action={{ icon: X, accessibilityLabel: 'Clear name', onPress: () => setName('') }}
      />
    </View>
  );
}

export const TextInputLeadingAndTrailing: Story = {
  render: (_args) => <AdditionalInputExamples />,
};
