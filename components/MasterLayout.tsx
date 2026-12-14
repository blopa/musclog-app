import { ReactNode, useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { useSmartCamera } from '@/context/SmartCameraContext';

import { useCoach } from './CoachContext';
import { NavigationMenu } from './NavigationMenu';
import { ScreenLayout } from './ScreenLayout';

export function MasterLayout({ children }: { children: ReactNode }) {
  const { openCamera } = useSmartCamera();
  const { openCoach } = useCoach();
  const [frameHeight, setFrameHeight] = useState(0);
  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => setFrameHeight(event.nativeEvent.layout.height),
    []
  );

  const handleCameraPress = useCallback(
    () => openCamera({ showBarcodeTextSearch: true }),
    [openCamera]
  );

  // NavigationMenu wires this straight into `onPress`, so React Native would hand openCoach a
  // GestureResponderEvent as its options argument. Swallow it.
  const handleCoachPress = useCallback(() => openCoach(), [openCoach]);

  return (
    <ScreenLayout
      onLayout={handleLayout}
      bottomBar={
        <NavigationMenu
          onCoachPress={handleCoachPress}
          onCameraPress={handleCameraPress}
          frameHeight={frameHeight}
        />
      }
    >
      {children}
    </ScreenLayout>
  );
}
