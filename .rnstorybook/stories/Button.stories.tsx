import type { Meta, StoryObj } from '@storybook/react-native';
import { Plus } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { View } from 'react-native';
import { fn } from 'storybook/test';

const meta = {
  title: 'Theme/Button',
  component: Button,
  args: { label: 'Save changes', onPress: fn(), variant: 'accent', width: 'full', size: 'lg' },
  argTypes: {
    variant: {
      control: 'select',
      options: ['accent', 'secondary', 'outline', 'discard', 'gradientCta', 'rose', 'roseOutline'],
    },
    size: { control: 'select', options: ['xs', 'sm', 'md', 'lg', 'xl'] },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Disabled: Story = { args: { disabled: true } };
export const Loading: Story = { args: { loading: true } };
export const LongLabel: Story = {
  args: { label: 'Create a new meal from these selected ingredients' },
};
export const Variants: Story = {
  render: (args) => (
    <View style={{ gap: 12 }}>
      <Button {...args} label="Create meal" icon={Plus} />
      <Button {...args} variant="secondary" label="Secondary" />
      <Button {...args} variant="outline" label="Cancel" />
      <Button {...args} variant="discard" label="Discard" />
      <Button {...args} variant="rose" label="Delete" />
    </View>
  ),
};
