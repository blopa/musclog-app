import { useCallback } from 'react';

import { useCameraPermissions, useHasCamera } from '@/components/CameraView';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

import { BarcodeCameraModal } from './BarcodeCameraModal';

export function useBarcodeCameraModal(
  hostVisible: boolean,
  onBarcodeScanned: (data: string) => void
) {
  const [permission, requestPermission] = useCameraPermissions();
  const hasCamera = useHasCamera();
  const [isScannerVisible, setIsScannerVisible] = useSubModalVisibility(hostVisible);

  const showScanner = useCallback(() => setIsScannerVisible(true), [setIsScannerVisible]);
  const openScanner: (() => void) | undefined = hasCamera ? showScanner : undefined;
  const closeScanner = useCallback(() => setIsScannerVisible(false), [setIsScannerVisible]);

  const scanner = isScannerVisible ? (
    <BarcodeCameraModal
      visible={isScannerVisible}
      onClose={closeScanner}
      onBarcodeScanned={onBarcodeScanned}
      showBarcodeTextSearch={true}
      permissionGranted={permission?.granted ?? null}
      permissionStatus={permission?.status}
      onRequestPermission={requestPermission}
    />
  ) : null;

  return { openScanner, scanner };
}
