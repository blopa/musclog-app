import classNames from 'classnames';
import type { TextInputBoxProps, TextInputLabelProps } from 'platework/src/components/TextInput';
import { useTheme } from 'platework/src/hooks/useTheme';
import { useEffect } from 'react';
import { Platform, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const ANIMATION_DURATION = 100;

function NativeFlatTextInputLabel({ children, focused, className, style }: TextInputLabelProps) {
  const theme = useTheme();
  const focus = useSharedValue(focused ? 1 : 0);
  const accent = theme.colors.accent.primary;
  const idleLabel = theme.colors.text.secondary;

  useEffect(() => {
    focus.set(withTiming(focused ? 1 : 0, { duration: ANIMATION_DURATION }));
  }, [focused, focus]);

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(focus.get(), [0, 1], [idleLabel, accent]),
  }));

  return (
    <Animated.Text
      className={classNames('text-sm font-medium', className)}
      style={[labelStyle, style]}
    >
      {children}
    </Animated.Text>
  );
}

export function FlatTextInputLabel(props: TextInputLabelProps) {
  if (Platform.OS === 'web') {
    return (
      <Text
        className={classNames('text-sm font-medium text-text-secondary', props.className)}
        style={props.style}
      >
        {props.children}
      </Text>
    );
  }

  return <NativeFlatTextInputLabel {...props} />;
}

function NativeFlatTextInputBox({
  focused,
  invalid,
  multiline,
  children,
  className,
  style,
}: TextInputBoxProps) {
  const theme = useTheme();
  const focus = useSharedValue(focused ? 1 : 0);
  const accent = theme.colors.accent.primary;
  const idleBorder = theme.colors.background.ink10;
  const errorBorder = invalid ? theme.colors.status.error : null;

  useEffect(() => {
    focus.set(withTiming(focused ? 1 : 0, { duration: ANIMATION_DURATION }));
  }, [focused, focus]);

  const borderStyle = useAnimatedStyle(() => ({
    borderColor: errorBorder ?? interpolateColor(focus.get(), [0, 1], [idleBorder, accent]),
  }));

  const containerClassName = classNames(
    'w-full flex-row rounded-control border bg-bg-card px-4',
    {
      'min-h-12 items-start py-3': multiline,
      'h-12 items-center': !multiline,
    },
    className
  );

  return (
    <Animated.View className={containerClassName} style={[borderStyle, style]}>
      {children}
    </Animated.View>
  );
}

export function FlatTextInputBox(props: TextInputBoxProps) {
  if (Platform.OS === 'web') {
    const containerClassName = classNames(
      'w-full flex-row rounded-control border bg-bg-card px-4',
      {
        'min-h-12 items-start py-3': props.multiline,
        'h-12 items-center': !props.multiline,
      },
      props.invalid ? 'border-status-error' : 'border-ink/10 focus-within:border-accent-primary',
      props.className
    );

    return (
      <View className={containerClassName} style={props.style}>
        {props.children}
      </View>
    );
  }

  return <NativeFlatTextInputBox {...props} />;
}
