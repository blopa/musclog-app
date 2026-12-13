import { ReactNode, useCallback, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { MemphisBackground } from '@/components/skin/MemphisBackground';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';

import { useCoach } from './CoachContext';
import { NavigationMenu } from './NavigationMenu';

type MasterLayoutProps = {
  children: ReactNode;
  showNavigationMenu?: boolean;
};

export function MasterLayout({ children, showNavigationMenu = true }: MasterLayoutProps) {
  const { openCamera } = useSmartCamera();
  const { openCoach } = useCoach();
  const insets = useAppSafeAreaInsets();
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
    <View
      className="flex-1 bg-bg-primary"
      onLayout={showNavigationMenu ? handleLayout : undefined}
      style={{
        paddingTop: insets.top,
        ...(!showNavigationMenu ? { paddingBottom: insets.bottom } : null),
      }}
    >
      <View className="relative flex-1 overflow-hidden">
        <MemphisBackground />
        {children}
      </View>
      {showNavigationMenu ? (
        <NavigationMenu
          onCoachPress={handleCoachPress}
          onCameraPress={handleCameraPress}
          frameHeight={frameHeight}
        />
      ) : null}
    </View>
  );
}
