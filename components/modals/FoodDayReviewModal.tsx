import { format } from 'date-fns';
import { Pencil, Trash2 } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { MEAL_TYPE_TITLE_KEYS } from '@/components/nutrition/foodTypes';
import { SkinBox } from '@/components/skin/SkinBox';
import { StatStrip } from '@/components/StatStrip';
import { FormFooter } from '@/components/theme/FormFooter';
import { MenuButton } from '@/components/theme/MenuButton';
import { useSnackbar } from '@/context/SnackbarContext';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';
import { useStoredFoods } from '@/hooks/useStoredFoods';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { TrackedMealEntry } from '@/services/trackedMealLogging';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { editedMealTime, type FoodDayMeal, foodDayMealTime } from '@/utils/foodDayReview';
import { handleError } from '@/utils/handleError';
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';
import type { MealType } from '@/utils/mealTypes';
import { isPlated, MACRO_TONES, type ToneName } from '@/utils/skin';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { type EditedMeal, EditMealModal } from './EditMealModal';
import { FullScreenModal } from './FullScreenModal';

type FoodDayReviewModalProps = {
  meals: readonly FoodDayMeal[];
  initialDate: Date;
  notice?: ReactNode;
  onClose: () => void;
  onSave: (day: { date: Date; meals: TrackedMealEntry[] }) => Promise<void>;
};

type EditingMeal = { meal: FoodDayMeal; time: Date };

type MealRowProps = {
  title: string;
  name: string;
  summary: string;
  diaryNote?: string;
  disabled: boolean;
  onOpen: () => void;
  onMenu: () => void;
};

function MealRow({ title, name, summary, diaryNote, disabled, onOpen, onMenu }: MealRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <SkinBox className="flex-row items-start rounded-card bg-bg-card">
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onOpen}
        className="min-w-0 flex-1 gap-1 py-4 pl-4 active:opacity-70"
      >
        <Text className="text-sm font-semibold tabular-nums text-text-secondary">{title}</Text>
        <Text className="text-base font-semibold text-text-primary">{name}</Text>
        <Text className="text-sm tabular-nums text-text-secondary">{summary}</Text>
        {diaryNote ? (
          <Text className="text-sm" style={{ color: theme.colors.status.warning }}>
            {diaryNote}
          </Text>
        ) : null}
      </Pressable>
      <View className="shrink-0 p-2">
        <MenuButton
          accessibilityLabel={t('common.a11y.moreOptions')}
          onPress={disabled ? undefined : onMenu}
        />
      </View>
    </SkinBox>
  );
}

