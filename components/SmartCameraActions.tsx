import { Images, Lightbulb, LightbulbOff, Search, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
type SmartCameraRoundButtonProps = {
  accessibilityLabel: string;
  children: ReactNode;
  disabled?: boolean;
  onPress: () => void;
  opacity?: number;
  selected?: boolean;
  size?: 'sm' | 'md';
};

export function SmartCameraRoundButton({
  accessibilityLabel,
  children,
  disabled = false,
  onPress,
  opacity,
  selected = false,
  size = 'sm',
}: SmartCameraRoundButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      className={`${size === 'sm' ? 'h-10 w-10' : 'h-12 w-12'} items-center justify-center rounded-full`}
      style={{
        backgroundColor: selected ? theme.colors.accent.primary : theme.colors.background.scrim80,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.overlay.alwaysWhite20,
        ...(opacity === undefined ? {} : { opacity }),
      }}
    >
      {children}
    </Pressable>
  );
}

export function SmartCameraTextSearchButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <SmartCameraRoundButton
      size="md"
      accessibilityLabel={t('food.aiCamera.barcodeTextSearchTitle')}
      onPress={onPress}
    >
      <Search size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
    </SmartCameraRoundButton>
  );
}

export function SmartCameraPlaceholder() {
  const theme = useTheme();

  return <View style={{ backgroundColor: theme.colors.background.tint, flex: 1 }} />;
}

type SmartCameraTopActionsProps = {
  onClose: () => void;
  flashEnabled?: boolean;
  onFlashToggle?: () => void;
  controlsLocked?: boolean;
};

export function SmartCameraTopActions({
  controlsLocked = false,
  flashEnabled = false,
  onClose,
  onFlashToggle,
}: SmartCameraTopActionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View className="relative z-20 flex-row items-center justify-between px-4 pb-2 pt-4">
      <SmartCameraRoundButton accessibilityLabel={t('common.close')} onPress={onClose}>
        <X size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
      </SmartCameraRoundButton>

      {onFlashToggle ? (
        <SmartCameraRoundButton
          accessibilityLabel={t(
            flashEnabled ? 'common.a11y.turnFlashOff' : 'common.a11y.turnFlashOn'
          )}
          onPress={onFlashToggle}
          disabled={controlsLocked}
          opacity={controlsLocked ? theme.colors.opacity.medium : 1}
        >
          {flashEnabled ? (
            <Lightbulb size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
          ) : (
            <LightbulbOff size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
          )}
        </SmartCameraRoundButton>
      ) : null}
    </View>
  );
}

type SmartCameraBottomActionsProps = {
  onGalleryPress: () => void;
  onShutterPress?: () => void;
  bottomRightControl?: ReactNode;
  controlsLocked: boolean;
};

export function SmartCameraBottomActions({
  bottomRightControl,
  controlsLocked,
  onGalleryPress,
  onShutterPress,
}: SmartCameraBottomActionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View className="flex-row items-center px-2">
      <View className="flex-1 items-start">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.chooseFromGallery')}
          className="h-12 w-12 items-center justify-center rounded-control active:scale-95"
          style={[
            {
              backgroundColor: theme.colors.background.scrim80,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.background.ink20,
            },
            { opacity: controlsLocked ? theme.colors.opacity.medium : 1 },
          ]}
          disabled={controlsLocked}
          onPress={onGalleryPress}
        >
          <Images size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
        </Pressable>
      </View>

      {onShutterPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.takePhoto')}
          onPress={onShutterPress}
          disabled={controlsLocked}
          className="h-20 w-20 items-center justify-center rounded-full active:scale-95"
          style={{
            borderWidth: theme.borderWidth.thick,
            borderColor: theme.colors.text.alwaysWhite,
            opacity: controlsLocked ? theme.colors.opacity.strong : 1,
          }}
        >
          <View
            className="absolute inset-0 rounded-full"
            style={{
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.background.scrim20,
            }}
          />
          <View
            className="h-16 w-16 rounded-full bg-white"
            style={{ backgroundColor: theme.colors.text.alwaysWhite }}
          />
        </Pressable>
      ) : (
        <View className="h-20 w-20" />
      )}

      <View className="flex-1 items-end">
        {bottomRightControl ?? <View className="h-12 w-12" />}
      </View>
    </View>
  );
}
