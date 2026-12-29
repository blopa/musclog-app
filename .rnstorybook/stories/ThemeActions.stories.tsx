import type { Meta, StoryObj } from '@storybook/react-native';
import {
  ArrowRight,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  MoreHorizontal,
  X,
} from 'lucide-react-native';
import { BackButton } from 'platework/src/components/BackButton';
import { Button } from 'platework/src/components/Button';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { FormFooter } from 'platework/src/components/FormFooter';
import { HeaderCreateButton } from 'platework/src/components/HeaderCreateButton';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListAddButton } from 'platework/src/components/ListAddButton';
import { MenuButton } from 'platework/src/components/MenuButton';
import { ActionButtonsArea } from 'platework/src/components/OptionsMultiSelector/ActionButtonsArea';
import { DeleteActionButton } from 'platework/src/components/OptionsMultiSelector/DeleteActionButton';
import { GroupActionButton } from 'platework/src/components/OptionsMultiSelector/GroupActionButton';
import { PickerButton } from 'platework/src/components/PickerButton';
import { PlatedOverflowMenuKey } from 'platework/src/components/PlatedOverflowMenuKey';
import { SkinButton } from 'platework/src/components/SkinButton';
import { TextButton } from 'platework/src/components/TextButton';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { ThemeScope } from '@/context/ThemeContext';
import { useTheme, useThemeId } from '@/hooks/useTheme';

const meta = { title: 'Theme/Actions and navigation' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Back: StoryObj<typeof BackButton> = {
  args: { accessibilityLabel: 'Go back', onPress: fn() },
  render: (args) => <BackButton {...args} />,
};

export const CreateHeaderAction: StoryObj<typeof HeaderCreateButton> = {
  args: { label: 'New workout', onPress: fn() },
  render: (args) => <HeaderCreateButton {...args} />,
};

export const MoreHeaderActions: StoryObj<typeof HeaderMenuButton> = {
  args: { accessibilityLabel: 'Workout options', onPress: fn() },
  render: (args) => <HeaderMenuButton {...args} />,
};

export const AddListItem: StoryObj<typeof ListAddButton> = {
  args: { label: 'Add an exercise', disabled: false, onPress: fn() },
  render: (args) => <ListAddButton {...args} />,
  argTypes: { disabled: { control: 'boolean' } },
};

export const AddListItemDisabled: Story = {
  render: (_args) => <ListAddButton label="Add another meal" disabled onPress={fn()} />,
};

export const MenuActions: Story = {
  render: (_args) => (
    <View style={{ flexDirection: 'row', gap: 20, alignItems: 'center' }}>
      <MenuButton size="sm" accessibilityLabel="Small overflow" onPress={fn()} />
      <MenuButton accessibilityLabel="Default overflow" onPress={fn()} />
      <MenuButton
        size="lg"
        icon={MoreHorizontal}
        accessibilityLabel="Large horizontal overflow"
        onPress={fn()}
      />
    </View>
  ),
};

function PickerExample() {
  const theme = useTheme();
  return (
    <PickerButton
      label="Monday, 23 December"
      icon={<Calendar size={20} color={theme.colors.text.primary} />}
      onPress={fn()}
    />
  );
}

export const CalendarPicker: Story = { render: (_args) => <PickerExample /> };

function ChevronExamples() {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
      {[ChevronLeft, ChevronUp, ChevronRight, ChevronDown].map((Icon, index) => (
        <ChevronIndicator key={index} icon={Icon} size={20} color={theme.colors.text.secondary} />
      ))}
      <ChevronIndicator icon={ChevronDown} compact size={16} color={theme.colors.text.secondary} />
    </View>
  );
}

export const Chevrons: Story = { render: (_args) => <ChevronExamples /> };

function IconBadges() {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconBadge
        icon={Dumbbell}
        backgroundColor={theme.colors.tint.primary10}
        color={theme.colors.accent.primary}
        tone="primary"
      />
      <IconBadge
        icon={CheckCircle}
        backgroundColor="#174d31"
        color="#9bffc1"
        size={48}
        iconSize={26}
        tone="cyan"
      />
    </View>
  );
}

export const BadgeIcons: Story = { render: (_args) => <IconBadges /> };

function OverflowKeys() {
  const themeId = useThemeId();
  return (
    <ThemeScope themeId={themeId} isPlated fill={false}>
      <View style={{ alignItems: 'flex-start', gap: 12 }}>
        <Text className="text-sm text-text-secondary">
          The overflow key is a plated-only primitive.
        </Text>
        <PlatedOverflowMenuKey accessibilityLabel="More actions" onPress={fn()} />
        <PlatedOverflowMenuKey
          icon={MoreHorizontal}
          accessibilityLabel="Horizontal menu"
          onPress={fn()}
        />
      </View>
    </ThemeScope>
  );
}

