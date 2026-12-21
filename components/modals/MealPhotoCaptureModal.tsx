import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { CameraView, type CameraViewRef, useCameraPermissions } from '@/components/CameraView';
import { SmartCameraPlaceholder } from '@/components/SmartCameraActions';
import { AI_PHOTO_QUALITY, useCameraCaptureFlow } from '@/hooks/useCameraCaptureFlow';
import { inBackground } from '@/utils/inBackground';

import { SmartCameraShell } from './SmartCameraShell';

type MealPhotoCaptureModalProps = {
  onClose: () => void;
  onPhoto: (uri: string) => void;
  gallerySelectionLimit: number;
};

export function MealPhotoCaptureModal({
  onClose,
  onPhoto,
  gallerySelectionLimit,
}: MealPhotoCaptureModalProps) {
  const cameraRef = useRef<CameraViewRef>(null);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    if (permission !== null && !permission.granted) {
      inBackground(requestPermission(), 'MealPhotoCaptureModal.requestPermission');
    }
  }, [permission, requestPermission]);

  const { takePicture, pickFromGallery } = useCameraCaptureFlow({
    cameraRef,
    quality: AI_PHOTO_QUALITY,
    gallerySelectionLimit,
    process: async (uri) => {
      onPhoto(uri);
      onClose();
    },
  });

  return (
    <SmartCameraShell
      visible={true}
      onClose={onClose}
      permissionGranted={permission?.granted ?? null}
      permissionStatus={permission?.status}
      onRequestPermission={requestPermission}
      cameraSlot={
        permission?.granted ? (
          <CameraView
            ref={cameraRef}
            style={{ flex: 1 }}
            facing="back"
            enableTorch={flashEnabled}
            active={true}
          />
        ) : (
          <SmartCameraPlaceholder />
        )
      }
      isLoading={false}
      cameraMode="ai-meal-photo"
      flashEnabled={flashEnabled}
      onFlashToggle={() => setFlashEnabled((enabled) => !enabled)}
      onGalleryPress={pickFromGallery}
      onShutterPress={takePicture}
      bottomRightControl={<View className="h-12 w-12" />}
    />
  );
}
