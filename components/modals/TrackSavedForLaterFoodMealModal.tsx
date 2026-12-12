import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { FilterTabs } from '@/components/FilterTabs';
import { SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { QuoteCallout } from '@/components/theme/QuoteCallout';
import { Slider } from '@/components/theme/Slider';
import type { MealType } from '@/database/models';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';

type TrackSavedForLaterFoodMealModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (
    targetDate: Date,
    targetMealType: MealType,
    splitPercentage?: number
  ) => Promise<void>;
  mode: 'move' | 'copy' | 'split';
  title?: string;
  note?: string;
  sourceMealType: MealType;
  sourceDate: Date;
  isLoading?: boolean;
  mealName?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
};

const SPLIT_PRESETS = [25, 33, 50, 75];

export function TrackSavedForLaterFoodMealModal({
  visible,
  onClose,
  onConfirm,
  mode,
  title: customTitle,
  note,
  sourceMealType,
  sourceDate,
  isLoading = false,
  mealName,
  calories = 0,
  protein = 0,
  carbs = 0,
  fat = 0,
}: TrackSavedForLaterFoodMealModalProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();
  const resetKey = [visible ? sourceDate : null, visible ? sourceMealType : null];
  const [targetDate, setTargetDate] = useKeyedState<Date>(
    (previous) =>
      previous === undefined || visible ? localCalendarDayDate(sourceDate) : previous.value,
    resetKey
  );
  const [targetMealType, setTargetMealType] = useKeyedState<MealType>(
    (previous) => (previous === undefined || visible ? sourceMealType : previous.value),
    resetKey
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useSubModalVisibility(visible);
  const [splitPercentage, setSplitPercentage] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? 50 : previous.value),
    resetKey
  );
  const [isSubmitting, setIsSubmitting] = useSubModalState(visible, false);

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

  const mealTabs: { id: MealType; label: string }[] = [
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
      await onConfirm(targetDate, targetMealType, mode === 'split' ? splitPercentage : undefined);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePresetPress = (preset: number) => {
    setSplitPercentage(preset);
  };

  const isConfirmDisabled =
    isBusy || (mode === 'split' && (splitPercentage < 1 || splitPercentage > 99));

  const hasNutrition = calories > 0 || protein > 0 || carbs > 0 || fat > 0;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      closable={!isBusy}
      title={title ?? ''}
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
        className="px-4"
        pointerEvents={isBusy ? 'none' : 'auto'}
        style={{ opacity: isBusy ? 0.65 : 1 }}
      >
        {hasNutrition ? (
          <FoodNutritionSectionCard
            food={{
              name: mealName || title || '',
              category: '',
              calories,
              protein,
              carbs,
              fat,
            }}
            canEdit={false}
            mode="meal"
            nutritionalData={{ fiber: 0, saturatedFat: 0, sodium: 0 }}
            servingSize={1}
            servingBasis="per_serving"
            isLoadingDetails={false}
          />
        ) : null}

        {note ? (
          <View className="mt-2">
            <QuoteCallout text={note} />
          </View>
        ) : null}

        <View className="mt-6">
          <DatePickerInput
            label={t('food.actions.targetDate')}
            selectedDate={targetDate}
            onPress={() => setIsDatePickerVisible(true)}
            disabled={isBusy}
            variant="compact"
          />
        </View>

        {mode === 'split' ? (
          <View className="mt-6 gap-2">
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

        <View className="mt-6 gap-2">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
            {t('food.actions.targetMealType')}
          </Text>
          <FilterTabs
            tabs={mealTabs}
            activeTab={targetMealType}
            onTabChange={(tabId) => setTargetMealType(tabId as MealType)}
            showContainer={false}
            scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
          />
        </View>
      </View>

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
    </FullScreenModal>
  );
}
