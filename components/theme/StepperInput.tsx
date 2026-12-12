import { Minus, Plus } from 'lucide-react-native';
import { FC, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { fitLineFontSize } from '@/utils/fitText';
import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
  sanitizeLocalizedIntegerInput,
  sanitizeLocalizedSignedDecimalInput,
} from '@/utils/localizedDecimalInput';
import { isPlated } from '@/utils/skin';

const STEPPER_SLOT_INSET = 12;
const AUTO_FOCUS_DELAY_MS = 450;

interface StepperInputProps {
  label: string;
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
  onChangeValue?: (newValue: number) => void;
  onFocus?: () => void;
  unit?: string;
  step?: number;
  variant?: 'default' | 'portion';
  maxFractionDigits?: number;
  autoFocus?: boolean;
  emptyValue?: number;
}

function PlatedStepKey({
  accessibilityLabel,
  icon,
  onPress,
}: {
  accessibilityLabel: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  const press = usePressTravel();

  return (
    <Pressable
      className="h-14 min-w-[56px] flex-shrink-0"
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      accessibilityLabel={accessibilityLabel}
    >
      <SkinSurface
        tone="primary"
        plate="sm"
        outline="regular"
        tier="rect"
        press={press.progress}
        className="h-14 min-w-[56px]"
        faceClassName="flex-1 items-center justify-center"
      >
        {icon}
      </SkinSurface>
    </Pressable>
  );
}

export const StepperInput: FC<StepperInputProps> = ({
  label,
  value,
  onIncrement,
  onDecrement,
  onChangeValue,
  onFocus,
  unit,
  step = 1,
  variant = 'default',
  maxFractionDigits = 1,
  autoFocus = false,
  emptyValue,
}) => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const decimalSeparator = useMemo(
    () => getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    [i18n.resolvedLanguage, i18n.language]
  );
  const formatValue = useCallback(
    (v: number) => {
      if (maxFractionDigits === 0 || v % 1 === 0) {
        return formatInteger(v, { useGrouping: false });
      }

      return formatDecimal(v, maxFractionDigits);
    },
    [formatDecimal, formatInteger, maxFractionDigits]
  );

  const isPortion = variant === 'portion';
  const plated = isPlated(theme.skin);
  const primaryInk = theme.skin.tones?.primary.ink ?? theme.colors.text.onAccent;

  const { width: slotWidth, fontScale, onLayout: onSlotLayout } = useMeasuredWidth();
  const [editing, setEditing] = useState(autoFocus);
  const editText = (v: number) => (v === emptyValue ? '' : formatValue(v));
  const parseText = (text: string) =>
    maxFractionDigits === 0
      ? parseInt(text, 10) || 0
      : parseLocalizedDecimalString(text, decimalSeparator, maxFractionDigits);
  const [inputValue, setInputValue] = useKeyedState<string>(
    (previous) => {
      const typed = previous?.value;
      if (typed === undefined) {
        return editText(value);
      }

      const isEmptyEcho = value === emptyValue && (typed === '' || typed === '-');
      const shownPrecision = 0.5 * 10 ** -maxFractionDigits;
      const isEcho = isEmptyEcho || Math.abs(parseText(typed) - value) < shownPrecision;

      return isEcho ? typed : editText(value);
    },
    [value]
  );
  const inputRef = useRef<TextInputInstance>(null);

  const nominalValueSize = isPortion
    ? theme.typography.fontSize['4xl']
    : theme.typography.fontSize['2xl'];
  const valueFontSize = fitLineFontSize(
    `${editing ? inputValue : formatValue(value)}${unit ? ` ${unit}` : ''}`,
    slotWidth === null ? null : slotWidth - STEPPER_SLOT_INSET,
    { maxSize: nominalValueSize, minSize: theme.typography.fontSize.lg, fontScale }
  );
  const unitFontSize = Math.min(theme.typography.fontSize['2xl'], valueFontSize);

  useEffect(() => {
    if (!autoFocus) {
      return;
    }

    // react-native-web gives focus back to the menu that opened this sheet once that menu has faded out (300 ms)
    const timer = setTimeout(() => inputRef.current?.focus(), AUTO_FOCUS_DELAY_MS);

    return () => clearTimeout(timer);
  }, [autoFocus]);

  useEffect(() => {
    const subscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        if (editing) {
          inputRef.current?.blur();
        }
      }
    );

    return () => subscription.remove();
  }, [editing]);

  const handleValuePress = () => {
    setInputValue(editText(value));
    setEditing(true);
    onFocus?.();
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const handleInputChange = (text: string) => {
    if (maxFractionDigits === 0) {
      const sanitized = sanitizeLocalizedIntegerInput(text);
      setInputValue(sanitized);
      if (sanitized === '') {
        if (emptyValue !== undefined) {
          onChangeValue?.(emptyValue);
        }

        return;
      }

      const num = parseInt(sanitized, 10);
      if (!Number.isNaN(num) && onChangeValue) {
        onChangeValue(num);
      }

      return;
    }

    const sanitized = sanitizeLocalizedSignedDecimalInput(
      text,
      decimalSeparator,
      maxFractionDigits
    );
    setInputValue(sanitized);
    if (sanitized === '' || sanitized === '-') {
      if (emptyValue !== undefined) {
        onChangeValue?.(emptyValue);
      }

      return;
    }

    const num = parseLocalizedDecimalString(sanitized, decimalSeparator, maxFractionDigits);
    if (onChangeValue) {
      onChangeValue(num);
    }
  };

  const handleInputBlur = () => {
    setEditing(false);
    if (maxFractionDigits === 0) {
      const num = parseInt(inputValue, 10);
      if (!Number.isNaN(num) && onChangeValue) {
        onChangeValue(num);
      } else {
        setInputValue(formatValue(value));
      }

      return;
    }

    const num = parseLocalizedDecimalString(inputValue, decimalSeparator, maxFractionDigits);
    if (inputValue.trim() !== '' && inputValue.trim() !== '-' && onChangeValue) {
      onChangeValue(num);
    } else {
      setInputValue(formatValue(value));
    }
  };

  const handleInputSubmit = () => {
    inputRef.current?.blur();
  };

  const editingInput = (
    <>
      <TextInput
        ref={inputRef}
        value={inputValue}
        onChangeText={handleInputChange}
        onBlur={handleInputBlur}
        onSubmitEditing={handleInputSubmit}
        keyboardType={maxFractionDigits === 0 ? 'numeric' : 'decimal-pad'}
        className="min-w-0 flex-1 p-0 text-center font-bold text-text-primary"
        style={{
          padding: theme.spacing.padding.zero,
          margin: theme.spacing.margin.zero,
          color: theme.colors.text.primary,
          fontSize: valueFontSize,
        }}
        returnKeyType="done"
        selectTextOnFocus={Platform.OS === 'ios'}
        onFocus={() => {
          onFocus?.();
          if (Platform.OS === 'android') {
            inputRef.current?.setSelection(0, inputValue?.length ?? 0);
          }
        }}
      />
      {unit ? (
        <Text
          className="ml-1 mr-2 flex-shrink-0 font-normal text-text-tertiary"
          style={{ fontSize: unitFontSize }}
        >
          {unit}
        </Text>
      ) : null}
    </>
  );

  const displayText = (
    <Text
      className="text-center font-bold text-text-primary"
      style={{ fontSize: valueFontSize }}
      numberOfLines={1}
      ellipsizeMode="tail"
    >
      {formatValue(value)}{' '}
      {unit ? (
        <Text className="font-normal text-text-tertiary" style={{ fontSize: unitFontSize }}>
          {unit}
        </Text>
      ) : null}
    </Text>
  );

  return (
    <View className="flex flex-col gap-2">
      <Text className="text-xs font-semibold" style={{ color: theme.colors.accent.primary }}>
        {label}
      </Text>
      <View className="flex flex-row items-center gap-2 overflow-hidden">
        {plated ? (
          <PlatedStepKey
            accessibilityLabel={t('common.decreaseValue')}
            icon={<Minus size={theme.iconSize.lg} color={primaryInk} />}
            onPress={() => {
              if (editing) {
                setInputValue((prev) => {
                  const num =
                    maxFractionDigits === 0
                      ? parseInt(prev, 10) || 0
                      : parseLocalizedDecimalString(prev, decimalSeparator, maxFractionDigits);
                  return formatValue(num - step);
                });
              }

              onDecrement();
            }}
          />
        ) : (
          <Pressable
            className="h-14 min-w-[56px] flex-shrink-0 items-center justify-center rounded-control active:scale-95"
            style={{
              backgroundColor: isPortion
                ? theme.colors.background.brandBlob
                : theme.colors.background.card,
            }}
            onPress={() => {
              if (editing) {
                setInputValue((prev) => {
                  const num =
                    maxFractionDigits === 0
                      ? parseInt(prev, 10) || 0
                      : parseLocalizedDecimalString(prev, decimalSeparator, maxFractionDigits);
                  return formatValue(num - step);
                });
              }

              onDecrement();
            }}
            accessibilityLabel={t('common.decreaseValue')}
          >
            <Minus
              size={theme.iconSize.lg}
              color={isPortion ? theme.colors.text.alwaysWhite : theme.colors.accent.primary}
            />
          </Pressable>
        )}
        {plated ? (
          <FieldSurface
            focused={editing}
            className="h-14 min-w-0 flex-1"
            faceClassName="min-w-0 flex-1 flex-row items-center justify-center"
          >
            {editing ? (
              <View
                className="min-w-0 flex-1 flex-row items-center justify-center"
                onLayout={onSlotLayout}
              >
                {editingInput}
              </View>
            ) : (
              <Pressable
                className="min-w-0 flex-1 items-center justify-center"
                onPress={handleValuePress}
                onLayout={onSlotLayout}
              >
                {displayText}
              </Pressable>
            )}
          </FieldSurface>
        ) : editing ? (
          <View
            className="h-14 min-w-0 flex-1 flex-row items-center justify-center rounded-control"
            style={{
              backgroundColor: isPortion ? 'transparent' : theme.colors.background.card,
            }}
            onLayout={onSlotLayout}
          >
            {editingInput}
          </View>
        ) : (
          <Pressable
            className="h-14 min-w-0 flex-1 items-center justify-center rounded-control"
            style={{
              backgroundColor: isPortion ? 'transparent' : theme.colors.background.card,
            }}
            onPress={handleValuePress}
            onLayout={onSlotLayout}
          >
            {displayText}
          </Pressable>
        )}
        {plated ? (
          <PlatedStepKey
            accessibilityLabel={t('common.increaseValue')}
            icon={<Plus size={theme.iconSize.lg} color={primaryInk} />}
            onPress={() => {
              if (editing) {
                setInputValue((prev) => {
                  const num =
                    maxFractionDigits === 0
                      ? parseInt(prev, 10) || 0
                      : parseLocalizedDecimalString(prev, decimalSeparator, maxFractionDigits);
                  return formatValue(num + step);
                });
              }

              onIncrement();
            }}
          />
        ) : (
          <Pressable
            className="h-14 min-w-[56px] flex-shrink-0 items-center justify-center rounded-control active:scale-95"
            style={{
              backgroundColor: isPortion
                ? theme.colors.accent.primary
                : theme.colors.background.card,
            }}
            onPress={() => {
              if (editing) {
                setInputValue((prev) => {
                  const num =
                    maxFractionDigits === 0
                      ? parseInt(prev, 10) || 0
                      : parseLocalizedDecimalString(prev, decimalSeparator, maxFractionDigits);
                  return formatValue(num + step);
                });
              }

              onIncrement();
            }}
            accessibilityLabel={t('common.increaseValue')}
          >
            <Plus
              size={theme.iconSize.lg}
              color={isPortion ? theme.colors.text.onAccent : theme.colors.accent.primary}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
};
