import { CalendarDays } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { CheckBoxIndicator } from 'platework/src/components/CheckRadioBox';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { PlatedOptionIndicator } from 'platework/src/skin/PlatedOptionRow';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { isPlated, listCardTones } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { MEAL_TYPES } from '@/components/nutrition/foodTypes';
import type { MealType } from '@/database/models/NutritionLog';
import { type RecentLoggedDay, useCopyDaySource } from '@/hooks/useCopyDaySource';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  calendarDateFromRecordDay,
  formatUtcNormalizedDayWithWeekdayIntl,
  localCalendarDayDate,
  localCalendarDayPlusDays,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';
import {
  allCopyDayItemIds,
  type CopyDayItem,
  copyDaySelectionSummary,
  selectedLogIds,
} from '@/utils/copyDaySelection';
import { toggleHaptic } from '@/utils/feedbackHaptics';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';

type CopyDayFromHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
  targetDate: Date;
  targetDayItemCount: number;
  onConfirm: (logIds: string[], sourceDate: Date) => Promise<void>;
  isLoading?: boolean;
  initialSourceDate?: Date | null;
  sourceMealType?: MealType;
  targetMealType?: MealType;
};

function mealTitleKey(mealType: MealType): string {
  return MEAL_TYPES.find((meal) => meal.type === mealType)?.titleKey ?? 'food.meals.other';
}

function localDateFromDayKey(dayKey: number): Date {
  return calendarDateFromRecordDay(dayKey, '+00:00');
}

