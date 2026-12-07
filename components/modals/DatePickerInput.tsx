import { format, isSameDay, isToday, isYesterday } from 'date-fns';
import { Calendar, Edit } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { PickerFieldSurface } from '@/components/modals/PickerFieldSurface';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useTheme } from '@/hooks/useTheme';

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
}: DatePickerInputProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const isCompact = variant === 'compact';
  const singleLine = dateDisplay === 'single-line';

  if (variant === 'inlineNav') {
    let display: string;
    if (isToday(selectedDate)) {
      display = t('datePicker.today');
    } else if (isYesterday(selectedDate)) {
      display = t('datePicker.yesterday');
    } else {
      display = format(selectedDate, 'MMM d, yyyy', { locale: dateFnsLocale });
    }

    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        disabled={disabled}
        className={`min-h-11 flex-row items-center gap-2 ${className ?? ''}`}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Text className="text-xl font-semibold text-text-primary">{display}</Text>
        <Edit size={theme.iconSize.sm} color={theme.colors.accent.primary} />
      </Pressable>
    );
  }

  const showUnsetPlaceholder = Boolean(unset && unsetPlaceholder);
  const showClearCta = Boolean(showClearButton && !unset && onClear);
  const alignDateEnd = alignDateContentEnd || showClearCta;

  return (
    <View className={`min-w-0 ${className ?? ''}`}>
      {!hideLabel ? (
        <Text className="mb-2 text-xs font-semibold text-text-secondary">
          {label ?? t('food.foodDetails.date')}
        </Text>
      ) : null}
      <PickerFieldSurface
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
            <View
              className={`flex-shrink-0 items-center justify-center rounded-full ${isCompact ? 'h-8 w-8' : 'h-10 w-10'}`}
              style={{
                backgroundColor: theme.colors.status.indigo20,
              }}
            >
              <Calendar
                size={isCompact ? theme.iconSize.sm : theme.iconSize.md}
                color={theme.colors.accent.primary}
              />
            </View>
          ) : null}
          <View className={`min-w-0 flex-1 ${alignDateEnd ? 'items-end' : ''}`}>
            {showUnsetPlaceholder ? (
              <Text
                className={`font-medium text-text-tertiary ${alignDateEnd ? 'text-right' : ''}`}
                numberOfLines={singleLine ? 1 : undefined}
                ellipsizeMode="tail"
              >
                {unsetPlaceholder}
              </Text>
            ) : null}
            {!showUnsetPlaceholder && singleLine ? (
              <Text
                className={`font-semibold text-text-primary ${alignDateEnd ? 'text-right' : ''}`}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {isSameDay(selectedDate, new Date())
                  ? t('food.foodDetails.today')
                  : format(selectedDate, 'MMM d, yyyy', { locale: dateFnsLocale })}
              </Text>
            ) : null}
            {!showUnsetPlaceholder && !singleLine ? (
              <>
                <Text
                  className={`font-medium text-text-primary ${alignDateEnd ? 'text-right' : ''}`}
                >
                  {isSameDay(selectedDate, new Date())
                    ? t('food.foodDetails.today')
                    : format(selectedDate, 'EEEE', { locale: dateFnsLocale })}
                </Text>
                <Text className={`text-xs text-text-secondary ${alignDateEnd ? 'text-right' : ''}`}>
                  {format(selectedDate, 'MMMM d, yyyy', { locale: dateFnsLocale })}
                </Text>
              </>
            ) : null}
          </View>
        </View>
      </PickerFieldSurface>
    </View>
  );
}
