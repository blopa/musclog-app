import {
  addDays,
  addMonths,
  format,
  getMonth,
  getYear,
  isSameDay,
  isSameMonth,
  setMonth,
  setYear,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import { Button } from 'platework/src/components/Button';
import { type CalendarMark, CalendarMonth } from 'platework/src/components/CalendarMonth';
import { MonthYearPicker } from 'platework/src/components/MonthYearPicker';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { Modal } from '@/components/theme/Modal';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useTheme } from '@/hooks/useTheme';
import i18n, { DEFAULT_LANG, LanguageKeys, LOCALE_MAP } from '@/lang/lang';
import { localCalendarDayDate, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { monthGridDays } from '@/utils/monthGrid';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

import type { DatePickerCalendar } from './DatePickerInput';
import { FullScreenModal } from './FullScreenModal';

type QuickDateOption = {
  label: string;
  date: Date;
};

export type DatePickerDayStatus = 'tracked' | 'fasted';

const DAY_STATUS_MARKS: Record<DatePickerDayStatus, CalendarMark> = {
  tracked: 'filled',
  fasted: 'dashed',
};

type DatePickerModalProps = {
  visible: boolean;
  onClose: () => void;
  selectedDate: Date;
  onDateSelect: (date: Date) => void | Promise<void>;
  minDate?: Date;
  maxDate?: Date;
  calendar?: DatePickerCalendar;
  minYear?: number;
  maxYear?: number;
  quickDates?: QuickDateOption[];
  loadDayStatuses?: (
    gridStart: Date,
    gridEnd: Date
  ) => Promise<ReadonlyMap<number, DatePickerDayStatus>>;
  modalOrigin?: string;
};

export function DatePickerModal({
  visible,
  onClose,
  selectedDate,
  onDateSelect,
  minDate,
  maxDate,
  calendar,
  minYear,
  maxYear,
  quickDates,
  loadDayStatuses,
  modalOrigin,
}: DatePickerModalProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { todayMs } = useFoodDay();
  const today = calendar === 'food' ? new Date(todayMs) : new Date();
  const webMonthYearLayerStyle = useWebModalLayerStyle({ variant: 'centered' });
  const [currentMonth, setCurrentMonth] = useState(selectedDate);
  const [tempSelectedDate, setTempSelectedDate] = useState(selectedDate);
  const [isMonthYearPickerVisible, setIsMonthYearPickerVisible] = useState(false);
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(getYear(currentMonth));
  const [selectedMonthIndex, setSelectedMonthIndex] = useState(getMonth(currentMonth));

  const [dayStatuses, setDayStatuses] = useState<ReadonlyMap<number, DatePickerDayStatus>>(
    () => new Map()
  );

  const syncPickerState = useCallback(() => {
    setCurrentMonth(selectedDate);
    setTempSelectedDate(selectedDate);
    setSelectedYear(getYear(selectedDate));
    setSelectedMonthIndex(getMonth(selectedDate));
  }, [selectedDate]);

  const currentLanguage = (i18n.language || DEFAULT_LANG) as LanguageKeys;
  const locale = LOCALE_MAP[currentLanguage] || LOCALE_MAP[DEFAULT_LANG];

  const days = monthGridDays(currentMonth).map((day) => day.date);
  const gridStartMs = days[0].getTime();
  const gridEndMs = days[days.length - 1].getTime();

  useEffect(() => {
    if (!visible || !loadDayStatuses) {
      return;
    }

    let cancelled = false;

    loadDayStatuses(new Date(gridStartMs), new Date(gridEndMs))
      .then((statuses) => {
        if (!cancelled) {
          setDayStatuses(statuses);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDayStatuses(new Map());
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, loadDayStatuses, gridStartMs, gridEndMs]);

  const statusLabels: Record<DatePickerDayStatus, string> = {
    tracked: t('datePicker.status.tracked'),
    fasted: t('datePicker.status.fasted'),
  };
  const statusOf = (day: Date): DatePickerDayStatus | undefined =>
    dayStatuses.get(utcDayKeyFromLocalDate(day));
  const legendStatuses = (['tracked', 'fasted'] as const).filter((status) =>
    days.some((day) => statusOf(day) === status)
  );
  const weekRefStart = startOfWeek(today, { weekStartsOn: 0 });
  const weekDayLetters = Array.from({ length: 7 }, (_, i) =>
    format(addDays(weekRefStart, i), 'EEEEE', { locale })
  );

  const monthNames = Array.from({ length: 12 }, (_, i) => {
    const monthDate = setMonth(new Date(2024, 0, 1), i);
    return format(monthDate, 'MMMM', { locale });
  });

  const handlePreviousMonth = () => {
    setCurrentMonth(subMonths(currentMonth, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(addMonths(currentMonth, 1));
  };

  const handleDateSelect = (date: Date) => {
    if (!isDateSelectable(date)) {
      return;
    }

    setTempSelectedDate(date);
  };

  const handleDayPress = (key: string) => {
    const day = days.find((candidate) => String(candidate.getTime()) === key);

    if (day) {
      handleDateSelect(day);
    }
  };

  const handleConfirm = () => {
    setIsConfirmLoading(true);
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    setTimeout(async () => {
      try {
        await onDateSelect(tempSelectedDate);
      } finally {
        setIsConfirmLoading(false);
        onClose();
      }
    }, 0);
  };

  const formatSelectedDate = (date: Date) => {
    const dayName = format(date, 'EEEE', { locale });
    const monthDay = format(date, 'MMM d', { locale });
    return `${dayName},\n${monthDay}`;
  };

  const isDateSelectable = (date: Date) => {
    if (minDate && date < localCalendarDayDate(minDate)) {
      return false;
    }

    if (maxDate && date > localCalendarDayDate(maxDate)) {
      return false;
    }

    return true;
  };

  const handleMonthYearSelect = () => {
    const newDate = setYear(setMonth(new Date(), selectedMonthIndex), selectedYear);
    setCurrentMonth(startOfMonth(newDate));
    setIsMonthYearPickerVisible(false);
  };

  const handleMonthYearPickerOpen = () => {
    setSelectedYear(getYear(currentMonth));
    setSelectedMonthIndex(getMonth(currentMonth));
    setIsMonthYearPickerVisible(true);
  };

  const currentYear = getYear(new Date());
  const defaultMinYear = currentYear - 10;
  const defaultMaxYear = currentYear + 10;
  const minYearToUse = minYear ?? defaultMinYear;
  const maxYearToUse = maxYear ?? defaultMaxYear;
  const years = Array.from({ length: maxYearToUse - minYearToUse + 1 }, (_, i) => maxYearToUse - i);

  return (
    <FullScreenModal
      modalOrigin={modalOrigin}
      visible={visible}
      onClose={onClose}
      onShow={syncPickerState}
      title=""
      scrollable={false}
    >
      <View className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 8 }}
        >
          <View className="px-4 pb-6 pt-2">
            <Text className="mb-1 text-sm font-semibold text-accent-primary">
              {t('datePicker.selectDate')}
            </Text>
            <Text
              className="font-bold leading-tight text-text-primary"
              style={[{ fontSize: theme.typography.fontSize['4xl'] }, displayFont]}
            >
              {formatSelectedDate(tempSelectedDate)}
            </Text>
          </View>

          <View className="px-4">
            <CalendarMonth
              monthLabel={format(currentMonth, 'MMMM yyyy', { locale })}
              onMonthPress={handleMonthYearPickerOpen}
              onPrevious={handlePreviousMonth}
              onNext={handleNextMonth}
              weekdayLabels={weekDayLetters}
              days={days.map((day) => {
                const status = statusOf(day);

                return {
                  key: String(day.getTime()),
                  label: format(day, 'd'),
                  inMonth: isSameMonth(day, currentMonth),
                  isToday: isSameDay(day, today),
                  selected: isSameDay(day, tempSelectedDate),
                  disabled: !isDateSelectable(day),
                  mark: status ? DAY_STATUS_MARKS[status] : undefined,
                  accessibilityLabel: status
                    ? `${format(day, 'PPPP', { locale })}, ${statusLabels[status]}`
                    : undefined,
                };
              })}
              onDayPress={handleDayPress}
              legend={legendStatuses.map((status) => ({
                mark: DAY_STATUS_MARKS[status],
                label: statusLabels[status],
              }))}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-6 pb-2"
              contentContainerStyle={{ gap: theme.spacing.gap.md }}
            >
              {(
                quickDates ?? [
                  {
                    label: t('datePicker.yesterday'),
                    date: localCalendarDayDate(subDays(today, 1)),
                  },
                  { label: t('datePicker.today'), date: localCalendarDayDate(today) },
                  {
                    label: t('datePicker.tomorrow'),
                    date: localCalendarDayDate(addDays(today, 1)),
                  },
                ]
              ).map((option, index) => {
                const isQuickPickActive = isSameDay(tempSelectedDate, option.date);
                const isDisabled = !isDateSelectable(option.date);
                return (
                  <Button
                    key={index}
                    label={option.label}
                    variant={isQuickPickActive ? 'accent' : 'secondary'}
                    size="sm"
                    width="auto"
                    disabled={isDisabled}
                    onPress={() => {
                      if (isDisabled) {
                        return;
                      }

                      setTempSelectedDate(option.date);
                      setCurrentMonth(startOfMonth(option.date));
                    }}
                  />
                );
              })}
            </ScrollView>
          </View>
        </ScrollView>

        <View className="p-6 pt-4" pointerEvents="auto">
          <View
            className="mb-6 h-px"
            style={{
              backgroundColor: theme.colors.background.ink10,
            }}
          />
          <View className="flex-row items-center gap-4" pointerEvents="auto">
            <Button
              label={t('datePicker.cancel')}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={onClose}
            />
            <Button
              label={t('datePicker.confirm')}
              variant="gradientCta"
              size="sm"
              width="flex-1"
              loading={isConfirmLoading}
              disabled={isConfirmLoading || !isDateSelectable(tempSelectedDate)}
              onPress={handleConfirm}
            />
          </View>
        </View>
      </View>

      {isMonthYearPickerVisible ? (
        <Modal
          visible={isMonthYearPickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsMonthYearPickerVisible(false)}
          statusBarTranslucent={Platform.OS !== 'web'}
        >
          <Pressable
            accessible={false}
            focusable={false}
            className="flex-1 items-center justify-center p-4"
            style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webMonthYearLayerStyle]}
            onPress={() => setIsMonthYearPickerVisible(false)}
          >
            <Pressable
              accessible={false}
              focusable={false}
              className="w-full max-w-sm"
              onPress={(e) => e.stopPropagation()}
            >
              <MonthYearPicker
                title={t('datePicker.selectMonthYear')}
                monthHeading={t('datePicker.month')}
                yearHeading={t('datePicker.year')}
                months={monthNames.map((month) => month.substring(0, 3))}
                selectedMonth={selectedMonthIndex}
                onMonthPress={setSelectedMonthIndex}
                years={years}
                selectedYear={selectedYear}
                onYearPress={setSelectedYear}
                cancelLabel={t('datePicker.cancel')}
                confirmLabel={t('datePicker.confirm')}
                onCancel={() => setIsMonthYearPickerVisible(false)}
                onConfirm={handleMonthYearSelect}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </FullScreenModal>
  );
}
