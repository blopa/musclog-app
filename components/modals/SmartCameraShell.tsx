import { LinearGradient } from 'expo-linear-gradient';
import { Images, type LucideIcon, ScanBarcode, ScanLine, Sparkles } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraProcessingIndicator } from '@/components/CameraProcessingIndicator';
import type { PermissionResponse } from '@/components/CameraView';
import { SmartCameraBottomActions, SmartCameraTopActions } from '@/components/SmartCameraActions';
import { SMALL_SCREEN_HEIGHT, SmartCameraFrame } from '@/components/SmartCameraFrame';
import type { CameraSelection } from '@/constants/camera';
import { useTheme } from '@/hooks/useTheme';
import { type MealEstimateProgressLine } from '@/utils/mealEstimateProgress';

import { FullScreenModal } from './FullScreenModal';

const CAMERA_MODE_COPY: Record<
  CameraSelection,
  { titleKey: string; subtitleKey: string; hintKey: string; HintIcon: LucideIcon }
> = {
  auto: {
    titleKey: 'food.aiCamera.autoTitle',
    subtitleKey: 'food.aiCamera.autoInstruction',
    hintKey: 'food.aiCamera.autoHint',
    HintIcon: ScanLine,
  },
  'ai-label-scan': {
    titleKey: 'food.aiCamera.labelTitle',
    subtitleKey: 'food.aiCamera.labelInstruction',
    hintKey: 'food.aiCamera.labelHint',
    HintIcon: Sparkles,
  },
  'ai-meal-photo': {
    titleKey: 'food.aiCamera.mealTitle',
    subtitleKey: 'food.aiCamera.mealInstruction',
    hintKey: 'food.aiCamera.mealHint',
    HintIcon: Sparkles,
  },
  'barcode-scan': {
    titleKey: 'food.aiCamera.barcodeTitle',
    subtitleKey: 'food.aiCamera.barcodeAutoInstruction',
    hintKey: 'food.aiCamera.barcodeHint',
    HintIcon: ScanBarcode,
  },
};

type SmartCameraShellProps = {
  visible: boolean;
  onClose: () => void;
  permissionGranted: boolean | null;
  permissionStatus?: PermissionResponse['status'];
  onRequestPermission: () => void;
  children?: ReactNode;
  cameraSlot: ReactNode;
  isLoading: boolean;
  onCancelLoading?: () => void;
  processingStatus?: MealEstimateProgressLine | null;
  processingMode?: CameraSelection;
  cameraMode: CameraSelection;
  flashEnabled: boolean;
  onFlashToggle: () => void;
  onGalleryPress: () => void | Promise<void>;
  onShutterPress?: () => void | Promise<void>;
  onConfirmPress?: () => void;
  compactTitle?: string;
  statusSlot?: ReactNode;
  readoutSlot?: ReactNode;
  bottomRightControl?: ReactNode;
  noticeSlot?: ReactNode;
  topCenterSlot?: ReactNode;
  renderModePicker?: (disabled: boolean) => ReactNode;
  galleryWithoutCamera?: boolean;
  readsMeals?: boolean;
};

