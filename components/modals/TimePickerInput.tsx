import { format, isSameMinute } from 'date-fns';
import { Clock, Pencil } from 'lucide-react-native';
import { PickerField, PickerFieldIcon } from 'platework/src/components/PickerField';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useTheme } from '@/hooks/useTheme';

export type TimePickerInputProps = {
  selectedTime: Date;
  onPress: () => void;
  onClear?: () => void;
  clearLabel?: string;
  label?: string;
  hideLabel?: boolean;
  timezoneLabel?: string;
  variant?: 'default' | 'compact' | 'inlineNav';
  unset?: boolean;
  unsetPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  embedded?: boolean;
  showClearButton?: boolean;
};

export function TimePickerInput({
  selectedTime,
  onPress,
  onClear,
  clearLabel,
  label,
  hideLabel = false,
  variant = 'compact',
  unset = false,
  unsetPlaceholder,
  disabled = false,
  className,
  embedded = false,
  showClearButton = false,
  timezoneLabel,
}: TimePickerInputProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const isCompact = variant === 'compact';
  const now = new Date();
  const matchesNow = isSameMinute(selectedTime, now);

  if (variant === 'inlineNav') {
    const display = format(selectedTime, 'p', { locale: dateFnsLocale });

    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        disabled={disabled}
        className={`min-h-11 flex-row items-center gap-2 active:opacity-70 ${className ?? ''}`}
      >
        <Text className="text-xl font-semibold text-text-primary" style={displayFont}>
          {display}
        </Text>
        <Pencil size={theme.iconSize.sm} color={theme.colors.accent.primary} />
      </Pressable>
    );
  }

  const showUnsetPlaceholder = Boolean(unset && unsetPlaceholder);

  return (
    <View className={className}>
      {!hideLabel ? (
        <Text className="mb-2 text-xs font-semibold text-text-secondary">
          {label ?? t('food.foodDetails.time')}
        </Text>
      ) : null}
      <PickerField
        onPress={onPress}
        disabled={disabled}
        embedded={embedded}
        isCompact={isCompact}
        clear={
          showClearButton && !unset && onClear
            ? {
                label: clearLabel ?? t('timePicker.clearTime'),
                accessibilityLabel: t('timePicker.clearTime'),
                onPress: onClear,
              }
            : undefined
        }
      >
        <View className={`min-w-0 flex-1 flex-row items-center ${isCompact ? 'gap-2' : 'gap-3'}`}>
          <PickerFieldIcon icon={Clock} compact={isCompact} tone="pink" tilt={3} />
          <View className="min-w-0 flex-1">
            {showUnsetPlaceholder ? (
              <Text className="font-medium text-text-tertiary">{unsetPlaceholder}</Text>
            ) : (
              <>
                <Text className="font-medium text-text-primary">
                  {matchesNow
                    ? t('timePicker.now')
                    : format(selectedTime, 'p', { locale: dateFnsLocale })}
                </Text>
                <Text className="text-xs text-text-secondary">
                  {timezoneLabel ??
                    (matchesNow
                      ? format(selectedTime, 'p', { locale: dateFnsLocale })
                      : format(selectedTime, 'zzzz', { locale: dateFnsLocale }))}
                </Text>
              </>
            )}
          </View>
        </View>
      </PickerField>
    </View>
  );
}
