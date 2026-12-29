import type { ButtonProps } from 'platework/src/components/Button';
import { renderButtonIcon } from 'platework/src/components/buttonIcon';
import {
  BUTTON_WIDTH_CLASSES,
  getButtonBorder,
  getButtonFill,
  getButtonIconInk,
  getButtonInk,
  getButtonMetrics,
} from 'platework/src/components/buttonMetrics';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { useTheme } from 'platework/src/hooks/useTheme';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, type TextStyle, View, type ViewStyle } from 'react-native';

export function FlatButton({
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
  className,
  style,
  testID,
  accessibilityLabel,
}: ButtonProps) {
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

  const buttonClassName = className
    ? `${BUTTON_WIDTH_CLASSES[width]} ${className}`.trim()
    : BUTTON_WIDTH_CLASSES[width];

  const buttonStyle: ViewStyle = {
    ...getButtonBorder(theme, variant),
    borderRadius: metrics.borderRadius,
    backgroundColor: getButtonFill(theme, variant, isDisabled),
    overflow: 'hidden',
    alignSelf: 'flex-start',
    minHeight: metrics.minHeight,
    ...(width === 'auto' ? { flexShrink: 0 } : {}),
    ...(StyleSheet.flatten(style) as ViewStyle | undefined),
  };

  if (presentationOnly) {
    return (
      <View className={buttonClassName} style={buttonStyle} testID={testID}>
        {content}
      </View>
    );
  }

  if (isDisabled) {
    return (
      <View
        className={buttonClassName}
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
      className={buttonClassName}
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
