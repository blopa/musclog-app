import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { SkinPressable } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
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
  const { skin } = theme;
  const plated = isPlated(skin);
  const primaryInk = plated ? skin.tones.primary.ink : theme.colors.text.onAccent;

  const stepButton = (
    accessibilityLabel: string,
    onPress: () => void,
    Chevron: typeof ChevronUp
  ) => {
    if (!plated) {
      return (
        <SkinPressable
          tone="primary"
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          className="w-full items-center justify-center rounded-control bg-accent-primary py-1.5 active:opacity-80"
          onPress={onPress}
        >
          <Chevron size={theme.iconSize.sm} color={theme.colors.text.onAccent} />
        </SkinPressable>
      );
    }

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        className="w-full active:opacity-80"
        onPress={onPress}
      >
        <SkinSurface
          tone="primary"
          plate="none"
          outline="regular"
          tier="rect"
          className="w-full"
          faceClassName="items-center justify-center py-1.5"
        >
          <Chevron size={theme.iconSize.sm} color={primaryInk} />
        </SkinSurface>
      </Pressable>
    );
  };

  const content = (
    <>
      <Text
        className="font-bold text-text-tertiary"
        style={{ fontSize: theme.typography.fontSize.xs }}
      >
        {label}
      </Text>
      {onIncrement ? stepButton(t('common.a11y.increase'), onIncrement, ChevronUp) : null}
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
      {onDecrement ? stepButton(t('common.a11y.decrease'), onDecrement, ChevronDown) : null}
    </>
  );

  if (plated) {
    return (
      <FieldSurface className="flex-1" faceClassName="flex-col items-center gap-1 p-4">
        {content}
      </FieldSurface>
    );
  }

  return (
    <View className="flex-1 flex-col items-center gap-1 rounded-control border border-ink/10 bg-bg-card p-4">
      {content}
    </View>
  );
}
