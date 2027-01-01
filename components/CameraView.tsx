import {
  forwardRef,
  ReactNode,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import {
  Camera,
  type CameraDevice,
  type CameraPermissionStatus,
  type CameraRuntimeError,
  type CodeType,
  getCameraDevice,
  useCameraDevices,
  useCameraFormat,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';

import {
  CameraErrorBoundary,
  CameraUnavailable,
  reportCameraError,
} from '@/components/CameraErrorBoundary';
import { captureWithSnapshotLadder } from '@/components/cameraShutter';
import { runCameraWarmUp } from '@/components/cameraWarmUp';
import { isCameraRecovering, readHasCamera, usableCameraDevices } from '@/utils/cameraAvailability';
import { toFileUri } from '@/utils/file';
import { isQrCodeType } from '@/utils/imageCodes';
import { inBackground } from '@/utils/inBackground';

export type CameraFrame = { uri: string; width?: number; height?: number };

export type CameraViewRef = {
  takePictureAsync: () => Promise<{ uri: string }>;
  captureFrameAsync: () => Promise<CameraFrame>;
};

export type PermissionResponse = {
  granted: boolean;
  status: CameraPermissionStatus;
  canAskAgain: boolean;
  expires: 'never';
};

const CODE_TYPE_MAP = {
  code39: 'code-39',
  code93: 'code-93',
  code128: 'code-128',
  ean8: 'ean-8',
  ean13: 'ean-13',
  qr: 'qr',
  upc_a: 'upc-a',
  upc_e: 'upc-e',
} as const satisfies Record<string, CodeType>;

export type BarcodeType = keyof typeof CODE_TYPE_MAP;

const PHOTO_RESOLUTION_TARGET = { width: 2048, height: 1536 };

type CameraViewProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  facing?: 'front' | 'back';
  active?: boolean;
  enableTorch?: boolean;
  onBarcodeScanned?: (event: { data: string; type: string }) => void;
  barcodeScannerSettings?: { barcodeTypes: BarcodeType[] };
  preferProductCodes?: boolean;
};

export const CameraView = forwardRef<CameraViewRef, CameraViewProps>(
  function CameraView(props, ref) {
    return (
      <CameraErrorBoundary
        onError={reportCameraViewError}
        fallback={(retry) => (
          <View style={[StyleSheet.absoluteFill, props.style]}>
            <CameraUnavailable body="withGallery" onRetry={retry} />
          </View>
        )}
      >
        <NativeCameraView {...props} ref={ref} />
      </CameraErrorBoundary>
    );
  }
);

function reportCameraViewError(error: unknown): void {
  reportCameraError(error, 'CameraView');
}

export function useUsableCameraDevice(position: 'front' | 'back'): CameraDevice | undefined {
  const devices = useCameraDevices();

  return useMemo(
    () => getCameraDevice(usableCameraDevices(devices, position), position),
    [devices, position]
  );
}

const NativeCameraView = forwardRef<CameraViewRef, CameraViewProps>(
  (
    {
      children,
      style,
      facing = 'back',
      active = true,
      enableTorch = false,
      onBarcodeScanned,
      barcodeScannerSettings,
      preferProductCodes = false,
    },
    ref
  ) => {
    const device = useUsableCameraDevice(facing);
    const format = useCameraFormat(device, [{ photoResolution: PHOTO_RESOLUTION_TARGET }]);
    const cameraRef = useRef<Camera>(null);
    const hasWarmedUpRef = useRef(false);
    const [runtimeError, setRuntimeError] = useState<CameraRuntimeError | null>(null);

    const handleRuntimeError = useCallback((error: CameraRuntimeError) => {
      if (!isCameraRecovering(error)) {
        setRuntimeError(error);
      }
    }, []);

    // Resolves once the preview View has painted its first frame (Android: `onPreviewStarted`,
    // tied to CameraX's `PreviewView.StreamState.STREAMING`; iOS's video pipeline fills up on a
    // comparable timescale). Built once per mounted session via useState's lazy initializer —
    // the object itself is never replaced, only its `resolve` is invoked, so this never triggers
    // a re-render.
    const [previewReady] = useState(() => {
      let resolve = () => {};

      const promise = new Promise<void>((res) => {
        resolve = res;
      });

      return { promise, resolve };
    });

    const handlePreviewStarted = useCallback(() => {
      previewReady.resolve();
    }, [previewReady]);

    const takePhoto = useCallback(async (options?: { shutterSound?: boolean }) => {
      if (!cameraRef.current) {
        throw new Error('Camera is not ready');
      }

      const photo = await cameraRef.current.takePhoto({
        enableShutterSound: options?.shutterSound ?? true,
      });
      return { uri: toFileUri(photo.path) };
    }, []);

    // Warm the session up once per mount, as soon as it reports ready. Callers deactivate the
    // camera by unmounting this component, so a remount — a new native session — re-arms the
    // warm-up naturally.
    //
    // Guard against a second, overlapping warm-up: `onInitialized` can re-fire when the session
    // is reconfigured in place (e.g. the code scanner toggling), and CameraX only supports one
    // in-flight photo-capture request at a time — firing a second warm-up while the first is
    // still resolving would contend with it natively. The check-then-assign below is safe
    // without a separate lock because it's synchronous end-to-end (no `await` between reading
    // and writing the ref) and React invokes `onInitialized` on the JS thread, so two calls can
    // never interleave.
    const handleInitialized = useCallback(() => {
      if (hasWarmedUpRef.current) {
        return;
      }

      hasWarmedUpRef.current = true;
      inBackground(
        runCameraWarmUp(takePhoto, () => cameraRef.current !== null),
        'CameraView.runCameraWarmUp'
      );
    }, [takePhoto]);

    useImperativeHandle(
      ref,
      () => ({
        takePictureAsync: async () => {
          if (!cameraRef.current) {
            throw new Error('Camera is not ready');
          }

          return captureWithSnapshotLadder({
            previewReady: previewReady.promise,
            takeSnapshot: async () => {
              if (!cameraRef.current) {
                throw new Error('Camera is not ready');
              }

              const snapshot = await cameraRef.current.takeSnapshot({ quality: 90 });
              return { uri: toFileUri(snapshot.path) };
            },
            takePhotoFallback: takePhoto,
          });
        },
        captureFrameAsync: async () => {
          if (!cameraRef.current) {
            throw new Error('Camera is not ready');
          }

          const { path, width, height } = await cameraRef.current.takeSnapshot({ quality: 85 });
          return { uri: toFileUri(path), width, height };
        },
      }),
      [takePhoto, previewReady]
    );

    const codeTypes = (barcodeScannerSettings?.barcodeTypes ?? []).map(
      (type) => CODE_TYPE_MAP[type]
    );

    const codeScanner = useCodeScanner({
      codeTypes,
      onCodeScanned: (codes) => {
        const product = preferProductCodes
          ? codes.find((candidate) => candidate.value && !isQrCodeType(candidate.type))
          : undefined;
        const code = product ?? codes[0];
        if (code?.value) {
          onBarcodeScanned?.({ data: code.value, type: code.type });
        }
      },
    });

    if (runtimeError) {
      throw runtimeError;
    }

    if (!device) {
      return (
        <View style={[StyleSheet.absoluteFill, style]}>
          <CameraUnavailable body="withGallery" />
        </View>
      );
    }

    return (
      <View style={[StyleSheet.absoluteFill, style]}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          format={format}
          isActive={active}
          photo={true}
          // Only iOS's takeSnapshot() needs the video pipeline (it reads the latest buffered
          // video frame); Android's reads the preview View's bitmap directly and doesn't.
          video={Platform.OS === 'ios'}
          torch={enableTorch ? 'on' : 'off'}
          // The snapshot shutter lives or dies on `previewView.getBitmap()`. On the default
          // "surface-view" preview CameraX reads that via PixelCopy, which has documented
          // null/partially-black failures on real devices (vision-camera #2297) — and every
          // such failure silently rerouted the shutter into the slow takePhoto fallback.
          // TextureView's getBitmap() is the plain, reliable path; its costs (slightly less
          // efficient compositing, no HDR preview) don't matter here. Do not switch this back
          // to "surface-view" for a perf win without re-verifying the shutter on a release
          // build.
          androidPreviewViewType="texture-view"
          // "speed" = CameraX CAPTURE_MODE_MINIMIZE_LATENCY. Deliberately NOT "balanced",
          // which vision-camera maps to CAPTURE_MODE_ZERO_SHUTTER_LAG: ZSL has device-specific
          // stalls (Samsung preview freezes, OnePlus captures whose callback never fires) and
          // silently downgrades to normal capture on unsupported devices — so it looks fine on
          // emulators/dev devices and stalls for tens of seconds in the field. ZSL's only
          // benefit (instant still capture) is irrelevant here: takePhoto is just the warm-up
          // vehicle and the rare snapshot fallback; the real shutter is takeSnapshot().
          photoQualityBalance="speed"
          onInitialized={handleInitialized}
          onPreviewStarted={handlePreviewStarted}
          onError={handleRuntimeError}
          codeScanner={onBarcodeScanned && codeTypes.length > 0 ? codeScanner : undefined}
        />
        {children}
      </View>
    );
  }
);

const buildPermissionResponse = (
  granted: boolean,
  status: CameraPermissionStatus
): PermissionResponse => ({
  granted,
  status,
  canAskAgain: status !== 'restricted',
  expires: 'never',
});

export const useCameraPermissions = (): [
  null | PermissionResponse,
  () => Promise<PermissionResponse>,
] => {
  const { hasPermission, requestPermission } = useCameraPermission();

  const permission = useMemo(
    () => buildPermissionResponse(hasPermission, Camera.getCameraPermissionStatus()),
    [hasPermission]
  );

  const request = useCallback(async (): Promise<PermissionResponse> => {
    const granted = await requestPermission();
    return buildPermissionResponse(granted, Camera.getCameraPermissionStatus());
  }, [requestPermission]);

  return [permission, request];
};

export function readDeviceHasCamera(): boolean {
  return readHasCamera(() => Camera.getAvailableCameraDevices());
}

function subscribeToCameraDevices(onChange: () => void): () => void {
  const subscription = Camera.addCameraDevicesChangedListener(onChange);

  return () => subscription.remove();
}

export function useHasCamera(): boolean {
  return useSyncExternalStore(subscribeToCameraDevices, readDeviceHasCamera, readDeviceHasCamera);
}
