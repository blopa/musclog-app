import type { Meta, StoryObj } from '@storybook/react-native';
import { Halftone } from 'platework/src/skin/decor/Halftone';
import { Sparks } from 'platework/src/skin/decor/Sparks';
import { Squiggle } from 'platework/src/skin/decor/Squiggle';
import { Stairs } from 'platework/src/skin/decor/Stairs';
import { Triangle } from 'platework/src/skin/decor/Triangle';
import { View } from 'react-native';

const meta = { title: 'Skin/Decorative shapes' } satisfies Meta;
export default meta;

export const Dots: StoryObj<typeof Halftone> = {
  args: { color: '#b7f04a', columns: 8, rows: 4, gap: 10, maxRadius: 4, minRadius: 1 },
  render: (args) => (
    <View style={{ alignItems: 'flex-start' }}>
      <Halftone {...args} />
    </View>
  ),
};
export const Spark: StoryObj<typeof Sparks> = {
  args: { color: '#f5ae45', outline: '#161616', size: 60, thickness: 4 },
  render: (args) => (
    <View style={{ alignItems: 'flex-start' }}>
      <Sparks {...args} />
    </View>
  ),
};
export const Wave: StoryObj<typeof Squiggle> = {
  args: {
    color: '#f5dd65',
    outline: '#161616',
    width: 140,
    height: 45,
    thickness: 5,
    outlineWidth: 2,
  },
  render: (args) => <Squiggle {...args} />,
};
export const Steps: StoryObj<typeof Stairs> = {
  args: { color: '#bb95f7', outline: '#161616', steps: 4, step: 18, thickness: 4, outlineWidth: 2 },
  render: (args) => <Stairs {...args} />,
};
export const RotatedTriangle: StoryObj<typeof Triangle> = {
  args: { color: '#ff9247', outline: '#161616', size: 75, outlineWidth: 2, rotate: -12 },
  render: (args) => <Triangle {...args} />,
};
