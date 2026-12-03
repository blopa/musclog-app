/**
 * Optical transfer — the receiving camera.
 *
 * Deliberately NOT `components/CameraView.tsx`, which exists for the still-photo shutter path:
 * it sets `photo={true}` and fires a warm-up capture on init (a still-capture request that
 * contends with the analysis pipeline for no benefit here), picks its format by `photoResolution`
 * only, reads just `codes[0]`, and drops the `frame` argument — which is exactly the number we
 * most need.
 *
 * `frame` is the code scanner's analysis resolution, and on Android it is the single most
 * important diagnostic in this feature. vision-camera builds the code-scanner analyzer as a bare
 * `ImageAnalysis.Builder().build()` (`CameraSession+Configuration.kt`, "5. Code Scanner") with no
 * ResolutionSelector — unlike its frame-processor branch — so CameraX's default applies and the
 * `format` prop below cannot change it. On iOS `format` does matter, because
 * AVCaptureMetadataOutput samples `device.activeFormat`. Reporting `frame` upward is how we find
 * out what we actually got rather than what we asked for.
 *
 * The torch is off by default and stays the user's call. What is being read is an emissive screen,
 * so a flashlight normally only adds glare — but the receive screen offers the same flash toggle as
 * the food camera, because a torch is occasionally the difference between a focus lock and endless
 * hunting in a dark room. `torchEnabled` is only ever honoured when the device reports a torch.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  type CameraRuntimeError,
  type Code,
  type CodeScannerFrame,
  type CodeType,
  useCameraFormat,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';

import {
  CameraErrorBoundary,
  CameraUnavailable,
  reportCameraError,
} from '@/components/CameraErrorBoundary';
import { useUsableCameraDevice } from '@/components/CameraView';
import { SmartCameraFrameOverlay } from '@/components/SmartCameraFrame';
import { Button } from '@/components/theme/Button';

const QR_ONLY: CodeType[] = ['qr'];

interface OpticalScannerCameraProps {
  active: boolean;
  onCodeScanned: (codes: Code[], frame: CodeScannerFrame) => void;
  onError?: (error: Error) => void;
  onStarted?: () => void;
  torchEnabled?: boolean;
  onTorchAvailabilityChange?: (available: boolean) => void;
}

export function OpticalScannerCamera(props: OpticalScannerCameraProps) {
  return (
    <CameraErrorBoundary
      onError={reportOpticalCameraError}
      fallback={(retry) => <CameraUnavailable body="plain" onRetry={retry} />}
    >
      <ScannerCamera {...props} />
    </CameraErrorBoundary>
  );
}

function reportOpticalCameraError(error: unknown): void {
  reportCameraError(error, 'OpticalScannerCamera');
}

function ScannerCamera({
  active,
  onCodeScanned,
  onError,
  onStarted,
  onTorchAvailabilityChange,
  torchEnabled = false,
}: OpticalScannerCameraProps) {
  const { t } = useTranslation();
  const device = useUsableCameraDevice('back');
  const cameraRef = useRef<Camera>(null);
  const [runtimeError, setRuntimeError] = useState<CameraRuntimeError | null>(null);

  // Permission is owned here rather than by the screen: this component is the only thing that
  // needs the camera, and without this the screen rendered a silent black rectangle — <Camera>
  // mounts happily without permission and simply never produces frames, which looks identical to
  // a transfer that is not working.
  const { hasPermission, requestPermission } = useCameraPermission();
  const [permanentlyDenied, setPermanentlyDenied] = useState(false);
  const hasAutoAskedRef = useRef(false);

  useEffect(() => {
    if (active && !hasPermission && !hasAutoAskedRef.current) {
      hasAutoAskedRef.current = true;
      void requestPermission();
    }
  }, [active, hasPermission, requestPermission]);

  const hasTorch = device?.hasTorch ?? false;

  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-pass-data-to-parent -- the device comes from useUsableCameraDevice inside this component, and the parent learns torch availability only through this callback; lifting the device up would change the public props
    onTorchAvailabilityChange?.(hasTorch);
  }, [hasTorch, onTorchAvailabilityChange]);

  const handleAllowPress = useCallback(async () => {
    const granted = await requestPermission();
    // Having already been asked once, a refusal here means the OS will not show the prompt
    // again ("don't ask again" / iOS's one-shot), so system settings is the only way forward.
    setPermanentlyDenied(!granted);
  }, [requestPermission]);

  // iOS: drives AVCaptureDevice.activeFormat, which AVCaptureMetadataOutput samples.
  // Android: affects the preview only — see the note above.
  const format = useCameraFormat(device, [
    { videoResolution: { height: 1080, width: 1920 } },
    { fps: 30 },
  ]);

  const codeScanner = useCodeScanner({ codeTypes: QR_ONLY, onCodeScanned });

  const handleFocus = useCallback((x: number, y: number) => {
    cameraRef.current?.focus({ x, y }).catch(() => {});
  }, []);

  const handleRuntimeError = useCallback(
    (error: CameraRuntimeError) => {
      onError?.(error);
      setRuntimeError(error);
    },
    [onError]
  );

  if (runtimeError) {
    throw runtimeError;
  }

  if (!hasPermission) {
    return (
      <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text className="text-center text-base font-semibold text-text-primary">
          {t('opticalTransfer.receive.cameraPermissionTitle')}
        </Text>
        <Text className="text-center text-sm text-text-secondary">
          {t(
            permanentlyDenied
              ? 'opticalTransfer.receive.cameraPermissionSettings'
              : 'opticalTransfer.receive.cameraPermissionMessage'
          )}
        </Text>
        <Button
          label={t(
            permanentlyDenied
              ? 'opticalTransfer.receive.openSettings'
              : 'opticalTransfer.receive.allowCamera'
          )}
          onPress={() =>
            permanentlyDenied ? void Linking.openSettings() : void handleAllowPress()
          }
          size="sm"
          style={{ alignSelf: 'center' }}
          variant="accent"
        />
      </View>
    );
  }

  if (!device) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-center text-sm text-text-secondary">
          {t('opticalTransfer.receive.noCamera')}
        </Text>
      </View>
    );
  }

  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderRelease={(event) =>
        handleFocus(event.nativeEvent.locationX, event.nativeEvent.locationY)
      }
      style={StyleSheet.absoluteFill}
    >
      <Camera
        codeScanner={codeScanner}
        device={device}
        format={format}
        fps={30}
        isActive={active}
        onError={handleRuntimeError}
        onStarted={onStarted}
        photo={false}
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        torch={hasTorch && torchEnabled ? 'on' : 'off'}
        video={false}
      />
      <SmartCameraFrameOverlay variant="portrait" />
    </View>
  );
}
