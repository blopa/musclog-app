import type { ModalHeaderFrameProps } from 'platework/src/components/ModalHeader';
import { View } from 'react-native';

export function FlatModalHeaderFrame({ children }: ModalHeaderFrameProps) {
  return <View className="border-b border-border-light bg-bg-primary">{children}</View>;
}

export function FlatModalHeaderAccent() {
  return null;
}
