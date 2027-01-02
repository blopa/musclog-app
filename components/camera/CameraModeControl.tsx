import { CameraModeButton } from '@/components/camera/CameraModeButton';
import { SmartCameraModePicker } from '@/components/SmartCameraModePicker';
import type { CameraMode, CameraSelection } from '@/constants/camera';

type CameraModeControlProps = {
  isAllInOne: boolean;
  cameraMode: CameraSelection;
  disabled: boolean;
  isSmallScreen: boolean;
  isAiEnabled: boolean;
  modes: readonly CameraSelection[];
  onModeChange: (newMode: CameraSelection, barcodeForLabel?: string) => void;
  onOpenMenu: () => void;
};

export function CameraModeControl({
  isAllInOne,
  cameraMode,
  disabled,
  isSmallScreen,
  isAiEnabled,
  modes,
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

  if (cameraMode === 'auto' || !modes.includes('ai-label-scan')) {
    return null;
  }

  return (
    <SmartCameraModePicker
      cameraMode={cameraMode}
      disabled={disabled}
      isAiEnabled={isAiEnabled}
      isSmallScreen={isSmallScreen}
      modes={modes.filter((mode): mode is CameraMode => mode !== 'auto')}
      onModeChange={onModeChange}
    />
  );
}
