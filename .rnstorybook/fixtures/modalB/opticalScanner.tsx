import type { ComponentProps } from 'react';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import type { OpticalScannerCamera as RealScanner } from '@/components/optical/OpticalScannerCamera';
import { SmartCameraFrameOverlay } from '@/components/SmartCameraFrame';

export function OpticalScannerCamera({
  active,
  onTorchAvailabilityChange,
  onStarted,
}: ComponentProps<typeof RealScanner>) {
  useEffect(() => {
    onTorchAvailabilityChange?.(false);
    if (active) {
      onStarted?.();
    }
  }, [active, onStarted, onTorchAvailabilityChange]);
  return (
    <View
      style={{
        flex: 1,
        minHeight: 200,
        backgroundColor: '#111',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SmartCameraFrameOverlay variant="portrait" />
      <Text style={{ color: '#fff' }}>Camera disabled in Storybook</Text>
    </View>
  );
}
