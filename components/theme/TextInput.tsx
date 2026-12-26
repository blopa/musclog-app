import classNames from 'classnames';
import type { LucideIcon } from 'lucide-react-native';
import { forwardRef, ReactNode, useImperativeHandle, useRef, useState } from 'react';
import {
  type InputModeOptions,
  Platform,
  Text,
  TextInput as RNTextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { FieldError } from './FieldError';
import { IconButton } from './IconButton';

export type TextInputAction = {
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
};

type TestInputProps = {
  label: ReactNode;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'numeric';
  inputMode?: InputModeOptions;
  icon?: ReactNode;
  action?: TextInputAction;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  required?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  selectTextOnFocus?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  fixedLines?: number;
  editable?: boolean;
  maxLength?: number;
  error?: string | null;
};

const ANIMATION_DURATION = 100;

export const TextInput = forwardRef<TextInputInstance, TestInputProps>(
  (
    {
      label,
      value,
      onChangeText,
      placeholder,
      inputMode,
      keyboardType = 'default',
      icon,
      action,
      secureTextEntry,
      autoCapitalize,
      onFocus,
      onBlur,
      required = false,
      selectTextOnFocus = true,
      multiline = false,
      numberOfLines = 4,
      fixedLines,
      editable = true,
      maxLength,
      error,
    },
    ref
  ) => {
    const theme = useTheme();
    const isMultiline = multiline || fixedLines !== undefined;
    const { skin } = theme;
    const { fontScale } = useWindowDimensions();
    const lineHeight = theme.typography.fontSize.sm * theme.typography.lineHeight.normal;
    const inputRef = useRef<TextInputInstance>(null);
    const [focused, setFocused] = useState(false);

    useImperativeHandle(ref, () => inputRef.current!);

    const focus = useSharedValue(0);
    const accent = theme.colors.accent.primary;
    const idleBorder = theme.colors.background.ink10;
    const idleLabel = theme.colors.text.secondary;
    const errorBorder = error ? theme.colors.status.error : null;

    const borderStyle = useAnimatedStyle(() => ({
      borderColor: errorBorder ?? interpolateColor(focus.get(), [0, 1], [idleBorder, accent]),
    }));
    const labelStyle = useAnimatedStyle(() => ({
      color: interpolateColor(focus.get(), [0, 1], [idleLabel, accent]),
    }));

    const handleFocus = () => {
      setFocused(true);
      focus.set(withTiming(1, { duration: ANIMATION_DURATION }));
      onFocus?.();
      if (Platform.OS === 'android' && selectTextOnFocus) {
        inputRef.current?.setSelection(0, value?.length ?? 0);
      }
    };

    const handleBlur = () => {
      setFocused(false);
      focus.set(withTiming(0, { duration: ANIMATION_DURATION }));
      onBlur?.();
    };

    let trailing: ReactNode = null;
    if (action) {
      trailing = (
        <View
          className={classNames('absolute right-2 justify-center', {
            'bottom-0 top-0': !isMultiline,
            'top-1.5': isMultiline,
          })}
        >
          <IconButton
            icon={action.icon}
            accessibilityLabel={action.accessibilityLabel}
            onPress={action.onPress}
            size="sm"
            variant="ghost"
            color={action.color ?? theme.colors.text.secondary}
          />
        </View>
      );
    } else if (icon) {
      trailing = (
        <View
          className={classNames('absolute right-4 justify-center', {
            'bottom-0 top-0': !isMultiline,
            'top-3': isMultiline,
          })}
        >
          {icon}
        </View>
      );
    }

    const containerClassName = classNames(
      'w-full flex-row rounded-control border bg-bg-card px-4',
      {
        'min-h-12 items-start py-3': isMultiline,
        'h-12 items-center': !isMultiline,
      }
    );

    const field = (
      <>
        <RNTextInput
          ref={inputRef}
          accessibilityLabel={typeof label === 'string' ? label : undefined}
          className="flex-1 border-none bg-transparent p-0 pr-10 text-text-primary"
          placeholder={placeholder}
          placeholderTextColor={theme.colors.text.tertiary}
          value={value}
          onChangeText={onChangeText}
          inputMode={inputMode}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          onFocus={handleFocus}
          onBlur={handleBlur}
          style={[
            { borderWidth: theme.borderWidth.none, minWidth: 0 },
            fixedLines
              ? {
                  fontSize: theme.typography.fontSize.sm,
                  lineHeight,
                  height: fixedLines * lineHeight * fontScale,
                }
              : null,
          ]}
          selectTextOnFocus={Platform.select({ ios: selectTextOnFocus, default: false })}
          multiline={isMultiline}
          numberOfLines={isMultiline ? (fixedLines ?? numberOfLines) : undefined}
          textAlignVertical={isMultiline ? 'top' : 'center'}
          editable={editable}
          maxLength={maxLength}
        />
        {trailing}
      </>
    );

    let labelNode: ReactNode;
    if (Platform.OS === 'web' || isPlated(skin)) {
      labelNode = <Text className="text-sm font-medium text-text-secondary">{label}</Text>;
    } else {
      labelNode = (
        <Animated.Text className="text-sm font-medium" style={labelStyle}>
          {label}
        </Animated.Text>
      );
    }

    let box: ReactNode;
    if (isPlated(skin)) {
      box = (
        <FieldSurface
          focused={focused}
          invalid={Boolean(error)}
          faceClassName={classNames(
            'w-full flex-row px-4',
            isMultiline ? 'min-h-12 items-start py-3' : 'h-12 items-center'
          )}
        >
          {field}
        </FieldSurface>
      );
    } else if (Platform.OS === 'web') {
      box = (
        <View
          className={classNames(
            containerClassName,
            error ? 'border-status-error' : 'border-ink/10 focus-within:border-accent-primary'
          )}
        >
          {field}
        </View>
      );
    } else {
      box = (
        <Animated.View className={containerClassName} style={borderStyle}>
          {field}
        </Animated.View>
      );
    }

    return (
      <View className="flex-col gap-1.5">
        <View className="flex-row items-center">
          {labelNode}
          {required ? <Text className="ml-1 text-sm font-medium text-status-error">*</Text> : null}
        </View>
        {box}
        <FieldError message={error} />
      </View>
    );
  }
);

TextInput.displayName = 'TextInput';
