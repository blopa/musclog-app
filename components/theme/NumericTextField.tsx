import { useRef, useState } from 'react';
import type { TextInputInstance, ViewStyle } from 'react-native';
import { Platform, Text, TextInput, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export type NumericTextFieldSize = 'hero' | 'field' | 'cell';

type NumericTextFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  size?: NumericTextFieldSize;
  width?: number;
  integer?: boolean;
  placeholder?: string;
  marked?: boolean;
  invalid?: boolean;
  surface?: boolean;
  editable?: boolean;
  testID?: string;
};

/**
 * A centered, string-valued numeric input. It holds the user's text verbatim — the caller parses
 * it with the locale helpers — so an empty field can mean "not rated" instead of collapsing to 0,
 * which is what the number-valued steppers (`StepperInput`) would do.
 *
 * The placeholder is drawn by this component, never handed to the native input: on Android a
 * centered `TextInput` with a native placeholder put the caret at the far edge of an empty field
 * on first focus, and only moved it to the middle once a digit was typed. It is also hidden while
 * the field is focused, so an empty focused field shows only the caret.
 */
function FlatNumericTextField({
  value,
  onChangeText,
  accessibilityLabel,
  accessibilityHint,
  size = 'field',
  width,
  integer = false,
  placeholder,
  marked = false,
  invalid = false,
  surface = size !== 'hero',
  editable = true,
  testID,
}: NumericTextFieldProps) {
  const theme = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  const metrics = {
    hero: { fontSize: theme.typography.fontSize['5xl'], minHeight: 64 },
    field: { fontSize: theme.typography.fontSize.xl, minHeight: 48 },
    cell: { fontSize: theme.typography.fontSize.lg, minHeight: 44 },
  }[size];
  const weight =
    size === 'hero' ? theme.typography.fontWeight.bold : theme.typography.fontWeight.semibold;
  const showPlaceholder = placeholder != null && value === '' && !focused;

  let borderColor = surface ? theme.colors.background.ink10 : 'transparent';
  if (invalid) {
    borderColor = theme.colors.status.error;
  } else if (focused && surface) {
    borderColor = theme.colors.accent.primary;
  }

  let fill = 'transparent';
  if (surface) {
    fill = size === 'field' ? theme.colors.background.card : theme.colors.background.cardElevated;
  }

  return (
    <View
      style={{
        width: width ?? '100%',
        minHeight: metrics.minHeight,
        justifyContent: 'center',
        borderRadius: theme.borderRadius.control,
        backgroundColor: fill,
        borderWidth: theme.borderWidth.thin,
        borderBottomWidth: theme.borderWidth.medium,
        borderColor,
        borderBottomColor: marked && !invalid ? theme.colors.accent.primary : borderColor,
      }}
    >
      <TextInput
        ref={inputRef}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        keyboardType={integer ? 'number-pad' : 'decimal-pad'}
        inputMode={integer ? 'numeric' : 'decimal'}
        // Android's native select-on-focus is unreliable; select explicitly instead, as the theme
        // `TextInput` does.
        selectTextOnFocus={Platform.OS === 'ios'}
        onFocus={() => {
          setFocused(true);
          if (Platform.OS === 'android' && value) {
            inputRef.current?.setSelection(0, value.length);
          }
        }}
        onBlur={() => setFocused(false)}
        style={{
          minHeight: metrics.minHeight,
          padding: 0,
          color: marked ? theme.colors.accent.primary : theme.colors.text.primary,
          fontSize: metrics.fontSize,
          fontWeight: weight,
          fontVariant: ['tabular-nums'],
          textAlign: 'center',
        }}
      />
      {showPlaceholder ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            style={{
              color: theme.colors.text.tertiary,
              fontSize: metrics.fontSize,
              fontWeight: weight,
              fontVariant: ['tabular-nums'],
            }}
          >
            {placeholder}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function PlatedNumericTextField({
  value,
  onChangeText,
  accessibilityLabel,
  accessibilityHint,
  size = 'field',
  width,
  integer = false,
  placeholder,
  marked = false,
  invalid = false,
  surface = size !== 'hero',
  editable = true,
  testID,
}: NumericTextFieldProps) {
  const theme = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  const metrics = {
    hero: { fontSize: theme.typography.fontSize['5xl'], minHeight: 64 },
    field: { fontSize: theme.typography.fontSize.xl, minHeight: 48 },
    cell: { fontSize: theme.typography.fontSize.lg, minHeight: 44 },
  }[size];
  const weight =
    size === 'hero' ? theme.typography.fontWeight.bold : theme.typography.fontWeight.semibold;
  const showPlaceholder = placeholder != null && value === '' && !focused;
  const primaryFill = theme.skin.tones?.primary.fill ?? theme.colors.accent.primary;

  let faceStyle: ViewStyle = {};
  if (!surface) {
    faceStyle = { backgroundColor: 'transparent', borderWidth: 0 };
  } else if (invalid) {
    faceStyle = { borderColor: theme.colors.status.error, borderWidth: theme.skin.outline.strong };
  } else if (focused) {
    faceStyle = { borderColor: primaryFill, borderWidth: theme.skin.outline.strong };
  }

  return (
    <SkinSurface
      tone="dark"
      plate="none"
      outline={surface ? 'regular' : 'none'}
      tier="rect"
      radius={theme.borderRadius.control}
      style={{ width: width ?? '100%' }}
      faceStyle={[{ minHeight: metrics.minHeight, justifyContent: 'center' }, faceStyle]}
    >
      <TextInput
        ref={inputRef}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        keyboardType={integer ? 'number-pad' : 'decimal-pad'}
        inputMode={integer ? 'numeric' : 'decimal'}
        selectTextOnFocus={Platform.OS === 'ios'}
        onFocus={() => {
          setFocused(true);
          if (Platform.OS === 'android' && value) {
            inputRef.current?.setSelection(0, value.length);
          }
        }}
        onBlur={() => setFocused(false)}
        style={{
          minHeight: metrics.minHeight,
          padding: 0,
          color: marked
            ? (theme.skin.tones?.primary.fill ?? theme.colors.accent.primary)
            : theme.colors.text.primary,
          fontSize: metrics.fontSize,
          fontWeight: weight,
          fontVariant: ['tabular-nums'],
          textAlign: 'center',
        }}
      />
      {showPlaceholder ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            style={{
              color: theme.colors.text.tertiary,
              fontSize: metrics.fontSize,
              fontWeight: weight,
              fontVariant: ['tabular-nums'],
            }}
          >
            {placeholder}
          </Text>
        </View>
      ) : null}
    </SkinSurface>
  );
}

export function NumericTextField(props: NumericTextFieldProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <PlatedNumericTextField {...props} />
  ) : (
    <FlatNumericTextField {...props} />
  );
}
