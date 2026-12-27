import type { ReactNode } from 'react';
import { useEffect, useEffectEvent } from 'react';
import { createPortal } from 'react-dom';
import { Modal as RNModal, Platform, View } from 'react-native';

import { SnackbarHost } from '@/components/SnackbarHost';
import { HostModalVisibleContext } from '@/context/HostModalVisibleContext';
import { useWebModalShellHost } from '@/context/WebModalShellContext';
import { useWebDesktopPhoneFrame } from '@/utils/webPhoneFrame';

type ShellModalEntry = {
  close: () => void;
};

const openShellModalStack: ShellModalEntry[] = [];

export type ShellAwareModalProps = {
  visible: boolean;
  children: ReactNode;
  transparent?: boolean;
  animationType?: 'none' | 'slide' | 'fade';
  onRequestClose?: () => void;
  onShow?: () => void;
  statusBarTranslucent?: boolean;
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
  const hostElement = useWebModalShellHost();
  const isDesktopFrame = useWebDesktopPhoneFrame();
  const useShellPortal = Platform.OS === 'web' && isDesktopFrame && hostElement != null;
  const handleShow = useEffectEvent(() => onShow?.());
  const handleRequestClose = useEffectEvent(() => onRequestClose?.());

  useEffect(() => {
    if (!useShellPortal || !visible) {
      return;
    }

    handleShow();
  }, [useShellPortal, visible]);

  useEffect(() => {
    if (!useShellPortal || !visible) {
      return;
    }

    const entry: ShellModalEntry = {
      close: () => handleRequestClose(),
    };
    openShellModalStack.push(entry);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openShellModalStack[openShellModalStack.length - 1] === entry) {
        entry.close();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const index = openShellModalStack.lastIndexOf(entry);
      if (index !== -1) {
        openShellModalStack.splice(index, 1);
      }
    };
  }, [useShellPortal, visible]);

  if (useShellPortal) {
    if (!visible) {
      return null;
    }

    return createPortal(
      <View
        pointerEvents="auto"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          width: '100%',
          height: '100%',
          minHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <HostModalVisibleContext.Provider value={visible}>
          {children}
        </HostModalVisibleContext.Provider>
        <SnackbarHost />
      </View>,
      hostElement
    );
  }

  return (
    <RNModal
      visible={visible}
      transparent={transparent}
      animationType={animationType}
      onRequestClose={onRequestClose}
      onShow={onShow}
      statusBarTranslucent={statusBarTranslucent}
    >
      <HostModalVisibleContext.Provider value={visible}>
        {children}
      </HostModalVisibleContext.Provider>
      <SnackbarHost />
    </RNModal>
  );
}
