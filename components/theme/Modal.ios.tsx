import type { ReactNode } from 'react';
import { Modal as RNModal } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLockOverlay } from '@/components/lock/AppLockOverlay';
import { SnackbarHost } from '@/components/SnackbarHost';
import { SkipExitingOnClose } from '@/components/theme/SkipExitingOnClose';
import { ThemeTransitionHost } from '@/components/theme/ThemeTransitionHost';
import { HostModalVisibleContext } from '@/context/HostModalVisibleContext';
import { useModalPresentationWatchdog } from '@/hooks/useModalPresentationWatchdog';
import { NestedModalContext, useNestedModalGuard } from '@/hooks/useNestedModalGuard';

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
  const { tracker, presented } = useNestedModalGuard(visible);
  const handleShow = useModalPresentationWatchdog(presented, onShow);

  return (
    <RNModal
      visible={presented}
      transparent={transparent}
      animationType={animationType}
      onRequestClose={onRequestClose}
      onShow={handleShow}
      statusBarTranslucent={statusBarTranslucent}
    >
      {/* Both are required inside RNModal on iOS — the modal is a separate native
          window that doesn't inherit the app root's context:
          - GestureHandlerRootView: needed for RNGH gestures to coordinate with
            native scroll gestures (e.g. Gesture.Simultaneous + Gesture.Native).
          - SafeAreaProvider: needed so SafeAreaView/useSafeAreaInsets returns
            real insets instead of zero, preventing content behind the status bar. */}
      <SkipExitingOnClose>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <NestedModalContext.Provider value={tracker}>
              <HostModalVisibleContext.Provider value={visible}>
                {transparent ? children : <ThemeTransitionHost>{children}</ThemeTransitionHost>}
              </HostModalVisibleContext.Provider>
              <SnackbarHost />
              <AppLockOverlay />
            </NestedModalContext.Provider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </SkipExitingOnClose>
    </RNModal>
  );
}
