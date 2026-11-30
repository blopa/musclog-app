import { ReactNode, useCallback, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { useSmartCamera } from '@/context/SmartCameraContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTheme } from '@/hooks/useTheme';

import { useCoach } from './CoachContext';
import { NavigationMenu } from './NavigationMenu';

type MasterLayoutProps = {
  children: ReactNode;
  showNavigationMenu?: boolean;
};

export function MasterLayout({ children, showNavigationMenu = true }: MasterLayoutProps) {
  const theme = useTheme();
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
      <View className="relative flex-1 overflow-hidden">{children}</View>
      {showNavigationMenu ? (
        <>
          <NavigationMenu
            onCoachPress={handleCoachPress}
            onCameraPress={handleCameraPress}
            frameHeight={frameHeight}
          />
          <View pointerEvents="none" style={{ height: theme.spacing.padding['4xl'] }} />
        </>
      ) : null}
    </View>
  );
}
