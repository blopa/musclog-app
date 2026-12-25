import { useCallback } from 'react';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

import { useCoach } from '@/components/CoachContext';
import { NavigationMenu } from '@/components/NavigationMenu';
import { useSmartCamera } from '@/context/SmartCameraContext';

export function BottomBar() {
  const { openCamera } = useSmartCamera();
  const { openCoach } = useCoach();
  const { height } = useSafeAreaFrame();

  const handleCameraPress = useCallback(
    () => openCamera({ showBarcodeTextSearch: true }),
    [openCamera]
  );

  // NavigationMenu wires this straight into `onPress`, so React Native would hand openCoach a
  // GestureResponderEvent as its options argument. Swallow it.
  const handleCoachPress = useCallback(() => openCoach(), [openCoach]);

  return (
    <NavigationMenu
      onCoachPress={handleCoachPress}
      onCameraPress={handleCameraPress}
      frameHeight={height}
    />
  );
}
