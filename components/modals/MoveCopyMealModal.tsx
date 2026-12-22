import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { FilterTabs } from '@/components/FilterTabs';
import { SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { Slider } from '@/components/theme/Slider';
import type { MealType } from '@/database/models';
import { KEEP_MEAL_TYPES, type MealTypeTarget } from '@/database/models/mealTypeTarget';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { combineLocalDateAndTime, localCalendarDayDate } from '@/utils/calendarDate';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

type TransferDraft = {
  targetDate: Date;
  targetMealType: MealTypeTarget;
  splitPercentage?: number;
  targetTime?: Date;
};

type MoveCopyMealModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (draft: TransferDraft) => Promise<void>;
  mode: 'move' | 'copy' | 'split';
  title?: string;
  sourceMealType: MealType;
  sourceDate: Date;
  sourceTime?: Date;
  keepEntryTimes?: boolean;
  isLoading?: boolean;
  allowKeepMealTypes?: boolean;
};

const SPLIT_PRESETS = [25, 33, 50, 75];

export function MoveCopyMealModal({
  visible,
  onClose,
  onConfirm,
  mode,
  title: customTitle,
  sourceMealType,
  sourceDate,
  sourceTime,
  keepEntryTimes = false,
  isLoading = false,
  allowKeepMealTypes = false,
}: MoveCopyMealModalProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const offersKeep = allowKeepMealTypes && mode !== 'split';
  const initialMealType: MealTypeTarget = offersKeep ? KEEP_MEAL_TYPES : sourceMealType;
  const draftKeyDeps = [visible ? sourceDate : null, visible ? initialMealType : null];
  const [targetDate, setTargetDate] = useKeyedState<Date>(
    (previous) =>
      previous === undefined || visible ? localCalendarDayDate(sourceDate) : previous.value,
    draftKeyDeps
  );
  const [targetMealType, setTargetMealType] = useKeyedState<MealTypeTarget>(
    (previous) => (previous === undefined || visible ? initialMealType : previous.value),
    draftKeyDeps
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useSubModalVisibility(visible);
  const [isTimePickerVisible, setIsTimePickerVisible] = useSubModalVisibility(visible);
  const [editedTime, setEditedTime] = useKeyedState<Date | undefined>(
    () => undefined,
    [...draftKeyDeps, mode, sourceTime?.getTime()]
  );
  const displayTime = mode === 'split' ? undefined : (editedTime ?? sourceTime);
  const keepsOwnTimes = keepEntryTimes && editedTime === undefined;
  const [splitPercentage, setSplitPercentage] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? 50 : previous.value),
    draftKeyDeps
  );
  const [isSubmitting, setIsSubmitting] = useSubModalVisibility(visible);

  const isBusy = isLoading || isSubmitting;

  let title = customTitle;
  if (!title) {
    if (mode === 'move') {
      title = t('food.actions.moveModalTitle');
    } else if (mode === 'copy') {
      title = t('food.actions.copyModalTitle');
    } else {
      title = t('food.actions.splitModalTitle');
    }
  }

  const mealTabs: { id: MealTypeTarget; label: string }[] = [
    ...(offersKeep
      ? [{ id: KEEP_MEAL_TYPES, label: t('food.actions.keepMealTypes') } as const]
      : []),
    { id: 'breakfast', label: t('food.meals.breakfast') },
    { id: 'lunch', label: t('food.meals.lunch') },
    { id: 'dinner', label: t('food.meals.dinner') },
    { id: 'snack', label: t('food.meals.snacks') },
    { id: 'other', label: t('food.meals.other') },
  ];

  const handleConfirm = async () => {
    if (isBusy) {
      return;
    }

    setIsSubmitting(true);
    await flushLoadingPaint();
    try {
      await onConfirm({
        targetDate,
        targetMealType,
        ...(mode === 'split' ? { splitPercentage } : { targetTime: editedTime }),
      });
      onClose();
    } catch {
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePresetPress = (preset: number) => {
    setSplitPercentage(preset);
  };

  const isConfirmDisabled =
    isBusy || (mode === 'split' && (splitPercentage < 1 || splitPercentage > 99));

  return (
    <BottomPopUp
      visible={visible}
      onClose={isBusy ? undefined : onClose}
      title={title}
      footer={
        <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
          <Button
            label={t('common.cancel')}
            variant="outline"
            size="sm"
            width="flex-1"
            onPress={onClose}
            disabled={isBusy}
          />
          <Button
            label={t('common.confirm')}
            variant="gradientCta"
            size="sm"
            width="flex-1"
            onPress={handleConfirm}
            disabled={isConfirmDisabled}
            loading={isBusy}
          />
        </View>
      }
    >
      <View
        className="gap-5"
        pointerEvents={isBusy ? 'none' : 'auto'}
        style={{ opacity: isBusy ? 0.65 : 1 }}
      >
        <DatePickerInput
          label={t('food.actions.targetDate')}
          selectedDate={targetDate}
          onPress={() => setIsDatePickerVisible(true)}
          disabled={isBusy}
          variant="compact"
        />

        {displayTime ? (
          <TimePickerInput
            selectedTime={displayTime}
            onPress={() => setIsTimePickerVisible(true)}
            disabled={isBusy}
            variant="compact"
            unset={keepsOwnTimes}
            unsetPlaceholder={t('food.actions.keepTheirTimes')}
            showClearButton={keepEntryTimes}
            onClear={() => setEditedTime(undefined)}
            timezoneLabel={format(combineLocalDateAndTime(targetDate, displayTime), 'zzzz', {
              locale: dateFnsLocale,
            })}
          />
        ) : null}

        {mode === 'split' ? (
          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <Text
                className="text-xs font-semibold"
                style={{ color: theme.colors.text.secondary }}
              >
                {t('food.actions.splitPercentage')}
              </Text>
              <Text
                className="font-bold"
                style={{
                  color: theme.colors.accent.primary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {splitPercentage}%
              </Text>
            </View>
            <View className="flex-row gap-2">
              {SPLIT_PRESETS.map((preset) => (
                <SkinPressable
                  tone={splitPercentage === preset ? 'primary' : 'neutral'}
                  key={preset}
                  className="flex-1 items-center justify-center rounded-control border py-2"
                  style={{
                    borderColor:
                      splitPercentage === preset
                        ? theme.colors.accent.primary
                        : theme.colors.background.ink10,
                    backgroundColor:
                      splitPercentage === preset
                        ? theme.colors.accent.primary10
                        : theme.colors.background.ink5,
                  }}
                  onPress={() => handlePresetPress(preset)}
                >
                  <Text
                    className="font-semibold"
                    style={{
                      color:
                        splitPercentage === preset
                          ? (primaryInk ?? theme.colors.accent.primary)
                          : theme.colors.text.secondary,
                      fontSize: theme.typography.fontSize.sm,
                    }}
                  >
                    {preset}%
                  </Text>
                </SkinPressable>
              ))}
            </View>
            <Slider
              value={splitPercentage}
              min={1}
              max={99}
              step={1}
              onChange={setSplitPercentage}
            />
          </View>
        ) : null}

        <View className="gap-2">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
            {t('food.actions.targetMealType')}
          </Text>
          <FilterTabs
            tabs={mealTabs}
            activeTab={targetMealType}
            onTabChange={(tabId) => setTargetMealType(tabId as MealTypeTarget)}
            showContainer={false}
            scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
          />
        </View>
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />

      {isDatePickerVisible ? (
        <DatePickerModal
          visible={isDatePickerVisible}
          onClose={() => setIsDatePickerVisible(false)}
          selectedDate={targetDate}
          onDateSelect={(date) => {
            setTargetDate(localCalendarDayDate(date));
            setIsDatePickerVisible(false);
          }}
        />
      ) : null}
      {displayTime && isTimePickerVisible ? (
        <TimePickerModal
          visible
          title={t('timePicker.selectTime')}
          selectedTime={displayTime}
          onClose={() => setIsTimePickerVisible(false)}
          onTimeSelect={setEditedTime}
        />
      ) : null}
    </BottomPopUp>
  );
}