export const PlatedOverflowKey: Story = { render: (_args) => <OverflowKeys /> };

export const FooterAction: StoryObj<typeof FormFooter> = {
  args: { label: 'Save changes', loading: false, disabled: false, onPress: fn() },
  render: (args) => <FormFooter {...args} />,
  argTypes: { loading: { control: 'boolean' }, disabled: { control: 'boolean' } },
};

export const FooterLoading: Story = {
  render: (_args) => <FormFooter label="Saving workout" loading onPress={fn()} />,
};

export const InlineTextActions: Story = {
  render: (_args) => (
    <View style={{ gap: 8 }}>
      <TextButton
        label="Add another set"
        tone="accent"
        icon={ArrowRight}
        iconPosition="right"
        onPress={fn()}
      />
      <TextButton label="Delete exercise" tone="danger" icon={X} onPress={fn()} />
      <TextButton
        label="Read the full explanation"
        tone="muted"
        icon={ChevronRight}
        iconPosition="right"
        onPress={fn()}
      />
      <TextButton label="Unavailable" disabled onPress={fn()} />
    </View>
  ),
};

export const PlatedButton: StoryObj<typeof SkinButton> = {
  args: {
    label: 'Next',
    width: 'full',
    variant: 'accent',
    onPress: fn(),
    disabled: false,
    loading: false,
  },
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'accent',
        'secondary',
        'secondaryGradient',
        'outline',
        'discard',
        'gradientCta',
        'rose',
        'roseOutline',
      ],
    },
    disabled: { control: 'boolean' },
    loading: { control: 'boolean' },
  },
  render: (args) => <SkinButton {...args} icon={ArrowRight} />,
};

export const SelectedItemActions: StoryObj<typeof ActionButtonsArea> = {
  args: {
    canGroup: true,
    canDelete: true,
    allSelectedInSameGroup: false,
    selectedCount: 2,
    onGroupAction: fn(),
    onDelete: fn(),
  },
  render: (args) => <ActionButtonsArea {...args} />,
  argTypes: { selectedCount: { control: { type: 'number', min: 1, max: 10 } } },
};

export const GroupSelectedItems: StoryObj<typeof GroupActionButton> = {
  args: { allSelectedInSameGroup: false, onPress: fn() },
  render: (args) => <GroupActionButton {...args} />,
};

export const UngroupItems: Story = {
  render: (_args) => <GroupActionButton allSelectedInSameGroup onPress={fn()} />,
};

export const DeleteSelectedItems: StoryObj<typeof DeleteActionButton> = {
  args: { selectedCount: 3, onPress: fn() },
  render: (args) => <DeleteActionButton {...args} />,
};

const buttonVariants = [
  'accent',
  'secondary',
  'secondaryGradient',
  'outline',
  'discard',
  'gradientCta',
  'rose',
  'roseOutline',
] as const;
const buttonSizes = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

export const ButtonSizes: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      {buttonSizes.map((size) => (
        <Button
          key={size}
          label={`Size: ${size}`}
          variant="accent"
          size={size}
          width="full"
          onPress={fn()}
        />
      ))}
    </View>
  ),
};

export const AllButtonVariants: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      {buttonVariants.map((variant) => (
        <Button key={variant} label={variant} variant={variant} width="full" onPress={fn()} />
      ))}
    </View>
  ),
};

export const AllButtonVariantsWithIcons: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      {buttonVariants.map((variant) => (
        <Button
          key={variant}
          label={variant}
          variant={variant}
          size="md"
          icon={ArrowRight}
          width="full"
          onPress={fn()}
        />
      ))}
    </View>
  ),
};

export const AllButtonVariantsDisabled: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      {buttonVariants.map((variant) => (
        <Button
          key={variant}
          label={variant}
          variant={variant}
          size="md"
          width="full"
          disabled
          onPress={fn()}
        />
      ))}
    </View>
  ),
};

export const ButtonWidths: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      <Button label="Full width" width="full" onPress={fn()} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button label="Flex 1" width="flex-1" onPress={fn()} />
        <Button label="Flex 1" width="flex-1" variant="outline" onPress={fn()} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button label="Flex 2" width="flex-2" onPress={fn()} />
        <Button label="Flex 1" width="flex-1" variant="outline" onPress={fn()} />
      </View>
      <Button label="Auto width" width="auto" onPress={fn()} />
    </View>
  ),
};

function PressCount() {
  const [count, setCount] = useState(0);
  return (
    <View style={{ gap: 12 }}>
      <Text className="text-text-primary">Pressed {count} times</Text>
      <Button
        label="Click me"
        icon={ArrowRight}
        width="full"
        onPress={() => setCount((n) => n + 1)}
      />
    </View>
  );
}

export const InteractiveButton: Story = { render: (_args) => <PressCount /> };
