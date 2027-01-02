import { CenteredDialog } from 'platework/src/components/CenteredDialog';
import { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Modal } from '@/components/theme/Modal';
import { useTheme } from '@/hooks/useTheme';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

type CenteredModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: number;
  isLoading?: boolean;
  scrollable?: boolean;
  modalOrigin?: string;
};

export function CenteredModal({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth,
  isLoading = false,
  scrollable = false,
  modalOrigin,
}: CenteredModalProps) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const webBackdropStyle = useWebModalLayerStyle({ variant: 'layer' });

  return (
    <Modal
      modalOrigin={modalOrigin}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isLoading ? () => {} : onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <View
        className="flex-1"
        style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webBackdropStyle]}
      >
        <Pressable
          accessible={false}
          focusable={false}
          style={StyleSheet.absoluteFill}
          onPress={isLoading ? undefined : onClose}
        />
        <View className="flex-1 items-center justify-center p-4" pointerEvents="box-none">
          <CenteredDialog
            title={title}
            subtitle={subtitle}
            onClose={onClose}
            footer={footer}
            maxWidth={maxWidth}
            maxHeight={windowHeight - 32}
            isLoading={isLoading}
            scrollable={scrollable}
          >
            {children}
          </CenteredDialog>
        </View>
      </View>
    </Modal>
  );
}
