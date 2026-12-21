import { type ReactNode } from 'react';
import { Pressable, Text, type TextStyle, View, type ViewStyle } from 'react-native';

import { FlexRules } from '@/components/skin/FlexRules';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { type ButtonIcon, renderButtonIcon } from '@/components/theme/buttonIcon';
import {
  BUTTON_WIDTH_CLASSES,
  type ButtonSize,
  type ButtonVariant,
  getButtonMetrics,
  getButtonSkinLook,
} from '@/components/theme/buttonMetrics';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

export type SkinButtonProps = {
  label: string;
  labelAccessory?: string;
  onPress?: () => void;
  iconBgColor?: string;
  iconColor?: string;
  icon?: ButtonIcon;
  iconPosition?: 'left' | 'right';
  size?: ButtonSize;
  width?: keyof typeof BUTTON_WIDTH_CLASSES;
  variant?: ButtonVariant;
  platedTone?: Exclude<ToneName, 'dark'>;
  stickerTone?: Exclude<ToneName, 'dark'>;
  disabled?: boolean;
  loading?: boolean;
  presentationOnly?: boolean;
  style?: ViewStyle;
  testID?: string;
  accessibilityLabel?: string;
};

export function SkinButton({
  label,
  labelAccessory,
  onPress,
  icon,
  iconBgColor,
  iconColor: customIconColor,
  iconPosition = 'left',
  size = 'md',
  width = 'auto',
  variant = 'accent',
  platedTone,
  stickerTone,
  disabled = false,
  loading = false,
  presentationOnly = false,
  style,
  testID,
  accessibilityLabel,
}: SkinButtonProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const metrics = getButtonMetrics(theme)[size];
  const press = usePressTravel();
  const isDisabled = disabled || loading;
  const baseLook = getButtonSkinLook(variant, size, isDisabled);
  const look =
    platedTone && !isDisabled
      ? {
          tone: platedTone,
          plate: size === 'sm' ? ('sm' as const) : ('md' as const),
          tier: stickerTone ? ('slab' as const) : baseLook.tier,
        }
      : stickerTone
        ? { ...baseLook, tier: 'slab' as const }
        : baseLook;
  const { skin } = theme;

  let ink = isPlated(skin) ? skin.tones[look.tone].ink : theme.colors.text.primary;
  if (isDisabled) {
    ink = theme.colors.text.primary30;
  } else if (!platedTone && variant === 'roseOutline') {
    ink = theme.colors.rose.brand;
  }

  const useStickerIcon = Boolean(stickerTone) && !isDisabled && !loading && icon != null;
  const stickerSize = theme.iconSize.lg;
  const iconSize = iconBgColor ? theme.iconSize.sm : metrics.iconSize;
  const iconElement: ReactNode = useStickerIcon ? (
    <Sticker tone={stickerTone} size={stickerSize} tilt={-6}>
      {(stickerInk) => renderButtonIcon(icon, theme.iconSize.sm, stickerInk, undefined, false)}
    </Sticker>
  ) : (
    renderButtonIcon(
      icon,
      iconSize,
      platedTone ? ink : (customIconColor ?? ink),
      iconBgColor,
      loading
    )
  );
  const hasIcon = iconElement != null;
  const showBalanceSpacer = hasIcon && width !== 'auto';
  const spacerWidth =
    useStickerIcon && isPlated(skin) ? stickerSize + skin.plateOffset.sm : iconSize;

  const accessoryTextStyle: TextStyle = {
    color: ink,
    fontSize: Math.max(theme.typography.fontSize.sm, metrics.fontSize - 2),
    fontWeight: theme.typography.fontWeight.medium,
    opacity: theme.colors.opacity.strong,
  };

  const iconChild = hasIcon ? (
    <View className="shrink-0 items-center justify-center">{iconElement}</View>
  ) : null;

  const face = (
    <SkinSurface
      tone={look.tone}
      plate={look.plate}
      tier={look.tier}
      seed={label}
      cutScale={0.5}
      radius={metrics.borderRadius}
      press={presentationOnly ? undefined : press.progress}
      style={{ flexGrow: 1, ...(isDisabled ? { opacity: theme.colors.opacity.strong } : {}) }}
      faceStyle={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: hasIcon ? metrics.gap : 0,
        justifyContent: 'center',
        minHeight: metrics.minHeight,
        paddingHorizontal: metrics.paddingHorizontal,
        paddingVertical: metrics.paddingVertical,
        ...(isDisabled ? { borderStyle: 'dashed' } : null),
        ...(width === 'auto' ? null : { width: '100%' }),
      }}
    >
      {iconPosition === 'left' ? iconChild : null}
      {showBalanceSpacer && iconPosition === 'right' ? (
        <View style={{ width: spacerWidth, flexShrink: 0 }} />
      ) : null}
      <View
        style={{
          ...(showBalanceSpacer ? { flex: 1 } : null),
          alignItems: 'center',
          flexShrink: 1,
          maxWidth: '100%',
          minWidth: 0,
        }}
      >
        <Text
          style={[
            displayFont,
            {
              color: ink,
              flexShrink: 1,
              fontSize: metrics.fontSize,
              fontWeight: theme.typography.fontWeight.bold,
              textAlign: 'center',
            },
          ]}
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {label}
          {labelAccessory ? <Text style={accessoryTextStyle}>{`  ${labelAccessory}`}</Text> : null}
        </Text>
      </View>
      {showBalanceSpacer && iconPosition === 'left' ? (
        <View style={{ width: spacerWidth, flexShrink: 0 }} />
      ) : null}
      {iconPosition === 'right' ? iconChild : null}
    </SkinSurface>
  );

  const containerStyle: ViewStyle = {
    alignSelf: 'flex-start',
    ...(width === 'auto' ? { flexShrink: 0 } : null),
    ...style,
  };

  return (
    <FlexRules mode="strict">
      {presentationOnly ? (
        <View className={BUTTON_WIDTH_CLASSES[width]} style={containerStyle} testID={testID}>
          {face}
        </View>
      ) : isDisabled ? (
        <View
          className={BUTTON_WIDTH_CLASSES[width]}
          style={containerStyle}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled: true, busy: loading }}
          testID={testID}
        >
          {face}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          testID={testID}
          className={BUTTON_WIDTH_CLASSES[width]}
          style={({ pressed }) => [
            containerStyle,
            pressed && look.plate === 'none' ? { opacity: theme.colors.opacity.strong } : null,
          ]}
          onPress={onPress}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
        >
          {face}
        </Pressable>
      )}
    </FlexRules>
  );
}
