import classNames from 'classnames';
import type { LucideIcon } from 'lucide-react-native';
import { forwardRef, ReactNode, useImperativeHandle, useMemo, useRef } from 'react';
import {
  Animated,
  type InputModeOptions,
  Platform,
  Text,
  TextInput as RNTextInput,
  type TextInputInstance,
  View,
} from 'react-native';

import { useTheme } from '@/hooks/useTheme';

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
      editable = true,
      maxLength,
      error,
    },
    ref
  ) => {
    const theme = useTheme();
    const inputRef = useRef<TextInputInstance>(null);

    useImperativeHandle(ref, () => inputRef.current!);

    const focusAnim = useMemo(() => new Animated.Value(0), []);

    const handleFocus = () => {
      Animated.timing(focusAnim, {
        toValue: 1,
        duration: ANIMATION_DURATION,
        useNativeDriver: false, // Color animations need JS driver
      }).start();
      onFocus?.();
    };

    const handleBlur = () => {
      Animated.timing(focusAnim, {
        toValue: 0,
        duration: ANIMATION_DURATION,
        useNativeDriver: false,
      }).start();
      onBlur?.();
    };

    const focusBorderColor = focusAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [theme.colors.background.ink10, theme.colors.accent.primary],
    });
    const borderColor = error ? theme.colors.status.error : focusBorderColor;

    const labelColor = focusAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [theme.colors.text.secondary, theme.colors.accent.primary],
    });

    let trailing: ReactNode = null;
    if (action) {
      trailing = (
        <View
          className={classNames('absolute right-2 justify-center', {
            'bottom-0 top-0': !multiline,
            'top-1.5': multiline,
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
            'bottom-0 top-0': !multiline,
            'top-3': multiline,
          })}
        >
          {icon}
        </View>
      );
    }

    return (
      <View className="flex-col gap-1.5">
        <View className="flex-row items-center">
          {Platform.OS === 'web' ? (
            <Text className="text-sm font-medium text-text-secondary">{label}</Text>
          ) : (
            <Animated.Text className="text-sm font-medium" style={{ color: labelColor }}>
              {label}
            </Animated.Text>
          )}
          {required ? <Text className="ml-1 text-sm font-medium text-status-error">*</Text> : null}
        </View>
        {Platform.OS === 'web' ? (
          <View
            className={classNames(
              'w-full flex-row rounded-control border bg-bg-card px-4',
              {
                'min-h-12 items-start py-3': multiline,
                'h-12 items-center': !multiline,
              },
              error ? 'border-status-error' : 'border-ink/10 focus-within:border-accent-primary'
            )}
          >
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
              onFocus={() => {
                handleFocus();
                if (Platform.OS === 'android' && selectTextOnFocus) {
                  inputRef.current?.setSelection(0, value?.length ?? 0);
                }
              }}
              onBlur={handleBlur}
              style={{ borderWidth: theme.borderWidth.none, minWidth: 0 }}
              selectTextOnFocus={Platform.select({ ios: selectTextOnFocus, default: false })}
              multiline={multiline}
              numberOfLines={multiline ? numberOfLines : undefined}
              textAlignVertical={multiline ? 'top' : 'center'}
              editable={editable}
              maxLength={maxLength}
            />
            {trailing}
          </View>
        ) : (
          <Animated.View
            className={classNames('w-full flex-row rounded-control border bg-bg-card px-4', {
              'min-h-12 items-start py-3': multiline,
              'h-12 items-center': !multiline,
            })}
            style={{ borderColor }}
          >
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
              onFocus={() => {
                handleFocus();
                if (Platform.OS === 'android' && selectTextOnFocus) {
                  inputRef.current?.setSelection(0, value?.length ?? 0);
                }
              }}
              onBlur={handleBlur}
              style={{ borderWidth: theme.borderWidth.none, minWidth: 0 }}
              selectTextOnFocus={Platform.select({ ios: selectTextOnFocus, default: false })}
              multiline={multiline}
              numberOfLines={multiline ? numberOfLines : undefined}
              textAlignVertical={multiline ? 'top' : 'center'}
              editable={editable}
              maxLength={maxLength}
            />
            {trailing}
          </Animated.View>
        )}
        <FieldError message={error} />
      </View>
    );
  }
);