export function FoodDayReviewModal({
  meals: initialMeals,
  initialDate,
  notice,
  onClose,
  onSave,
}: FoodDayReviewModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const { showSnackbar } = useSnackbar();
  const intake = useIntakeMask();
  const { formatEnergy, formatEnergyWithUnit, unitLabel } = useEnergyUnit();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const isNarrow = useWindowDimensions().width < 380;

  const [startDate] = useState(() => localCalendarDayDate(initialDate));
  const [date, setDate] = useState(startDate);
  const [start] = useState(initialMeals);
  const [meals, setMeals] = useState(initialMeals);
  const [showDatePicker, setShowDatePicker] = useSubModalVisibility(true);
  const [menuKey, setMenuKey] = useSubModalState<string | null>(true, null);
  const [editing, setEditing] = useSubModalState<EditingMeal | null>(true, null);
  const [isSaving, setIsSaving] = useState(false);

  const nested = useCloseAfterNestedModals(onClose);
  const guard = useDiscardGuard({
    visible: true,
    isDirty:
      date.getTime() !== startDate.getTime() ||
      meals.length !== start.length ||
      meals.some((meal, index) => meal !== start[index]),
    onDiscard: nested.closeAfterNested,
  });

  const storedFood = useStoredFoods(meals.flatMap((meal) => meal.ingredients));
  const { logs, dailyNutrients, isLoading } = useNutritionLogs({ mode: 'daily', date });

  const mealTypeTitle = (mealType: MealType) => t(MEAL_TYPE_TITLE_KEYS[mealType]);

  const nameOf = (meal: FoodDayMeal) =>
    mealNameFromFoods(
      meal.ingredients.map((food) => storedFood(food) ?? food),
      meal.mealName
    );

  const diaryNote = (mealType: MealType) => {
    if (isLoading || isSaving || !logs.some((log) => log.type === mealType)) {
      return undefined;
    }

    return intake.isHidden
      ? t('food.dayReview.alreadyLoggedHidden')
      : t('food.dayReview.alreadyLogged', {
          energy: formatEnergyWithUnit(dailyNutrients.byMealType[mealType].calories),
        });
  };

  const mealSummary = (meal: FoodDayMeal) => {
    const foodCount = t('meals.generateAI.foodCount', { count: meal.ingredients.length });

    return intake.isHidden
      ? foodCount
      : t('common.joinDot', {
          first: foodCount,
          second: formatEnergyWithUnit(trackedMealTotals(meal.ingredients).calories),
        });
  };

  const openMeal = (meal: FoodDayMeal) => setEditing({ meal, time: foodDayMealTime(meal, date) });

  const applyMeal = ({ time, ...edited }: EditedMeal) => {
    if (!editing) {
      return;
    }

    const { meal } = editing;
    const next: FoodDayMeal = {
      ...meal,
      ...edited,
      mealName: edited.mealName ?? meal.mealName,
      time: editedMealTime(meal, editing.time, { mealType: edited.mealType, time }),
    };
    setMeals((current) => current.map((item) => (item.key === meal.key ? next : item)));
  };

  const removeMeal = (key: string) => {
    const index = meals.findIndex((meal) => meal.key === key);
    const removed = meals[index];
    setMeals((current) => current.filter((meal) => meal.key !== key));
    showSnackbar('success', t('food.dayReview.removed'), {
      action: t('snackbar.undo'),
      onAction: () =>
        setMeals((current) =>
          current.some((meal) => meal.key === key)
            ? current
            : [...current.slice(0, index), removed, ...current.slice(index)]
        ),
    });
  };

  const save = async () => {
    setIsSaving(true);
    try {
      await onSave({
        date,
        meals: meals.map((meal) => ({
          ingredients: meal.ingredients,
          mealType: meal.mealType,
          mealName: nameOf(meal),
          consumedTime: foodDayMealTime(meal, date),
          changedRows: meal.changedRows,
        })),
      });
      onClose();
    } catch (error) {
      handleError(error, 'FoodDayReviewModal.save', {
        snackbarMessage: t('food.externalLog.review.logError'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const totals = trackedMealTotals(meals.flatMap((meal) => meal.ingredients));
  const total = (key: string, value: string, label: string, plateTone: ToneName) => ({
    key,
    value,
    label,
    plateTone,
    valueColor: theme.colors.text.primary,
  });
  const macroTotal = (key: 'protein' | 'carbs' | 'fat') =>
    total(
      key,
      t('common.weightFormatG', { value: formatRoundedDecimal(totals[key], 1) }),
      t(isNarrow ? `food.macros.${key}Short` : `food.macros.${key}`),
      MACRO_TONES[key]
    );
  const menuMeal = meals.find((meal) => meal.key === menuKey);

  return (
    <FullScreenModal
      visible
      onClose={guard.requestClose}
      title={t('food.dayReview.title')}
      closable={!isSaving}
      footer={
        <FormFooter
          label={t('food.dayReview.log', { count: meals.length })}
          onPress={save}
          loading={isSaving}
        />
      }
    >
      <View className="gap-4 px-4 py-6">
        {notice}
        <DatePickerInput
          selectedDate={date}
          onPress={() => setShowDatePicker(true)}
          disabled={isSaving}
          variant="default"
        />
        {intake.isHidden ? null : (
          <StatStrip
            boxed
            filled
            platedSkin={isPlated(theme.skin) ? theme.skin : undefined}
            items={[
              total(
                'energy',
                formatEnergy(totals.calories, { useGrouping: false }),
                unitLabel,
                'orange'
              ),
              macroTotal('protein'),
              macroTotal('carbs'),
              macroTotal('fat'),
            ]}
            palette={{
              background: theme.colors.background.card,
              border: theme.colors.border.light,
              label: theme.colors.text.secondary,
              unit: theme.colors.text.secondary,
            }}
          />
        )}
        <AiOutputNotice kind="estimate" />

        {meals.map((meal) => (
          <MealRow
            key={meal.key}
            title={t('common.joinDot', {
              first: mealTypeTitle(meal.mealType),
              second: format(foodDayMealTime(meal, date), 'p', { locale: dateFnsLocale }),
            })}
            name={nameOf(meal)}
            summary={mealSummary(meal)}
            diaryNote={diaryNote(meal.mealType)}
            disabled={isSaving}
            onOpen={() => openMeal(meal)}
            onMenu={() => setMenuKey(meal.key)}
          />
        ))}
      </View>

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={date}
        onDateSelect={(next) => {
          setDate(localCalendarDayDate(next));
          setShowDatePicker(false);
        }}
      />

      <BottomPopUpMenu
        visible={menuMeal !== undefined}
        onClose={() => setMenuKey(null)}
        title={menuMeal ? mealTypeTitle(menuMeal.mealType) : ''}
        items={
          menuMeal
            ? [
                { icon: Pencil, title: t('common.edit'), onPress: () => openMeal(menuMeal) },
                ...(meals.length > 1
                  ? [
                      {
                        icon: Trash2,
                        title: t('food.dayReview.removeMeal'),
                        titleColor: theme.colors.status.error,
                        onPress: () => removeMeal(menuMeal.key),
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      <NestedModalScope closer={nested}>
        {editing ? (
          <EditMealModal
            key={editing.meal.key}
            meal={editing.meal}
            time={editing.time}
            onClose={() => setEditing(null)}
            onApply={applyMeal}
          />
        ) : null}
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
    </FullScreenModal>
  );
}
