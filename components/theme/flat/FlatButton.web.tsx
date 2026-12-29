import type { ButtonProps, ButtonWidth } from 'platework/src/components/Button.web';
import {
  getButtonBorder,
  getButtonFill,
  getButtonIconInk,
  getButtonInk,
  getButtonMetrics,
} from 'platework/src/components/buttonMetrics';
import { useTheme } from 'platework/src/hooks/useTheme';
import { type CSSProperties, isValidElement, type ReactNode } from 'react';
import { type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

function getWidthStyle(width: ButtonWidth): CSSProperties {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (width) {
    case 'full':
      return { width: '100%' };
    // `overflow: hidden` on the button makes a flex item's automatic minimum width 0, so a button
    // in a two-up row shrank below its own longest word ("Confirm", "Archive") and broke it
    // across lines. `min-content` keeps the equal split while it fits and stops at the word when
    // it does not.
    case 'flex-1':
      return { flex: 1, minWidth: 'min-content' };
    case 'flex-2':
      return { flex: 2, minWidth: 'min-content' };
    default:
      return { width: 'fit-content', flexShrink: 0, maxWidth: '100%' };
  }
}

function renderIcon(
  Icon: ButtonProps['icon'],
  iconSize: number,
  iconColor: string,
  iconBgColor?: string
): ReactNode {
  if (!Icon) {
    return null;
  }

  let iconEl: ReactNode;

  if (isValidElement(Icon)) {
    iconEl = Icon;
  } else if (typeof Icon === 'function') {
    const Comp = Icon as any;
    iconEl = <Comp size={iconSize} color={iconColor} />;
  } else if (typeof Icon === 'object' && (Icon as any).render) {
    const Comp = Icon as any;
    iconEl = <Comp size={iconSize} color={iconColor} />;
  } else {
    iconEl = Icon as ReactNode;
  }

  if (iconBgColor) {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 32,
          height: 32,
          borderRadius: 9999,
          backgroundColor: iconBgColor,
          flexShrink: 0,
        }}
      >
        {iconEl}
      </span>
    );
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {iconEl}
    </span>
  );
}

export function FlatButton({
  label,
  labelAccessory,
  onPress,
  icon: Icon,
  iconBgColor,
  iconColor: customIconColor,
  iconPosition = 'left',
  size = 'md',
  width = 'auto',
  variant = 'accent',
  disabled = false,
  loading = false,
  className,
  style,
  testID,
  accessibilityLabel,
}: ButtonProps) {
  const theme = useTheme();
  const config = getButtonMetrics(theme)[size];
  const isDisabled = disabled || loading;

  const ink = getButtonInk(theme, variant, isDisabled);
  const iconColor = customIconColor ?? getButtonIconInk(theme, variant, isDisabled);
  const accessoryTextStyle = {
    color: variant === 'outline' ? theme.colors.text.tertiary : ink,
    fontSize: Math.max(theme.typography.fontSize.sm, config.fontSize - 2),
    fontWeight: theme.typography.fontWeight.medium,
    opacity: variant === 'outline' ? theme.colors.opacity.full : theme.colors.opacity.strong,
  };
  const iconEl = renderIcon(
    Icon,
    iconBgColor ? theme.iconSize.sm : config.iconSize,
    iconColor,
    iconBgColor
  );
  const border = getButtonBorder(theme, variant);
  const resolvedStyle = Array.isArray(style)
    ? (StyleSheet.flatten(style as StyleProp<ViewStyle>) as CSSProperties | undefined)
    : (style as CSSProperties | undefined);

  const buttonStyle: CSSProperties = {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: iconEl ? config.gap : 0,
    paddingTop: config.paddingVertical,
    paddingBottom: config.paddingVertical,
    paddingLeft: config.paddingHorizontal,
    paddingRight: config.paddingHorizontal,
    borderRadius: config.borderRadius,
    minHeight: config.minHeight,
    background: getButtonFill(theme, variant, isDisabled) ?? 'transparent',
    borderWidth: border.borderWidth,
    borderStyle: border.borderStyle,
    borderColor: border.borderColor,
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    opacity: isDisabled ? 0.5 : 1,
    textAlign: 'center',
    overflow: 'hidden',
    boxSizing: 'border-box',
    ...getWidthStyle(width),
    ...resolvedStyle,
  };

  return (
    <button
      aria-label={accessibilityLabel}
      onClick={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      className={className}
      style={buttonStyle}
      data-testid={testID}
    >
      {iconPosition === 'left' ? iconEl : null}
      {/*
        The label is a react-native-web Text, not a bare span: a <button> does not inherit the page
        font, so its label used to render in the browser's control font, wider than every other
        piece of text in the app.
      */}
      <Text
        style={{
          flexShrink: 1,
          minWidth: 0,
          textAlign: 'center',
          fontSize: config.fontSize,
          fontWeight: config.fontWeight,
          color: ink,
        }}
      >
        {loading ? '…' : label}
        {!loading && labelAccessory ? (
          <Text style={accessoryTextStyle}>{`  ${labelAccessory}`}</Text>
        ) : null}
      </Text>
      {iconPosition === 'right' ? iconEl : null}
    </button>
  );
}
