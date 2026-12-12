import { Images, Lightbulb, LightbulbOff, Search, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type SmartCameraRoundButtonProps = {
  accessibilityLabel: string;
  children: (ink: string) => ReactNode;
  disabled?: boolean;
  onPress: () => void;
  opacity?: number;
  selected?: boolean;
  size?: 'sm' | 'md';
  tone?: ToneName;
  tilt?: number;
};

const BUTTON_SIZE = { sm: 40, md: 48 };
const SHUTTER_SIZE = 80;
const SHUTTER_CORE_SIZE = 50;

function PlatedCameraButton({
  accessibilityLabel,
  children,
  disabled = false,
  onPress,
  opacity,
  selected = false,
  size = 'sm',
  tone = 'paper',
  tilt = 0,
}: SmartCameraRoundButtonProps) {
  const theme = useTheme();
  const press = usePressTravel();
  const toneName = selected ? 'primary' : tone;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      disabled={disabled}
      style={{
        transform: [{ rotate: `${tilt}deg` }],
        ...(opacity === undefined ? {} : { opacity }),
      }}
    >
      <SkinSurface
        tone={toneName}
        plate="sm"
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.control}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          height: BUTTON_SIZE[size],
          justifyContent: 'center',
          width: BUTTON_SIZE[size],
        }}
      >
        {children(theme.skin.tones?.[toneName].ink ?? theme.colors.text.alwaysWhite)}
      </SkinSurface>
    </Pressable>
  );
}

export function SmartCameraRoundButton(props: SmartCameraRoundButtonProps) {
  const theme = useTheme();
  const {
    accessibilityLabel,
    children,
    disabled = false,
    onPress,
    opacity,
    selected = false,
    size = 'sm',
  } = props;

  if (isPlated(theme.skin)) {
    return <PlatedCameraButton {...props} />;
  }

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
      {children(selected ? theme.colors.text.onAccent : theme.colors.text.alwaysWhite)}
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
      tone="orange"
      tilt={3}
    >
      {(ink) => <Search size={theme.iconSize.lg} color={ink} />}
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
      <SmartCameraRoundButton
        accessibilityLabel={t('common.close')}
        onPress={onClose}
        tone="pink"
        tilt={-3}
      >
        {(ink) => <X size={theme.iconSize.lg} color={ink} />}
      </SmartCameraRoundButton>

      {onFlashToggle ? (
        <SmartCameraRoundButton
          accessibilityLabel={t(
            flashEnabled ? 'common.a11y.turnFlashOff' : 'common.a11y.turnFlashOn'
          )}
          onPress={onFlashToggle}
          disabled={controlsLocked}
          opacity={controlsLocked ? theme.colors.opacity.medium : 1}
          tone={flashEnabled ? 'yellow' : 'cyan'}
          tilt={3}
        >
          {(ink) =>
            flashEnabled ? (
              <Lightbulb size={theme.iconSize.lg} color={ink} />
            ) : (
              <LightbulbOff size={theme.iconSize.lg} color={ink} />
            )
          }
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

function GalleryButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t('common.a11y.chooseFromGallery');
  const opacity = disabled ? theme.colors.opacity.medium : 1;

  if (isPlated(theme.skin)) {
    return (
      <SmartCameraRoundButton
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        opacity={opacity}
        size="md"
        tone="cyan"
        tilt={-3}
      >
        {(ink) => <Images size={theme.iconSize.lg} color={ink} />}
      </SmartCameraRoundButton>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-12 w-12 items-center justify-center rounded-control active:scale-95"
      style={[
        {
          backgroundColor: theme.colors.background.scrim80,
          borderWidth: theme.borderWidth.thin,
          borderColor: theme.colors.background.ink20,
        },
        { opacity },
      ]}
      disabled={disabled}
      onPress={onPress}
    >
      <Images size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
    </Pressable>
  );
}

function PlatedShutterButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const press = usePressTravel();
  const faceSize = SHUTTER_SIZE - theme.skin.plateOffset.md;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.a11y.takePhoto')}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      disabled={disabled}
      style={{ opacity: disabled ? theme.colors.opacity.strong : 1 }}
    >
      <SkinSurface
        tone="yellow"
        plate="md"
        outline="strong"
        tier="rect"
        radius={theme.borderRadius.full}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          height: faceSize,
          justifyContent: 'center',
          width: faceSize,
        }}
      >
        <View
          className="rounded-full"
          style={{
            backgroundColor: theme.skin.tones?.paper.fill,
            borderColor: theme.skin.outlineColor,
            borderWidth: theme.skin.outline.strong,
            height: SHUTTER_CORE_SIZE,
            width: SHUTTER_CORE_SIZE,
          }}
        />
      </SkinSurface>
    </Pressable>
  );
}

function ShutterButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedShutterButton disabled={disabled} onPress={onPress} />;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.a11y.takePhoto')}
      onPress={onPress}
      disabled={disabled}
      className="h-20 w-20 items-center justify-center rounded-full active:scale-95"
      style={{
        borderWidth: theme.borderWidth.thick,
        borderColor: theme.colors.text.alwaysWhite,
        opacity: disabled ? theme.colors.opacity.strong : 1,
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
  );
}

export function SmartCameraBottomActions({
  bottomRightControl,
  controlsLocked,
  onGalleryPress,
  onShutterPress,
}: SmartCameraBottomActionsProps) {
  return (
    <View className="flex-row items-center px-2">
      <View className="flex-1 items-start">
        <GalleryButton disabled={controlsLocked} onPress={onGalleryPress} />
      </View>

      {onShutterPress ? (
        <ShutterButton disabled={controlsLocked} onPress={onShutterPress} />
      ) : (
        <View className="h-20 w-20" />
      )}

      <View className="flex-1 items-end">
        {bottomRightControl ?? <View className="h-12 w-12" />}
      </View>
    </View>
  );
}
