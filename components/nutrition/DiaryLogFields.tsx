import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { TimePickerInput } from '@/components/modals/TimePickerInput';
import { MealTypeChipRow } from '@/components/nutrition/MealTypeChipRow';
import type { MealType } from '@/database/models';
import { useTheme } from '@/hooks/useTheme';

export type DiaryLogFieldsProps = {
  amount?: ReactNode;
  mealType: MealType;
  onMealTypeChange: (mealType: MealType) => void;
  mealTypeLabel?: string;
  date?: Date;
  onPressDate?: () => void;
  dateLabel?: string;
  time?: Date;
  onPressTime?: () => void;
  timeLabel?: string;
  timezoneLabel?: string;
  pickerVariant?: 'default' | 'compact';
  disabled?: boolean;
  gap?: number;
  testID?: string;
};

export function DiaryLogFields({
  amount,
  mealType,
  onMealTypeChange,
  mealTypeLabel,
  date,
  onPressDate,
  dateLabel,
  time,
  onPressTime,
  timeLabel,
  timezoneLabel,
  pickerVariant = 'default',
  disabled = false,
  gap,
  testID,
}: DiaryLogFieldsProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      testID={testID}
      className={gap === undefined ? 'gap-6' : undefined}
      style={gap !== undefined ? { gap } : undefined}
    >
      {amount}

      <View>
        <Text className="mb-3 text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
          {mealTypeLabel ?? t('meals.mealType')}
        </Text>
        <MealTypeChipRow
          value={mealType}
          onChange={(next) => {
            if (!disabled) {
              onMealTypeChange(next);
            }
          }}
        />
      </View>

      {date && onPressDate ? (
        <DatePickerInput
          label={dateLabel}
          selectedDate={date}
          onPress={onPressDate}
          disabled={disabled}
          variant={pickerVariant}
        />
      ) : null}

      {time && onPressTime ? (
        <TimePickerInput
          label={timeLabel}
          selectedTime={time}
          onPress={onPressTime}
          disabled={disabled}
          variant={pickerVariant}
          timezoneLabel={timezoneLabel}
        />
      ) : null}
    </View>
  );
}
