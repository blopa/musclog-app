import { ConfirmationDialog } from 'platework/src/components/ConfirmationDialog';
import { type ReactNode, useCallback } from 'react';
import { Platform, Pressable, useWindowDimensions } from 'react-native';

import { Modal } from '@/components/theme/Modal';
import { useTheme } from '@/hooks/useTheme';
import { warningHaptic } from '@/utils/feedbackHaptics';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

export type ConfirmationModalVariant = 'destructive' | 'primary' | 'default';

type ConfirmationModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: ConfirmationModalVariant;
  maxWidth?: number;
  isLoading?: boolean;
  warning?: string | null;
  scrollable?: boolean;
  children?: ReactNode;
  closeOnConfirm?: boolean;
  keyboardInset?: number;
  modalOrigin?: string;
};

export function ConfirmationModal({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'default',
  maxWidth,
  isLoading = false,
  warning,
  scrollable = false,
  children,
  closeOnConfirm = true,
  keyboardInset = 0,
  modalOrigin,
}: ConfirmationModalProps) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();

  const handleConfirm = useCallback(async () => {
    if (isLoading) {
      return;
    }

    if (variant === 'destructive') {
      warningHaptic();
    }

    await Promise.resolve(onConfirm());
    if (closeOnConfirm) {
      onClose();
    }
  }, [closeOnConfirm, isLoading, onClose, onConfirm, variant]);

  const backdropColor = theme.colors.overlay.backdrop;

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'centered' });

  return (
    <Modal
      modalOrigin={modalOrigin}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isLoading ? () => {} : onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <Pressable
        accessible={false}
        focusable={false}
        className="flex-1 items-center justify-center p-4"
        style={[
          { backgroundColor: backdropColor },
          webBackdropStyle,
          keyboardInset > 0 ? { paddingBottom: keyboardInset + 16 } : null,
        ]}
        onPress={isLoading ? undefined : onClose}
      >
        <ConfirmationDialog
          title={title}
          message={message}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          onCancel={onClose}
          onConfirm={handleConfirm}
          variant={variant}
          warning={warning}
          isLoading={isLoading}
          scrollable={scrollable}
          maxWidth={maxWidth}
          maxHeight={windowHeight - keyboardInset - 32}
        >
          {children}
        </ConfirmationDialog>
      </Pressable>
    </Modal>
  );
}
