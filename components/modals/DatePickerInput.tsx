import { format, isSameDay, subDays } from 'date-fns';
import { Calendar, Pencil } from 'lucide-react-native';
import { PickerField, PickerFieldIcon } from 'platework/src/components/PickerField';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useTheme } from '@/hooks/useTheme';

export type DatePickerCalendar = 'food';

export type DatePickerInputProps = {
  selectedDate: Date;
  onPress: () => void;
  onClear?: () => void;
  clearLabel?: string;
  alignDateContentEnd?: boolean;
  label?: string;
  hideLabel?: boolean;
  variant?: 'default' | 'compact' | 'inlineNav';
  unset?: boolean;
  unsetPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  embedded?: boolean;
  showLeadingIcon?: boolean;
  dateDisplay?: 'stacked' | 'single-line';
  showClearButton?: boolean;
  calendar?: DatePickerCalendar;
};

export function DatePickerInput({
  selectedDate,
  onPress,
  onClear,
  clearLabel,
  alignDateContentEnd = false,
  label,
  hideLabel = false,
  variant = 'compact',
  unset = false,
  unsetPlaceholder,
  disabled = false,
  className,
  embedded = false,
  showLeadingIcon = true,
  dateDisplay = 'stacked',
  showClearButton = false,
  calendar,
}: DatePickerInputProps) {
  const theme = useTheme();
  const { todayMs } = useFoodDay();
  const today = calendar === 'food' ? new Date(todayMs) : new Date();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const isCompact = variant === 'compact';
  const singleLine = dateDisplay === 'single-line';

  if (variant === 'inlineNav') {
    let display: string;
    if (isSameDay(selectedDate, today)) {
      display = t('datePicker.today');
    } else if (isSameDay(selectedDate, subDays(today, 1))) {
      display = t('datePicker.yesterday');
    } else {
      display = format(selectedDate, 'PP', { locale: dateFnsLocale });
    }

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
  const showClearCta = Boolean(showClearButton && !unset && onClear);
  const alignDateEnd = alignDateContentEnd || showClearCta;

  const renderDateText = () => {
    if (showUnsetPlaceholder) {
      return (
        <Text
          className={`font-medium text-text-tertiary ${alignDateEnd ? 'text-right' : ''}`}
          numberOfLines={singleLine ? 1 : undefined}
          ellipsizeMode="tail"
        >
          {unsetPlaceholder}
        </Text>
      );
    }

    if (singleLine) {
      return (
        <Text
          className={`font-semibold text-text-primary ${alignDateEnd ? 'text-right' : ''}`}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {isSameDay(selectedDate, today)
            ? t('food.foodDetails.today')
            : format(selectedDate, 'PP', { locale: dateFnsLocale })}
        </Text>
      );
    }

    return (
      <>
        <Text className={`font-medium text-text-primary ${alignDateEnd ? 'text-right' : ''}`}>
          {isSameDay(selectedDate, today)
            ? t('food.foodDetails.today')
            : format(selectedDate, 'EEEE', { locale: dateFnsLocale })}
        </Text>
        <Text className={`text-xs text-text-secondary ${alignDateEnd ? 'text-right' : ''}`}>
          {format(selectedDate, 'PPP', { locale: dateFnsLocale })}
        </Text>
      </>
    );
  };

  return (
    <View className={`min-w-0 ${className ?? ''}`}>
      {!hideLabel ? (
        <Text className="mb-2 text-xs font-semibold text-text-secondary">
          {label ?? t('food.foodDetails.date')}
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
                label: clearLabel ?? t('datePicker.clearDate'),
                accessibilityLabel: t('datePicker.clearDate'),
                onPress: onClear,
              }
            : undefined
        }
      >
        <View
          className={`min-w-0 flex-1 flex-row items-center ${isCompact ? 'gap-2' : 'gap-3'} ${
            alignDateEnd ? 'pr-3' : ''
          }`}
        >
          {showLeadingIcon ? (
            <PickerFieldIcon icon={Calendar} compact={isCompact} tone="cyan" tilt={-3} />
          ) : null}
          <View className={`min-w-0 flex-1 ${alignDateEnd ? 'items-end' : ''}`}>
            {renderDateText()}
          </View>
        </View>
      </PickerField>
    </View>
  );
}
