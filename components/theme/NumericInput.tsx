import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
type TestNumericInputProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  unit: string;
  unitColor?: string;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onBlur?: () => void;
};

export function NumericInput({
  label,
  value,
  onChangeText,
  unit,
  unitColor,
  onIncrement,
  onDecrement,
  onBlur,
}: TestNumericInputProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const unitColorFinal = unitColor || theme.colors.accent.primary;
  const inputRef = useRef<TextInputInstance | null>(null);

  return (
    <View className="flex-1 flex-col items-center gap-1 rounded-control border border-ink/10 bg-bg-card p-4">
      <Text
        className="font-bold text-text-tertiary"
        style={{ fontSize: theme.typography.fontSize.xs }}
      >
        {label}
      </Text>
      {onIncrement ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.increase')}
          className="w-full items-center justify-center rounded-control bg-accent-primary py-1.5 active:opacity-80"
          onPress={onIncrement}
        >
          <ChevronUp size={theme.iconSize.sm} color={theme.colors.text.onAccent} />
        </Pressable>
      ) : null}
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        selectTextOnFocus
        className="w-full border-none bg-transparent p-0 text-center text-3xl font-bold text-text-primary"
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        keyboardType="numeric"
        style={{ borderWidth: theme.borderWidth.none }}
      />
      <Text className="text-xs font-medium" style={{ color: unitColorFinal }}>
        {unit}
      </Text>
      {onDecrement ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.decrease')}
          className="w-full items-center justify-center rounded-control bg-accent-primary py-1.5 active:opacity-80"
          onPress={onDecrement}
        >
          <ChevronDown size={theme.iconSize.sm} color={theme.colors.text.onAccent} />
        </Pressable>
      ) : null}
    </View>
  );
}
