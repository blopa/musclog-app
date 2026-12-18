import { Minus, Plus } from 'lucide-react-native';
import { type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { isPlated } from '@/utils/skin';

interface NewNumericalInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  step?: number;
  variant?: 'default' | 'compact';
}

export default function NewNumericalInput({
  label,
  value,
  onChange,
  min = 0,
  step = 1,
  variant = 'default',
}: NewNumericalInputProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [inputValue, setInputValue] = useKeyedState(() => value.toString(), [value]);
  const inputRef = useRef<TextInputInstance | null>(null);
  const isCompact = variant === 'compact';

  const handleInputChange = (val: string) => {
    if (val !== '' && !/^\d+$/.test(val)) {
      return;
    }

    setInputValue(val);
    if (val !== '') {
      const numVal = parseInt(val, 10);
      onChange(Math.max(min, numVal));
    }
  };

  const handleInputBlur = () => {
    let newValue = inputValue === '' ? min : parseInt(inputValue, 10);

    if (newValue < min) {
      newValue = min;
    }

    if (newValue !== value) {
      onChange(newValue);
    }

    setInputValue(newValue.toString());
  };

  const handleDecrement = () => {
    const newValue = Math.max(min, value - step);
    if (newValue !== value) {
      selectionHaptic();
    }

    onChange(newValue);
  };

  const handleIncrement = () => {
    selectionHaptic();
    onChange(value + step);
  };

  const { skin } = theme;
  const plated = isPlated(skin);
  const primaryInk = plated ? skin.tones.primary.ink : undefined;
  const stepIconSize = isCompact ? 16 : 20;

  const stepFace = (
    icon: ReactNode,
    accessibilityLabel: string,
    onPress: () => void,
    isMinus: boolean
  ) => {
    if (!plated) {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          className="flex-shrink-0"
          hitSlop={12}
        >
          {icon}
        </Pressable>
      );
    }

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        className="flex-shrink-0"
        hitSlop={12}
      >
        <SkinSurface
          tone="primary"
          plate="none"
          outline="regular"
          tier="rect"
          faceClassName="items-center justify-center p-1"
        >
          {isMinus ? (
            <Minus size={stepIconSize} color={primaryInk} strokeWidth={3} />
          ) : (
            <Plus size={stepIconSize} color={primaryInk} strokeWidth={3} />
          )}
        </SkinSurface>
      </Pressable>
    );
  };

  const row = (
    <>
      {stepFace(
        <Minus size={stepIconSize} color={theme.colors.accent.primary} strokeWidth={3} />,
        t('common.a11y.decrease'),
        handleDecrement,
        true
      )}
      <TextInput
        ref={inputRef}
        value={inputValue}
        onChangeText={handleInputChange}
        onBlur={handleInputBlur}
        className={`min-w-0 flex-1 bg-transparent text-center font-bold ${isCompact ? 'text-lg' : 'text-2xl'}`}
        style={{ color: theme.colors.text.primary }}
        keyboardType="numeric"
        placeholderTextColor={theme.colors.text.secondary}
        selectTextOnFocus={true}
      />
      {stepFace(
        <Plus size={stepIconSize} color={theme.colors.accent.primary} strokeWidth={3} />,
        t('common.a11y.increase'),
        handleIncrement,
        false
      )}
    </>
  );

  return (
    <View className="w-full">
      <Text
        className={`text-xs font-semibold ${isCompact ? 'mb-1.5' : 'mb-3'}`}
        style={{ color: theme.colors.accent.primary }}
      >
        {label}
      </Text>
      {plated ? (
        <FieldSurface
          className="w-full"
          faceClassName={`flex w-full flex-row items-center justify-between ${isCompact ? 'gap-0.5 px-2.5 py-1.5' : 'gap-2 px-4 py-3'}`}
        >
          {row}
        </FieldSurface>
      ) : (
        <View
          className={`flex w-full flex-row items-center justify-between rounded-card ${isCompact ? 'gap-0.5 px-2.5 py-1.5' : 'gap-2 px-4 py-3'}`}
          style={{ backgroundColor: theme.colors.background.tint }}
        >
          {row}
        </View>
      )}
    </View>
  );
}
