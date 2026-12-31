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
  canReadLabel: boolean;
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
  canReadLabel,
  onModeChange,
  onOpenMenu,
}: CameraModeControlProps) {
  if (isAllInOne) {
    return (
      <CameraModeButton
        isAiEnabled={isAiEnabled}
        selection={cameraMode}
        disabled={disabled}
        isSmallScreen={isSmallScreen}
        onPress={onOpenMenu}
      />
    );
  }

  if (cameraMode === 'auto' || !canReadLabel) {
    return null;
  }

  return (
    <SmartCameraModePicker
      cameraMode={cameraMode}
      disabled={disabled}
      isAiEnabled={isAiEnabled}
      isAIVisionEnabled={isAIVisionEnabled}
      isSmallScreen={isSmallScreen}
      onModeChange={onModeChange}
    />
  );
}
