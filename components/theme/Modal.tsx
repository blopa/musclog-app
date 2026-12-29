import { ThemeTransitionHost } from 'platework/src/transition/ThemeTransitionHost';
import type { ReactNode } from 'react';
import { Modal as RNModal } from 'react-native';

import { FatalErrorOverlay } from '@/components/FatalErrorOverlay';
import { AppLockOverlay } from '@/components/lock/AppLockOverlay';
import { SnackbarHost } from '@/components/SnackbarHost';
import { SkipExitingOnClose } from '@/components/theme/SkipExitingOnClose';

export type ShellAwareModalProps = {
  visible: boolean;
  children: ReactNode;
  transparent?: boolean;
  animationType?: 'none' | 'slide' | 'fade';
  onRequestClose?: () => void;
  onShow?: () => void;
  statusBarTranslucent?: boolean;
  modalOrigin?: string;
};

export function Modal({
  visible,
  children,
  transparent = false,
  animationType = 'none',
  onRequestClose,
  onShow,
  statusBarTranslucent,
}: ShellAwareModalProps) {
  return (
    <RNModal
      visible={visible}
      transparent={transparent}
      animationType={animationType}
      onRequestClose={onRequestClose}
      onShow={onShow}
      statusBarTranslucent={statusBarTranslucent}
    >
      <SkipExitingOnClose>
        {transparent ? children : <ThemeTransitionHost>{children}</ThemeTransitionHost>}
        <SnackbarHost />
        <AppLockOverlay />
        <FatalErrorOverlay />
      </SkipExitingOnClose>
    </RNModal>
  );
}
