import type { Meta, StoryObj } from '@storybook/react-native';
import { Chip } from 'platework/src/components/Chip';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { StepperInput } from 'platework/src/components/StepperInput';
import { Switch } from 'platework/src/components/Switch';
import { TextInput } from 'platework/src/components/TextInput';
import { useState } from 'react';
import { View } from 'react-native';
import { fn } from 'storybook/test';

function FormExample({
  invalid = false,
  disabled = false,
}: {
  invalid?: boolean;
  disabled?: boolean;
}) {
  const [name, setName] = useState(invalid ? '' : 'Chicken and rice');
  const [portion, setPortion] = useState(150);
  const [mealType, setMealType] = useState('breakfast');
  const [selected, setSelected] = useState(true);

  return (
    <View style={{ gap: 14 }}>
      <SectionLabel required>Food name</SectionLabel>
      <TextInput
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Enter a meal name"
        editable={!disabled}
        error={invalid && !name ? 'Food name is required' : undefined}
        required
      />
      <StepperInput
        label="Portion size"
        value={portion}
        onIncrement={() => setPortion((n) => n + 10)}
        onDecrement={() => setPortion((n) => Math.max(0, n - 10))}
        onChangeValue={setPortion}
        unit="g"
        step={10}
        variant="portion"
      />
      <SegmentedControl
        options={[
          { label: 'Breakfast', value: 'breakfast' },
          { label: 'Lunch', value: 'lunch' },
        ]}
        value={mealType}
        onValueChange={setMealType}
        fullWidth
      />
      <Switch
        value={selected}
        onValueChange={setSelected}
        accessibilityLabel="Include fiber"
        disabled={disabled}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip
          label="Breakfast"
          selected={selected}
          role="checkbox"
          onPress={() => setSelected((value) => !value)}
        />
        <Chip label="Lunch" selected={!selected} role="radio" onPress={() => setSelected(false)} />
        <Chip label="Unavailable" disabled onPress={fn()} />
      </View>
    </View>
  );
}

const meta = {
  title: 'Theme/Form controls',
  component: FormExample,
  args: { invalid: false, disabled: false },
} satisfies Meta<typeof FormExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {};
export const Validation: Story = { args: { invalid: true } };
export const ReadOnlyFields: Story = { args: { disabled: true } };