export function CopyDayFromHistoryModal({
  visible,
  onClose,
  targetDate,
  targetDayItemCount,
  onConfirm,
  isLoading = false,
  initialSourceDate = null,
  sourceMealType,
  targetMealType,
}: CopyDayFromHistoryModalProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const displayFont = useDisplayFont();
  const primaryInk = useSkinInk('primary');
  const warningInk = useSkinInk('warning');
  const highlightInk = useSkinInk('highlight');
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const intake = useIntakeMask();

  const [sourceDate, setSourceDate] = useKeyedState<Date | null>(
    () => (visible && initialSourceDate ? localCalendarDayDate(initialSourceDate) : null),
    [visible]
  );
  const [deselectedItemIds, setDeselectedItemIds] = useKeyedState<ReadonlySet<string>>(
    (previous) => (previous === undefined || !visible ? new Set() : previous.value),
    [visible]
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useSubModalVisibility(visible);
  const [isSubmitting, setIsSubmitting] = useSubModalVisibility(visible);

  const isBusy = isLoading || isSubmitting;

  const { recentDays, isLoadingRecentDays, sections, isLoadingPreview, isSourceEmpty } =
    useCopyDaySource({
      enabled: visible,
      targetDate,
      sourceDate,
      mealType: sourceMealType,
    });

  const chooseSourceDate = (date: Date) => {
    setSourceDate(localCalendarDayDate(date));
    setDeselectedItemIds(new Set());
  };

  const toggleItem = (itemId: string) => {
    setDeselectedItemIds((previous) => {
      const next = new Set(previous);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }

      return next;
    });
  };

  const summary = copyDaySelectionSummary(sections, deselectedItemIds);
  const allIds = allCopyDayItemIds(sections);
  const isEverythingSelected = summary.itemCount === allIds.length && allIds.length > 0;

  const toggleSelectAll = () => {
    setDeselectedItemIds(isEverythingSelected ? new Set(allIds) : new Set());
  };

  const handleConfirm = async () => {
    if (isBusy || !sourceDate) {
      return;
    }

    setIsSubmitting(true);
    await flushLoadingPaint();
    try {
      await onConfirm(selectedLogIds(sections, deselectedItemIds), sourceDate);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const isConfirmDisabled = isBusy || !sourceDate || summary.itemCount === 0;
  const latestSelectableSourceDate = localCalendarDayPlusDays(targetDate, -1);

  const renderRecentDay = (day: RecentLoggedDay) => {
    const isSelected = sourceDate !== null && utcDayKeyFromLocalDate(sourceDate) === day.dayKey;

    return (
      <SkinPressable
        tone={isSelected ? 'primary' : 'neutral'}
        key={day.dayKey}
        className="flex-row items-center justify-between rounded-control border px-4 py-3"
        style={{
          borderColor: isSelected ? theme.colors.accent.primary : theme.colors.background.ink10,
          backgroundColor: isSelected ? theme.colors.tint.primary10 : theme.colors.background.tint,
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        onPress={() => chooseSourceDate(localDateFromDayKey(day.dayKey))}
      >
        <Text
          className="font-semibold"
          style={[
            displayFont,
            {
              color: isSelected
                ? (primaryInk ?? theme.colors.accent.primary)
                : theme.colors.text.primary,
              fontSize: theme.typography.fontSize.sm,
            },
          ]}
        >
          {formatUtcNormalizedDayWithWeekdayIntl(day.dayKey, locale)}
        </Text>
        <Text
          style={{
            color: isSelected && primaryInk ? primaryInk : theme.colors.text.secondary,
            fontSize: theme.typography.fontSize.xs,
            ...intake.blur,
          }}
        >
          {t('food.actions.copyDayRecentDaySummary', {
            count: day.itemCount,
            calories: formatEnergyWithUnit(intake.mask(day.calories)),
          })}
        </Text>
      </SkinPressable>
    );
  };

  const renderItem = (item: CopyDayItem) => {
    const isSelected = !deselectedItemIds.has(item.id);

    return (
      <Pressable
        key={item.id}
        accessibilityRole="checkbox"
        aria-checked={isSelected}
        onPress={() => {
          toggleHaptic(!isSelected);
          toggleItem(item.id);
        }}
      >
        <View className={`flex-row items-center gap-3 ${plated ? 'px-3 py-3' : 'py-2'}`}>
          {plated ? (
            <PlatedOptionIndicator selected={isSelected} round={false} />
          ) : (
            <CheckBoxIndicator checked={isSelected} size="sm" accentFlat />
          )}
          <Text
            className={`flex-1 ${plated ? 'font-semibold' : ''}`}
            numberOfLines={plated ? 2 : 1}
            style={{
              color: isSelected ? theme.colors.text.primary : theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            {item.label}
          </Text>
          <Text
            className={plated ? 'font-semibold tabular-nums' : undefined}
            style={[
              {
                color:
                  plated && isSelected ? theme.colors.text.primary : theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.xs,
              },
              intake.blur,
            ]}
          >
            {t('food.actions.copyDayItemCalories', {
              calories: formatEnergyWithUnit(intake.mask(item.calories)),
            })}
          </Text>
        </View>
      </Pressable>
    );
  };

  const renderPreview = () => {
    if (sourceDate === null) {
      return null;
    }

    if (isLoadingPreview) {
      return (
        <View className="items-center py-6">
          <ActivityIndicator color={theme.colors.accent.primary} />
        </View>
      );
    }

    if (isSourceEmpty) {
      return (
        <Text
          className="py-4 text-center"
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
        >
          {t('food.actions.copyDaySourceEmpty')}
        </Text>
      );
    }

    return (
      <View className="gap-4">
        <View className="flex-row items-center justify-between">
          <SectionLabel>{t('food.actions.copyDayItemsToCopy')}</SectionLabel>
          <SkinPressable
            tone="highlight"
            accessibilityRole="button"
            className={plated ? 'rounded-tag px-3 py-2' : undefined}
            onPress={toggleSelectAll}
          >
            <Text
              className="font-semibold"
              style={{
                color: highlightInk ?? theme.colors.accent.primary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              {isEverythingSelected
                ? t('food.actions.copyDayDeselectAll')
                : t('food.actions.copyDaySelectAll')}
            </Text>
          </SkinPressable>
        </View>

        {sections.map((section, index) =>
          plated ? (
            <PlatedBandCard
              key={section.mealType}
              {...listCardTones(index)}
              title={t(section.titleKey)}
              ruled
            >
              {section.items.map(renderItem)}
            </PlatedBandCard>
          ) : (
            <View key={section.mealType} className="gap-1">
              <Text
                className="font-semibold"
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.xs,
                }}
              >
                {t(section.titleKey)}
              </Text>
              {section.items.map(renderItem)}
            </View>
          )
        )}
      </View>
    );
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={isBusy ? undefined : onClose}
      title={
        sourceMealType === undefined
          ? t('food.actions.copyDayModalTitle')
          : t('food.actions.copyMealTitle', {
              meal: t(mealTitleKey(sourceMealType)),
            })
      }
      footer={
        <View className="gap-3">
          {summary.itemCount > 0 ? (
            <Text
              className="text-center"
              style={[
                {
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.xs,
                },
                intake.blur,
              ]}
            >
              {t('food.actions.copyDaySelectionSummary', {
                count: summary.itemCount,
                calories: formatEnergyWithUnit(intake.mask(summary.calories)),
              })}
            </Text>
          ) : null}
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
        </View>
      }
    >
      <View
        className="gap-5"
        pointerEvents={isBusy ? 'none' : 'auto'}
        style={{ opacity: isBusy ? 0.65 : 1 }}
      >
        {targetDayItemCount > 0 ? (
          <SkinBox
            tone="warning"
            className="flex-row items-center gap-3 rounded-control px-4 py-3"
            style={{ backgroundColor: theme.colors.tint.info10 }}
          >
            <CalendarDays size={theme.iconSize.sm} color={warningInk ?? theme.colors.status.info} />
            <Text
              className="flex-1"
              style={{
                color: warningInk ?? theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              {t('food.actions.copyDayTargetNotEmpty', { count: targetDayItemCount })}
            </Text>
          </SkinBox>
        ) : null}

        {targetMealType === undefined ? null : (
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.xs,
            }}
          >
            {t('food.actions.copyMealTargetNote', {
              meal: t(mealTitleKey(targetMealType)),
            })}
          </Text>
        )}

        <View className="gap-2">
          <SectionLabel>{t('food.actions.copyDayRecentDays')}</SectionLabel>

          {isLoadingRecentDays ? (
            <View className="items-center py-4">
              <ActivityIndicator color={theme.colors.accent.primary} />
            </View>
          ) : (
            <View className="gap-2">
              {recentDays.length === 0 ? (
                <Text
                  style={{
                    color: theme.colors.text.secondary,
                    fontSize: theme.typography.fontSize.sm,
                  }}
                >
                  {t('food.actions.copyDayNoRecentDays')}
                </Text>
              ) : (
                recentDays.map(renderRecentDay)
              )}
            </View>
          )}
        </View>

        <DatePickerInput
          calendar="food"
          label={t('food.actions.sourceDate')}
          selectedDate={sourceDate ?? latestSelectableSourceDate}
          onPress={() => setIsDatePickerVisible(true)}
          disabled={isBusy}
          variant="compact"
        />

        {renderPreview()}
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />

      {isDatePickerVisible ? (
        <DatePickerModal
          calendar="food"
          visible={isDatePickerVisible}
          onClose={() => setIsDatePickerVisible(false)}
          selectedDate={sourceDate ?? latestSelectableSourceDate}
          maxDate={latestSelectableSourceDate}
          quickDates={recentDays.slice(0, 3).map((day) => ({
            label: formatUtcNormalizedDayWithWeekdayIntl(day.dayKey, locale),
            date: localDateFromDayKey(day.dayKey),
          }))}
          onDateSelect={(date) => {
            chooseSourceDate(date);
            setIsDatePickerVisible(false);
          }}
        />
      ) : null}
    </BottomPopUp>
  );
}
