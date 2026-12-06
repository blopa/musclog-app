import * as Device from 'expo-device';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { areSensorsSupportedHere } from '@/services/devices/transport';
import { handleError } from '@/utils/handleError';

/** `null` while unknown. Answers without waking the sensor module. */
export function useBluetoothSupport(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(() =>
    Platform.OS === 'android' ? null : areSensorsSupportedHere()
  );

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    let cancelled = false;
    Device.hasPlatformFeatureAsync('android.hardware.bluetooth_le')
      .then((has) => {
        if (!cancelled) {
          setSupported(has);
        }
      })
      .catch((error) => {
        void handleError(error, 'devices.support', { showSnackbar: false });
        if (!cancelled) {
          setSupported(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return supported;
}
