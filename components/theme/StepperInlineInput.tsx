import { LucideIcon, Minus, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
  sanitizeLocalizedIntegerInput,
  sanitizeLocalizedSignedDecimalInput,
} from '@/utils/localizedDecimalInput';
import { isPlated } from '@/utils/skin';

type StepperInlineInputProps = {
  label: string;
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
  onChangeValue?: (newValue: number) => void;
  onFocus?: () => void;
  unit?: string;
  icon?: LucideIcon;
  subtitle?: string;
  iconSize?: 'sm' | 'md';
  step?: number;
  maxFractionDigits?: number;
};

export function StepperInlineInput({
  label,
  value,
  onIncrement,
  onDecrement,
  onChangeValue,
  onFocus,
  unit,
  icon: Icon,
  subtitle,
  iconSize = 'md',
  step = 1,
  maxFractionDigits = 1,
}: StepperInlineInputProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { i18n } = useTranslation();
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

  const { skin } = theme;
  const plated = isPlated(skin);
  const primaryInk = plated ? skin.tones.primary.ink : theme.colors.text.onAccent;
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(() => formatValue(value));
  const inputRef = useRef<TextInputInstance>(null);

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
    setInputValue(formatValue(value));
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

    if (inputValue.trim() !== '' && inputValue.trim() !== '-' && onChangeValue) {
      const num = parseLocalizedDecimalString(inputValue, decimalSeparator, maxFractionDigits);
      onChangeValue(num);
    } else {
      setInputValue(formatValue(value));
    }
  };

  const handleInputSubmit = () => {
    inputRef.current?.blur();
  };

  const parseCurrent = useCallback(
    (prev: string) =>
      maxFractionDigits === 0
        ? parseInt(prev, 10) || 0
        : parseLocalizedDecimalString(prev, decimalSeparator, maxFractionDigits),
    [decimalSeparator, maxFractionDigits]
  );

  const cardClassName =
    'flex-row flex-wrap items-center justify-between gap-x-2 gap-y-3 overflow-hidden p-5';
  const body = (
    <>
      <View className="min-w-0 shrink grow basis-[96px] flex-row items-center gap-3">
        {Icon ? (
          <View
            className={`${iconSize === 'sm' ? 'h-8 w-8' : 'h-10 w-10'} flex-shrink-0 items-center justify-center rounded-control`}
            style={{ backgroundColor: theme.colors.accent.primary20 }}
          >
            <Icon
              size={iconSize === 'sm' ? theme.iconSize.sm : theme.iconSize.md}
              color={theme.colors.status.brandBright}
            />
          </View>
        ) : null}
        <View className="min-w-0 flex-1">
          <Text className="font-semibold text-text-primary" numberOfLines={1} ellipsizeMode="tail">
            {label}
          </Text>
          {subtitle ? (
            <Text className="text-xs text-text-tertiary" numberOfLines={1} ellipsizeMode="tail">
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <View className="ml-auto flex-shrink-0 flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.decrease')}
          className={
            plated
              ? 'min-w-[40px]'
              : 'h-10 min-w-[40px] items-center justify-center rounded-full border'
          }
          style={
            plated
              ? undefined
              : {
                  backgroundColor: theme.colors.accent.primary10,
                  borderColor: theme.colors.accent.primary20,
                }
          }
          onPress={() => {
            selectionHaptic();
            if (editing) {
              setInputValue((prev) => formatValue(parseCurrent(prev) - step));
            }

            onDecrement();
          }}
        >
          {plated ? (
            <SkinSurface
              tone="primary"
              plate="none"
              outline="regular"
              tier="rect"
              faceClassName="h-10 items-center justify-center"
            >
              <Minus size={theme.iconSize.lg} color={primaryInk} />
            </SkinSurface>
          ) : (
            <Minus size={theme.iconSize.lg} color={theme.colors.status.brandBright} />
          )}
        </Pressable>
        {editing ? (
          <View className="w-16 items-center">
            <TextInput
              ref={inputRef}
              value={inputValue}
              onChangeText={handleInputChange}
              onBlur={handleInputBlur}
              onSubmitEditing={handleInputSubmit}
              keyboardType={maxFractionDigits === 0 ? 'numeric' : 'decimal-pad'}
              className="p-0 text-center text-xl font-bold text-text-primary"
              style={{
                width: theme.size['4xl'],
                padding: theme.spacing.padding.zero,
                margin: theme.spacing.margin.zero,
                color: theme.colors.text.primary,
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
                className="text-xs text-text-tertiary"
                style={{ fontSize: theme.typography.fontSize.xs }}
              >
                {unit}
              </Text>
            ) : null}
          </View>
        ) : (
          <Pressable onPress={handleValuePress} className="w-16 items-center">
            <Text className="text-xl font-bold text-text-primary">{formatValue(value)}</Text>
            {unit ? (
              <Text
                className="text-xs text-text-tertiary"
                style={{ fontSize: theme.typography.fontSize.xs }}
              >
                {unit}
              </Text>
            ) : null}
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.increase')}
          className={
            plated
              ? 'min-w-[40px]'
              : 'h-10 min-w-[40px] items-center justify-center rounded-full border'
          }
          style={
            plated
              ? undefined
              : {
                  backgroundColor: theme.colors.accent.primary10,
                  borderColor: theme.colors.accent.primary20,
                }
          }
          onPress={() => {
            selectionHaptic();
            if (editing) {
              setInputValue((prev) => formatValue(parseCurrent(prev) + step));
            }

            onIncrement();
          }}
        >
          {plated ? (
            <SkinSurface
              tone="primary"
              plate="none"
              outline="regular"
              tier="rect"
              faceClassName="h-10 items-center justify-center"
            >
              <Plus size={theme.iconSize.lg} color={primaryInk} />
            </SkinSurface>
          ) : (
            <Plus size={theme.iconSize.lg} color={theme.colors.status.brandBright} />
          )}
        </Pressable>
      </View>
    </>
  );

  if (plated) {
    return <FieldSurface faceClassName={cardClassName}>{body}</FieldSurface>;
  }

  return (
    <View className={`${cardClassName} rounded-control border border-border-accent bg-bg-card`}>
      {body}
    </View>
  );
}
