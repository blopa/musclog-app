import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FilterTabs } from '@/components/FilterTabs';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { TimePickerInput } from '@/components/modals/TimePickerInput';
import { getMealTypeTabs } from '@/components/nutrition/mealTypeOptions';
import type { MealType } from '@/database/models';
import { useTheme } from '@/hooks/useTheme';

export type DiaryLogFieldsProps = {
  amount?: ReactNode;
  mealType: MealType;
  onMealTypeChange: (mealType: MealType) => void;
  mealTypeLabel?: string;
  date: Date;
  onPressDate: () => void;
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
  const mealTabs = useMemo(() => getMealTypeTabs(t), [t]);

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
        <FilterTabs
          tabs={mealTabs}
          activeTab={mealType}
          onTabChange={(tabId) => {
            if (!disabled) {
              onMealTypeChange(tabId as MealType);
            }
          }}
          showContainer={false}
          revealActiveTab
          scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
        />
      </View>

      <DatePickerInput
        label={dateLabel}
        selectedDate={date}
        onPress={onPressDate}
        disabled={disabled}
        variant={pickerVariant}
      />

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
