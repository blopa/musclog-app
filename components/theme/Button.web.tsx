import { LucideIcon } from 'lucide-react-native';
import { isValidElement, ReactNode } from 'react';
import { Text, type ViewStyle } from 'react-native';

import {
  type ButtonSize,
  type ButtonVariant,
  getButtonBorder,
  getButtonFill,
  getButtonIconInk,
  getButtonInk,
  getButtonMetrics,
} from '@/components/theme/buttonMetrics';
import { SkinButton } from '@/components/theme/SkinButton';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type ThemeButtonWidth = 'full' | 'flex-1' | 'flex-2' | 'auto';

type ThemeButtonProps = {
  label: string;
  labelAccessory?: string;
  onPress?: () => void;
  iconBgColor?: string;
  iconColor?: string;
  icon?: LucideIcon | ReactNode | ((props: { size?: number; color?: string }) => ReactNode);
  iconPosition?: 'left' | 'right';
  size?: ButtonSize;
  width?: ThemeButtonWidth;
  variant?: ButtonVariant;
  platedTone?: Exclude<ToneName, 'dark'>;
  stickerTone?: Exclude<ToneName, 'dark'>;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  style?: React.CSSProperties;
  testID?: string;
  accessibilityLabel?: string;
};

function getWidthStyle(width: ThemeButtonWidth): React.CSSProperties {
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
      return { alignSelf: 'flex-start', flexShrink: 0, maxWidth: '100%' };
  }
}

function renderIcon(
  Icon: ThemeButtonProps['icon'],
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

function FlatButton({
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
  style,
  testID,
  accessibilityLabel,
}: ThemeButtonProps) {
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

  const buttonStyle: React.CSSProperties = {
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
    ...(style as React.CSSProperties | undefined),
  };

  return (
    <button
      aria-label={accessibilityLabel}
      onClick={isDisabled ? undefined : onPress}
      disabled={isDisabled}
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

export function Button(props: ThemeButtonProps) {
  const { skin } = useTheme();

  if (isPlated(skin)) {
    const { style, ...rest } = props;

    return <SkinButton {...rest} style={style as ViewStyle | undefined} />;
  }

  return <FlatButton {...props} />;
}
