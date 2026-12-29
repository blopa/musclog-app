import { FieldSurface } from 'platework/src/skin/FieldSurface';
import { ReactNode, useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Platform, Text, TextInput as RNTextInput, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { isPlated } from '@/utils/skin';

export type MacroInputVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'accent';
type MacroInputSize = 'full' | 'half';

type MacroInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  topRightElement: ReactNode;
  variant?: MacroInputVariant;
  size?: MacroInputSize;
  allowDecimals?: boolean;
};

const getVariantsData = (theme: Theme) => {
  const sizeConfig = {
    full: {
      padding: theme.spacing.padding['5'],
      fontSize: theme.typography.fontSize['5xl'],
    },
    half: {
      padding: theme.spacing.padding.base,
      fontSize: theme.typography.fontSize['4xl'],
    },
  };

  const variantColors: Record<MacroInputVariant, string> = {
    default: theme.colors.accent.primary,
    success: theme.colors.status.success,
    warning: theme.colors.status.warning,
    error: theme.colors.status.error,
    info: theme.colors.status.info,
    accent: theme.colors.accent.primary,
  };

  const variantBorderColors: Record<MacroInputVariant, string> = {
    default: theme.colors.accent.primary50,
    success: theme.colors.accent.primary50,
    warning: theme.colors.status.warning50,
    error: theme.colors.status.error50,
    info: theme.colors.status.info50,
    accent: theme.colors.tint.primary20,
  };

  return {
    sizeConfig,
    variantColors,
    variantBorderColors,
  };
};

export function MacroInput({
  label,
  value,
  onChange,
  topRightElement,
  variant = 'default',
  size = 'full',
  allowDecimals = false,
}: MacroInputProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const { sizeConfig, variantColors, variantBorderColors } = getVariantsData(theme);

  const highlightColor = variantColors[variant];
  const borderColor = variantBorderColors[variant];
  const config = sizeConfig[size];

  const content = (
    <>
      <View className="mb-1 flex-row items-start justify-between gap-2">
        <Text className="min-w-0 flex-1 text-xs font-semibold text-text-secondary">{label}</Text>
        {topRightElement}
      </View>
      <RNTextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        placeholder="0"
        placeholderTextColor={theme.colors.text.primary12}
        keyboardType={allowDecimals ? 'decimal-pad' : 'numeric'}
        selectTextOnFocus={Platform.OS === 'ios'}
        onFocus={() => {
          setIsFocused(true);
          if (Platform.OS === 'android') {
            inputRef.current?.setSelection(0, value?.length ?? 0);
          }
        }}
        onBlur={() => setIsFocused(false)}
        className="w-full border-0 bg-transparent p-0 font-bold text-text-primary"
        style={{
          fontSize: config.fontSize,
        }}
      />
      {isFocused ? (
        <View
          className="absolute bottom-0 left-0 right-0 h-1 rounded-b-control"
          style={{ backgroundColor: highlightColor }}
        />
      ) : null}
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <FieldSurface
        focused={isFocused}
        style={{ width: size === 'half' ? '47%' : '100%' }}
        faceStyle={{ padding: config.padding }}
      >
        {content}
      </FieldSurface>
    );
  }

  return (
    <View
      className="overflow-hidden rounded-control border border-ink/10 bg-bg-card"
      style={
        {
          width: size === 'half' ? '47%' : '100%',
          padding: config.padding,
          borderColor: isFocused ? borderColor : theme.colors.background.ink10,
        } as any
      }
    >
      {content}
    </View>
  );
}
