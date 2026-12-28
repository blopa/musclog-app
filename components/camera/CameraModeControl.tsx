import { CameraModeButton } from '@/components/camera/CameraModeButton';
import { SmartCameraModePicker } from '@/components/SmartCameraModePicker';
import type { CameraSelection } from '@/constants/camera';

type CameraModeControlProps = {
  isAllInOne: boolean;
  cameraMode: CameraSelection;
  disabled: boolean;
  isSmallScreen: boolean;
  isAiEnabled: boolean;
  isAIVisionEnabled: boolean;
  onModeChange: (newMode: CameraSelection, barcodeForLabel?: string) => void;
  onOpenMenu: () => void;
};

export function CameraModeControl({
  isAllInOne,
  cameraMode,
  disabled,
  isSmallScreen,
  isAiEnabled,
  isAIVisionEnabled,
  onModeChange,
  onOpenMenu,
}: CameraModeControlProps) {
  if (isAllInOne) {
    return (
      <CameraModeButton
        selection={cameraMode}
        disabled={disabled}
        isSmallScreen={isSmallScreen}
        onPress={onOpenMenu}
      />
    );
  }

  if (cameraMode === 'auto' || !isAiEnabled) {
    return null;
  }

  return (
    <SmartCameraModePicker
      cameraMode={cameraMode}
      disabled={disabled}
      isAIVisionEnabled={isAIVisionEnabled}
      isSmallScreen={isSmallScreen}
      onModeChange={onModeChange}
    />
  );
}
