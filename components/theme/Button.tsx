import { useState } from 'react';
import { Pressable, Text, TextStyle, View, ViewStyle } from 'react-native';

import { type ButtonIcon, renderButtonIcon } from '@/components/theme/buttonIcon';
import {
  BUTTON_WIDTH_CLASSES,
  type ButtonSize,
  type ButtonVariant,
  getButtonBorder,
  getButtonFill,
  getButtonIconInk,
  getButtonInk,
  getButtonMetrics,
} from '@/components/theme/buttonMetrics';
import { SkinButton } from '@/components/theme/SkinButton';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type ThemeButtonWidth = 'full' | 'flex-1' | 'flex-2' | 'auto';

type ThemeButtonProps = {
  label: string;
  labelAccessory?: string;
  onPress?: () => void;
  iconBgColor?: string;
  iconColor?: string;
  icon?: ButtonIcon;
  iconPosition?: 'left' | 'right';
  size?: ButtonSize;
  width?: ThemeButtonWidth;
  variant?: ButtonVariant;
  platedTone?: Exclude<ToneName, 'dark'>;
  stickerTone?: Exclude<ToneName, 'dark'>;
  disabled?: boolean;
  loading?: boolean;
  presentationOnly?: boolean;
  className?: string;
  style?: ViewStyle;
  testID?: string;
  accessibilityLabel?: string;
};

function FlatButton({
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
  disabled = false,
  loading = false,
  presentationOnly = false,
  style,
  testID,
  accessibilityLabel,
}: ThemeButtonProps) {
  const theme = useTheme();
  const metrics = getButtonMetrics(theme)[size];
  const ripple = usePressRipple();
  const [isPressed, setIsPressed] = useState(false);
  const isDisabled = disabled || loading;
  const isOutlined = variant === 'outline' || variant === 'roseOutline';

  const ink = getButtonInk(theme, variant, isDisabled);
  const iconSize = iconBgColor ? theme.iconSize.sm : metrics.iconSize;
  const iconElement = renderButtonIcon(
    icon,
    iconSize,
    customIconColor ?? getButtonIconInk(theme, variant, isDisabled),
    iconBgColor,
    loading
  );
  const iconRowChild =
    iconElement != null ? (
      <View className="shrink-0 items-center justify-center">{iconElement}</View>
    ) : null;
  const showBalanceSpacer = iconRowChild != null && width !== 'auto';

  let pressedFill: string | undefined;
  if (isPressed) {
    pressedFill = isOutlined ? theme.colors.background.ink5 : theme.colors.background.scrim10;
  }

  const accessoryTextStyle: TextStyle = {
    color: variant === 'outline' ? theme.colors.text.tertiary : ink,
    fontSize: Math.max(theme.typography.fontSize.sm, metrics.fontSize - 2),
    fontWeight: theme.typography.fontWeight.medium,
    opacity: variant === 'outline' ? theme.colors.opacity.full : theme.colors.opacity.strong,
  };

  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: iconRowChild ? metrics.gap : 0,
        minHeight: metrics.minHeight,
        paddingVertical: metrics.paddingVertical,
        paddingHorizontal: metrics.paddingHorizontal,
        backgroundColor: pressedFill,
        ...(width === 'auto' ? {} : { width: '100%' }),
      }}
    >
      {iconPosition === 'left' ? iconRowChild : null}
      {showBalanceSpacer && iconPosition === 'right' ? (
        <View style={{ width: iconSize, flexShrink: 0 }} />
      ) : null}
      <View
        style={{
          ...(showBalanceSpacer ? { flex: 1 } : {}),
          flexShrink: 1,
          minWidth: 0,
          maxWidth: '100%',
          alignItems: 'center',
        }}
      >
        <Text
          style={{
            fontSize: metrics.fontSize,
            fontWeight: metrics.fontWeight,
            color: ink,
            textAlign: 'center',
            flexShrink: 1,
          }}
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {label}
          {labelAccessory ? <Text style={accessoryTextStyle}>{`  ${labelAccessory}`}</Text> : null}
        </Text>
      </View>
      {showBalanceSpacer && iconPosition === 'left' ? (
        <View style={{ width: iconSize, flexShrink: 0 }} />
      ) : null}
      {iconPosition === 'right' ? iconRowChild : null}
    </View>
  );

  const buttonStyle: ViewStyle = {
    ...getButtonBorder(theme, variant),
    borderRadius: metrics.borderRadius,
    backgroundColor: getButtonFill(theme, variant, isDisabled),
    overflow: 'hidden',
    alignSelf: 'flex-start',
    minHeight: metrics.minHeight,
    ...(width === 'auto' ? { flexShrink: 0 } : {}),
    ...style,
  };

  if (presentationOnly) {
    return (
      <View className={BUTTON_WIDTH_CLASSES[width]} style={buttonStyle} testID={testID}>
        {content}
      </View>
    );
  }

  if (isDisabled) {
    return (
      <View
        className={BUTTON_WIDTH_CLASSES[width]}
        style={buttonStyle}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: true, busy: loading }}
        testID={testID}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      className={BUTTON_WIDTH_CLASSES[width]}
      style={buttonStyle}
      onPress={onPress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      {...ripple}
    >
      {content}
    </Pressable>
  );
}

export function Button(props: ThemeButtonProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <SkinButton {...props} /> : <FlatButton {...props} />;
}
