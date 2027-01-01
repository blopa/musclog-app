import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useCameraPermissions, useHasCamera } from '@/components/CameraView';
import { BarcodeCameraModal } from '@/components/modals/BarcodeCameraModal';
import SmartCameraModal from '@/components/modals/SmartCameraModal';
import type { CameraMode } from '@/constants/camera';
import type { MealType } from '@/database/models';
import { useSettings } from '@/hooks/useSettings';
import { textReader } from '@/services/textReader';
import { inBackground } from '@/utils/inBackground';

export type { CameraMode };

type OpenCameraOptions = {
  mode?: CameraMode;
  hideCameraModePicker?: boolean;
  logDate?: Date;
  mealType?: MealType;
  showBarcodeTextSearch?: boolean;
  onBarcodeScanned?: (data: string) => void;
  onClose?: () => void;
};

type SmartCameraContextType = {
  openCamera: (options?: OpenCameraOptions) => void;
  setCurrentDate: (date: Date | undefined) => void;
};

const SmartCameraContext = createContext<SmartCameraContextType | undefined>(undefined);

export function SmartCameraProvider({ children }: { children: ReactNode }) {
  const { isAiConfigured, isAiMealPhotoEnabled, useOcrBeforeAi, allInOneCamera } = useSettings();
  const hasCamera = useHasCamera();
  const [isVisible, setIsVisible] = useState(false);
  const [requestedMode, setRequestedMode] = useState<CameraMode | undefined>(undefined);
  const [hideCameraModePicker, setHideCameraModePicker] = useState(false);
  const [logDate, setLogDate] = useState<Date | undefined>(undefined);
  const [mealTypeForLog, setMealTypeForLog] = useState<MealType | undefined>(undefined);
  const [showBarcodeTextSearch, setShowBarcodeTextSearch] = useState(false);
  const onBarcodeScannedRef = useRef<((data: string) => void) | undefined>(undefined);
  const [hasBarcodeCallback, setHasBarcodeCallback] = useState(false);
  const onCloseRef = useRef<(() => void) | undefined>(undefined);

  const [permission, requestPermission] = useCameraPermissions();

  // Asked at launch so a camera opened by a widget or a link already knows what it can offer.
  useEffect(() => {
    inBackground(textReader.refresh(), 'SmartCameraContext.textReader');
  }, []);

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    if (permission !== null && !permission.granted) {
      inBackground(requestPermission(), 'SmartCameraContext.requestPermission');
    }
  }, [isVisible, permission, requestPermission]);

  const permissionGranted = permission?.granted ?? null;

  const openCamera = useCallback(
    (options?: OpenCameraOptions) => {
      if (!hasCamera) {
        return;
      }

      setRequestedMode(options?.mode);
      setHideCameraModePicker(options?.hideCameraModePicker ?? false);
      setLogDate(options?.logDate);
      setMealTypeForLog(options?.mealType);
      setShowBarcodeTextSearch(options?.showBarcodeTextSearch ?? false);
      onBarcodeScannedRef.current = options?.onBarcodeScanned;
      setHasBarcodeCallback(!!options?.onBarcodeScanned);
      onCloseRef.current = options?.onClose;
      setIsVisible(true);
    },
    [hasCamera]
  );

  const handleCameraModalClose = useCallback(() => {
    setIsVisible(false);
    setMealTypeForLog(undefined);
    setShowBarcodeTextSearch(false);
    onBarcodeScannedRef.current = undefined;
    setHasBarcodeCallback(false);
    const onClose = onCloseRef.current;
    onCloseRef.current = undefined;
    onClose?.();
  }, []);

  const setCurrentDate = useCallback((date: Date | undefined) => {
    setLogDate(date);
  }, []);

  const handleBarcodeScanned = useCallback((data: string) => {
    onBarcodeScannedRef.current?.(data);
  }, []);

  const value = useMemo(() => ({ openCamera, setCurrentDate }), [openCamera, setCurrentDate]);

  return (
    <SmartCameraContext.Provider value={value}>
      {children}
      {isVisible && hasBarcodeCallback ? (
        <BarcodeCameraModal
          visible={isVisible}
          onClose={handleCameraModalClose}
          onBarcodeScanned={handleBarcodeScanned}
          showBarcodeTextSearch={showBarcodeTextSearch}
          permissionGranted={permissionGranted}
          permissionStatus={permission?.status}
          onRequestPermission={requestPermission}
        />
      ) : null}
      {isVisible && !hasBarcodeCallback ? (
        <SmartCameraModal
          visible={isVisible}
          onClose={handleCameraModalClose}
          mode={requestedMode ?? (allInOneCamera ? 'auto' : 'barcode-scan')}
          isAllInOne={allInOneCamera}
          hideCameraModePicker={hideCameraModePicker}
          isAiEnabled={isAiConfigured}
          isAIVisionEnabled={isAiMealPhotoEnabled}
          useOcrBeforeAi={useOcrBeforeAi}
          showBarcodeTextSearch={showBarcodeTextSearch}
          logDate={logDate}
          mealTypeForLog={mealTypeForLog}
          permissionGranted={permissionGranted}
          permissionStatus={permission?.status}
          onRequestPermission={requestPermission}
        />
      ) : null}
    </SmartCameraContext.Provider>
  );
}

export function useSmartCamera() {
  const context = useContext(SmartCameraContext);
  if (context === undefined) {
    throw new Error('useSmartCamera must be used within a SmartCameraProvider');
  }

  return context;
}
