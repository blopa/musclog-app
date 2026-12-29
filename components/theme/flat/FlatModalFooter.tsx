import type { ModalFooterProps } from 'platework/src/components/ModalFooter';
import { useTheme } from 'platework/src/hooks/useTheme';
import { View } from 'react-native';

export function FlatModalFooter({ children }: ModalFooterProps) {
  const theme = useTheme();

  return (
    <>
      {children}
      <View style={{ height: theme.spacing.margin.base }} />
    </>
  );
}
