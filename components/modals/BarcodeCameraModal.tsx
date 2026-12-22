import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { CameraView, type CameraViewRef, type PermissionResponse } from '@/components/CameraView';
import {
  SmartCameraPlaceholder,
  SmartCameraTextSearchButton,
} from '@/components/SmartCameraActions';
import type { CameraMode } from '@/constants/camera';
import type { MealType } from '@/database/models';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { BARCODE_PHOTO_QUALITY, useCameraCaptureFlow } from '@/hooks/useCameraCaptureFlow';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';

import { BarcodeTextSearchSheet } from './BarcodeTextSearchSheet';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FoodNotFoundModal } from './FoodNotFoundModal';
import { SmartCameraShell } from './SmartCameraShell';
import { useOpticalStreamOffer } from './useOpticalStreamOffer';

type BarcodeCameraModalProps = {
  visible: boolean;
  onClose: () => void;
  onBarcodeScanned?: (data: string) => void;
  showBarcodeTextSearch?: boolean;
  logDate?: Date;
  mealTypeForLog?: MealType;
  permissionGranted: boolean | null;
  permissionStatus?: PermissionResponse['status'];
  onRequestPermission: () => void;
};

const CAMERA_MODE: CameraMode = 'barcode-scan';

export function BarcodeCameraModal({
  visible,
  onClose,
  onBarcodeScanned,
  showBarcodeTextSearch = false,
  logDate,
  mealTypeForLog,
  permissionGranted,
  permissionStatus,
  onRequestPermission,
}: BarcodeCameraModalProps) {
  const cameraRef = useRef<CameraViewRef>(null);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [isBarcodeTextSearchModalVisible, setIsBarcodeTextSearchModalVisible] =
    useSubModalVisibility(visible);
  const [barcodeTextSearchValue, setBarcodeTextSearchValue] = useSubModalState(visible, '');

  const barcode = useBarcodeScanner({ visible, onBarcodeScanned, onClose });
  const nested = useCloseAfterNestedModals(onClose);
  const { closeAfterNested } = nested;
  const { isSearchingBarcodeRef } = barcode;

  useEffect(() => {
    if (!visible) {
      isSearchingBarcodeRef.current = false;
    }
  }, [visible, isSearchingBarcodeRef]);

  const isFoodDetailsModalVisible = barcode.detectedBarcode !== null;

  const handleClose = useCallback(() => {
    isSearchingBarcodeRef.current = false;
    closeAfterNested();
  }, [isSearchingBarcodeRef, closeAfterNested]);

  const opticalOffer = useOpticalStreamOffer({
    detected: barcode.isOpticalStreamDetected,
    hostVisible: visible,
    onDismiss: barcode.dismissOpticalStreamHint,
    onFinished: handleClose,
  });

  const isAnyChildModalVisible = [
    isBarcodeTextSearchModalVisible,
    barcode.isFoodNotFoundModalVisible,
    isFoodDetailsModalVisible,
    opticalOffer.isReceiveVisible,
  ].some(Boolean);

  const isCameraActive =
    visible && !nested.closing && !barcode.isSearchingBarcode && !isAnyChildModalVisible;

  const isScanningForBarcode = isCameraActive && permissionGranted === true;

  useKeepScreenAwake(
    'barcode-camera',
    visible && (barcode.isSearchingBarcode || isScanningForBarcode)
  );

  const handleFlashToggle = useCallback(() => {
    setFlashEnabled((prev) => !prev);
  }, []);

  const { pickFromGallery } = useCameraCaptureFlow({
    cameraRef,
    quality: BARCODE_PHOTO_QUALITY,
    process: barcode.processBarcodeImage,
  });

  const handleBarcodeTextSearchSubmit = useCallback(() => {
    const value = barcodeTextSearchValue.trim();
    setIsBarcodeTextSearchModalVisible(false);
    setBarcodeTextSearchValue('');
    barcode.handleBarcodeTextSearchSubmit(value);
  }, [
    barcode,
    barcodeTextSearchValue,
    setBarcodeTextSearchValue,
    setIsBarcodeTextSearchModalVisible,
  ]);

  const bottomRightControl = showBarcodeTextSearch ? (
    <SmartCameraTextSearchButton onPress={() => setIsBarcodeTextSearchModalVisible(true)} />
  ) : (
    <View className="h-12 w-12" />
  );

  if (!visible) {
    return null;
  }

  return (
    <>
      <SmartCameraShell
        visible={visible}
        onClose={handleClose}
        permissionGranted={permissionGranted}
        permissionStatus={permissionStatus}
        onRequestPermission={onRequestPermission}
        cameraSlot={
          isCameraActive ? (
            <CameraView
              key={`barcode-camera-${barcode.cameraResumeKey}`}
              ref={cameraRef}
              style={{ flex: 1 }}
              facing="back"
              enableTorch={flashEnabled}
              active={true}
              onBarcodeScanned={barcode.handleLiveBarcodeScanned}
              barcodeScannerSettings={{
                barcodeTypes: [
                  'qr',
                  'ean13',
                  'ean8',
                  'upc_a',
                  'upc_e',
                  'code128',
                  'code39',
                  'code93',
                ],
              }}
            />
          ) : (
            <SmartCameraPlaceholder />
          )
        }
        isLoading={barcode.isSearchingBarcode}
        cameraMode={CAMERA_MODE}
        flashEnabled={flashEnabled}
        onFlashToggle={handleFlashToggle}
        onGalleryPress={pickFromGallery}
        bottomRightControl={bottomRightControl}
        noticeSlot={opticalOffer.notice}
        showModePicker={false}
      >
        <NestedModalScope closer={nested}>
          {opticalOffer.receiver}

          {isBarcodeTextSearchModalVisible ? (
            <BarcodeTextSearchSheet
              visible={isBarcodeTextSearchModalVisible}
              value={barcodeTextSearchValue}
              onChangeText={setBarcodeTextSearchValue}
              onClose={() => setIsBarcodeTextSearchModalVisible(false)}
              onSubmit={handleBarcodeTextSearchSubmit}
            />
          ) : null}

          {isFoodDetailsModalVisible ? (
            <FoodMealTrackingDetailsModal
              visible={isFoodDetailsModalVisible}
              onClose={barcode.handleFoodDetailsClose}
              barcode={barcode.detectedBarcode}
              onBarcodeLookupComplete={barcode.handleBarcodeLookupComplete}
              onFoodTracked={handleClose}
              isAiEnabled={false}
              canEdit={false}
              initialDate={logDate}
              initialMealType={mealTypeForLog}
            />
          ) : null}

          {barcode.isFoodNotFoundModalVisible ? (
            <FoodNotFoundModal
              visible={barcode.isFoodNotFoundModalVisible}
              onClose={barcode.handleFoodNotFoundClose}
              onSearchAgain={barcode.handleFoodNotFoundClose}
              isAiEnabled={false}
            />
          ) : null}
        </NestedModalScope>
      </SmartCameraShell>
    </>
  );
}
