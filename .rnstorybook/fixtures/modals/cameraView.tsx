import type { ComponentProps } from 'react';
import { forwardRef, useImperativeHandle } from 'react';
import { Text, View } from 'react-native';

import type {
  CameraView as RealCameraView,
  CameraViewRef,
  PermissionResponse,
} from '@/components/CameraView';

const denied: PermissionResponse = {
  granted: false,
  status: 'denied',
  canAskAgain: false,
  expires: 'never',
};
const request = async () => denied;

export function useCameraPermissions(): [PermissionResponse, () => Promise<PermissionResponse>] {
  return [denied, request];
}

export function readDeviceHasCamera() {
  return true;
}

export function useHasCamera() {
  return readDeviceHasCamera();
}

export function useUsableCameraDevice() {
  return undefined;
}

export const CameraView = forwardRef<CameraViewRef, ComponentProps<typeof RealCameraView>>(
  function PreviewCamera({ children, style }, ref) {
    useImperativeHandle(ref, () => {
      const disabled = async () => {
        throw new Error('Camera disabled in Storybook');
      };

      return { takePictureAsync: disabled, captureFrameAsync: disabled };
    });
    return (
      <View style={[style, { backgroundColor: '#151515' }]}>
        <Text style={{ color: '#fff' }}>Camera disabled in Storybook</Text>
        {children}
      </View>
    );
  }
);
