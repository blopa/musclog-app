import type { Meta, StoryObj } from '@storybook/react-native';
import { Button } from 'platework/src/components/Button';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import { ThemeTransitionHost } from 'platework/src/transition/ThemeTransitionHost';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { fn } from 'storybook/test';

import { Modal } from '@/components/theme/Modal';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SkipExitingOnClose } from '@/components/theme/SkipExitingOnClose';

const meta = { title: 'Theme/Layouts and overlays' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function ModalExample({ transparent = false }: { transparent?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <View>
      <Button
        label={transparent ? 'Open transparent modal' : 'Open modal'}
        onPress={() => setVisible(true)}
      />
      <Modal
        visible={visible}
        transparent={transparent}
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            padding: 20,
            backgroundColor: transparent ? '#0009' : undefined,
          }}
        >
          <View className="gap-4 rounded-control bg-bg-card p-5">
            <Text className="text-lg font-semibold text-text-primary">Modal surface</Text>
            <Text className="text-text-secondary">
              This uses the actual app modal, including native dismissal behavior.
            </Text>
            <Button label="Close" onPress={() => setVisible(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export const FullModal: Story = { render: (_args) => <ModalExample /> };
export const TransparentModal: Story = { render: (_args) => <ModalExample transparent /> };

export const Header: Story = {
  render: (_args) => (
    <ScreenHeader
      title="Workout history"
      subtitle="Your completed sessions"
      actions={<HeaderMenuButton onPress={fn()} />}
    />
  ),
};
export const HeaderRootTab: Story = {
  render: (_args) => (
    <ScreenHeader
      destination="food"
      title="Food"
      subtitle="Today's diary"
      actions={<HeaderMenuButton onPress={fn()} />}
    />
  ),
};
export const HeaderLongTitle: Story = {
  render: (_args) => (
    <ScreenHeader
      title="An unusually long workout description for a narrow screen"
      subtitle="Strength training"
      actions={<HeaderMenuButton onPress={fn()} />}
    />
  ),
};
export const HeaderCentered: Story = {
  render: (_args) => (
    <ScreenHeader
      title="23 December"
      center={<Text className="text-center font-semibold text-text-primary">23 December</Text>}
      actions={<HeaderMenuButton onPress={fn()} />}
    />
  ),
};

function SkipExitDemo() {
  const [show, setShow] = useState(true);
  return (
    <View style={{ gap: 12 }}>
      <Button
        label={show ? 'Remove animated ancestor' : 'Restore animated ancestor'}
        onPress={() => setShow((v) => !v)}
      />
      {show ? (
        <SkipExitingOnClose>
          <Animated.View exiting={FadeOut.duration(650)} className="rounded-control bg-bg-card p-5">
            <Text className="text-text-primary">
              Removing this wrapper skips the exit animation of its descendant.
            </Text>
          </Animated.View>
        </SkipExitingOnClose>
      ) : (
        <Text className="text-text-secondary">Animated ancestor removed.</Text>
      )}
    </View>
  );
}

export const SkipExitAnimation: Story = { render: (_args) => <SkipExitDemo /> };

export const ThemeTransition: Story = {
  render: (_args) => (
    <ThemeTransitionHost>
      <View className="rounded-card bg-bg-card p-4" style={{ minHeight: 140 }}>
        <Text className="text-lg font-semibold text-text-primary">Theme transition host</Text>
        <Text className="text-text-secondary">
          Use the global theme control to change the theme around this native transition host.
        </Text>
        <Pressable onPress={fn()} className="mt-4">
          <Text className="text-accent-primary">Interactive child</Text>
        </Pressable>
      </View>
    </ThemeTransitionHost>
  ),
};
