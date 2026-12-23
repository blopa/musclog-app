import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { action } from 'storybook/actions';

import { Button } from '@/components/theme/Button';

type ModalRenderer = (dismiss: () => void) => ReactNode;

function ModalAHost({ label, renderModal }: { label: string; renderModal: ModalRenderer }) {
  const [visible, setVisible] = useState(true);
  const close = () => {
    action(label + ': closed')();
    setVisible(false);
  };

  return (
    <View className="gap-3">
      <Button
        label={'Open ' + label}
        onPress={() => {
          action(label + ': opened')();
          setVisible(true);
        }}
      />
      {visible ? renderModal(close) : null}
    </View>
  );
}

export function modalAStory(label: string, renderModal: ModalRenderer) {
  return {
    render: (_args: Record<string, unknown>) => (
      <ModalAHost label={label} renderModal={renderModal} />
    ),
  };
}

export function finishModalA(close: () => void, label: string) {
  return (...args: unknown[]) => {
    action(label)(...args);
    close();
  };
}

export function finishModalAAsync(close: () => void, label: string) {
  return async (...args: unknown[]) => {
    action(label)(...args);
    close();
  };
}

export function recordModalAAsync(label: string) {
  return async (...args: unknown[]) => {
    action(label)(...args);
  };
}