function SmartCameraShellBody({
  onClose,
  permissionGranted,
  permissionStatus,
  onRequestPermission,
  cameraSlot,
  isLoading,
  onCancelLoading,
  processingStatus,
  processingMode,
  cameraMode,
  flashEnabled,
  onFlashToggle,
  onGalleryPress,
  onShutterPress,
  onConfirmPress,
  compactTitle,
  statusSlot,
  readoutSlot,
  bottomRightControl,
  noticeSlot,
  topCenterSlot,
  renderModePicker,
  galleryWithoutCamera = false,
  readsMeals = true,
}: SmartCameraShellProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { height: screenHeight } = useWindowDimensions();
  const isSmallScreen = screenHeight < SMALL_SCREEN_HEIGHT;
  const modeCopy = CAMERA_MODE_COPY[cameraMode];
  const subtitleKey =
    cameraMode === 'auto' && !readsMeals
      ? 'food.aiCamera.autoInstructionNoMeal'
      : modeCopy.subtitleKey;

  const [isActionRunning, setIsActionRunning] = useState(false);
  const actionRunningRef = useRef(false);

  const runExclusive = async (action: () => void | Promise<void>) => {
    if (actionRunningRef.current) {
      return;
    }

    actionRunningRef.current = true;
    setIsActionRunning(true);
    try {
      await action();
    } finally {
      actionRunningRef.current = false;
      setIsActionRunning(false);
    }
  };

  const controlsLocked = isLoading || isActionRunning;
  const processingOverlay = isLoading ? (
    <View
      className="absolute inset-0 z-30"
      style={{ backgroundColor: theme.colors.overlay.scrim90 }}
    >
      <CameraProcessingIndicator
        cameraMode={processingMode ?? cameraMode}
        statusLine={processingStatus}
      />
      {onCancelLoading ? (
        <View className="absolute bottom-16 left-0 right-0 flex-row justify-center">
          <Button
            label={t('common.cancel')}
            variant="outline"
            onPress={onCancelLoading}
            testID="camera-cancel-processing"
          />
        </View>
      ) : null}
    </View>
  ) : null;

  if (permissionGranted === null) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: theme.colors.background.scrim90 }}
      >
        <Text style={{ color: theme.colors.text.alwaysWhite }}>
          {t('food.aiCamera.requestingPermission')}
        </Text>
      </View>
    );
  }

  if (!permissionGranted) {
    return (
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: theme.colors.background.scrim90 }}
      >
        <Text className="mb-4 text-center text-lg" style={{ color: theme.colors.text.alwaysWhite }}>
          {t(
            permissionStatus === 'restricted'
              ? 'food.aiCamera.noCamera'
              : 'food.aiCamera.permissionRequired'
          )}
        </Text>
        <View className="w-full max-w-xs gap-3">
          {permissionStatus === 'restricted' ? null : (
            <Button
              label={t('food.aiCamera.grantPermission')}
              onPress={onRequestPermission}
              width="full"
            />
          )}
          {galleryWithoutCamera ? (
            <Button
              label={t('food.aiCamera.uploadFromGallery')}
              icon={Images}
              variant="secondary"
              width="full"
              onPress={() => runExclusive(onGalleryPress)}
              disabled={controlsLocked}
              testID="camera-gallery-without-permission"
            />
          ) : null}
          <Button label={t('common.close')} variant="outline" width="full" onPress={onClose} />
        </View>
        {galleryWithoutCamera && noticeSlot ? (
          <View className="mt-4 self-stretch">{noticeSlot}</View>
        ) : null}
        {processingOverlay}
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: theme.colors.background.scrim90 }}>
      <StatusBar animated barStyle="light-content" />
      <SafeAreaView className="flex-1" edges={['top']}>
        <View className="absolute inset-0">
          {cameraSlot}
          <LinearGradient
            colors={theme.colors.gradients.cameraOverlay}
            locations={[0, 0.5, 1]}
            style={StyleSheet.absoluteFill}
          />
          {isActionRunning ? (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: theme.colors.background.scrim90 },
              ]}
            />
          ) : null}
        </View>

        <SmartCameraTopActions
          onClose={onClose}
          centerSlot={
            controlsLocked
              ? null
              : (topCenterSlot ??
                (compactTitle ? (
                  <Text
                    className="text-center text-lg font-bold drop-shadow-md"
                    numberOfLines={1}
                    style={{ color: theme.colors.text.alwaysWhite }}
                  >
                    {compactTitle}
                  </Text>
                ) : null))
          }
          flashEnabled={flashEnabled}
          onFlashToggle={onFlashToggle}
          controlsLocked={controlsLocked}
        />

        {processingOverlay}

        <View className="relative z-10 flex-1 items-center justify-center px-6">
          {compactTitle ? null : (
            <View
              className="items-center"
              style={{ marginBottom: isSmallScreen ? 16 : 24, zIndex: 1 }}
            >
              <Text
                className="text-center text-2xl font-bold drop-shadow-md"
                style={{ color: theme.colors.text.alwaysWhite }}
              >
                {t(modeCopy.titleKey)}
              </Text>
              <Text
                className="mt-2 text-center text-sm font-medium drop-shadow-md"
                style={{ color: theme.colors.overlay.alwaysWhite70 }}
              >
                {t(subtitleKey)}
              </Text>
            </View>
          )}

          <SmartCameraFrame
            variant={cameraMode === 'barcode-scan' ? 'barcode' : 'portrait'}
            isCapturing={isActionRunning}
          />

          <View style={{ marginTop: isSmallScreen ? 12 : 20, zIndex: 1 }}>
            {statusSlot ?? (
              <View className="flex-row items-center justify-center gap-2">
                <modeCopy.HintIcon
                  size={theme.iconSize.md}
                  color={theme.colors.overlay.alwaysWhite70}
                />
                <Text
                  className="shrink text-center text-sm font-medium drop-shadow-md"
                  style={{ color: theme.colors.overlay.alwaysWhite70 }}
                >
                  {t(modeCopy.hintKey)}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View
          className="relative z-20 px-4 pt-4"
          style={{ paddingBottom: isSmallScreen ? 16 : 40 }}
        >
          {noticeSlot ? <View className="mb-4">{noticeSlot}</View> : null}

          {readoutSlot ? <View className="mb-4">{readoutSlot}</View> : null}

          {renderModePicker?.(controlsLocked)}

          <SmartCameraBottomActions
            onGalleryPress={() => runExclusive(onGalleryPress)}
            onShutterPress={onShutterPress ? () => runExclusive(onShutterPress) : undefined}
            onConfirmPress={onConfirmPress}
            bottomRightControl={bottomRightControl}
            controlsLocked={controlsLocked}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

export function SmartCameraShell(props: SmartCameraShellProps) {
  const { t } = useTranslation();

  return (
    <FullScreenModal
      visible={props.visible}
      onClose={props.onClose}
      title={t('camera.title')}
      scrollable={false}
      showHeader={false}
    >
      <SmartCameraShellBody {...props} />
      {props.permissionGranted || props.galleryWithoutCamera ? props.children : null}
    </FullScreenModal>
  );
}
