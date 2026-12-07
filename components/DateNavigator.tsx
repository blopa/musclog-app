import { handleError } from '@/utils/handleError';

import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { localCalendarDayDate, localCalendarDayPlusDays } from '@/utils/calendarDate';

import { DatePickerInput } from './modals/DatePickerInput';
import { type DatePickerDayStatus, DatePickerModal } from './modals/DatePickerModal';
type DateNavigatorProps = {
  selectedDate: Date;
  onDateChange: (date: Date) => void | Promise<void>;
  compact?: boolean;
  loadDayStatuses?: (
    gridStart: Date,
    gridEnd: Date
  ) => Promise<ReadonlyMap<number, DatePickerDayStatus>>;
};

export function DateNavigator({
  selectedDate,
  onDateChange,
  compact = false,
  loadDayStatuses,
}: DateNavigatorProps) {
  const { t } = useTranslation();
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const theme = useTheme();

  const goToPreviousDay = () => {
    void Promise.resolve(onDateChange(localCalendarDayPlusDays(selectedDate, -1))).catch(
      (error: unknown) => {
        void handleError(error, 'DateNavigator.onDateChange', { showSnackbar: false });
      }
    );
  };

  const goToNextDay = () => {
    void Promise.resolve(onDateChange(localCalendarDayPlusDays(selectedDate, 1))).catch(
      (error: unknown) => {
        void handleError(error, 'DateNavigator.onDateChange', { showSnackbar: false });
      }
    );
  };

  return (
    <>
      <View className={`flex-row items-center justify-between ${compact ? '' : 'px-4 py-4'}`}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.previousDay')}
          onPress={goToPreviousDay}
          className="rounded-control p-3 active:bg-bg-primary"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <ChevronLeft size={theme.iconSize.md} color={theme.colors.text.primary} />
        </Pressable>

        <DatePickerInput
          variant="inlineNav"
          selectedDate={selectedDate}
          onPress={() => setIsDatePickerVisible(true)}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.nextDay')}
          onPress={goToNextDay}
          className="rounded-control p-3 active:bg-bg-primary"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <ChevronRight size={theme.iconSize.md} color={theme.colors.text.primary} />
        </Pressable>
      </View>

      <DatePickerModal
        visible={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        selectedDate={selectedDate}
        loadDayStatuses={loadDayStatuses}
        onDateSelect={(date) => {
          void onDateChange(localCalendarDayDate(date));
        }}
      />
    </>
  );
}
