import { subWeeks } from 'date-fns';
import { Chip } from 'platework/src/components/Chip';
import { NumericInput } from 'platework/src/components/NumericInput';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TouchableOpacity, View } from 'react-native';

import { ContextFields } from '@/components/cycle/ContextFields';
import { CycleGoals } from '@/components/cycle/CycleGoals';
import { useTheme } from '@/hooks/useTheme';
import { getLocalCalendarYear, localCalendarDayDate } from '@/utils/calendarDate';
import {
  CYCLE_LENGTH_DAYS,
  PERIOD_DURATION_DAYS,
  setupDaysFromText,
} from '@/utils/cycle/preferences';
import type { ContraceptionMethod, CycleGoal, CycleLifeStage } from '@/utils/cycle/types';

import { DatePickerInput } from './modals/DatePickerInput';
import { DatePickerModal } from './modals/DatePickerModal';

export type CycleSetupData = {
  lastPeriodStartDate: Date | null;
  cycleLength: number;
  cycleLengthKnown?: boolean;
  periodDuration: number;
  contraception: ContraceptionMethod;
  lifeStage: CycleLifeStage;
  goals?: CycleGoal[];
};

type EditCycleSetupDataProps = {
  initialData?: Partial<CycleSetupData>;
  onFormChange?: (data: Partial<CycleSetupData>) => void;
  showDatePicker?: boolean;
  showContext?: boolean;
};

export function EditCycleSetupData({
  initialData,
  onFormChange,
  showDatePicker = true,
  showContext = true,
}: EditCycleSetupDataProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const [selectedDate, setSelectedDate] = useState<Date | null>(() =>
    initialData?.lastPeriodStartDate ? localCalendarDayDate(initialData.lastPeriodStartDate) : null
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [cycleLength, setCycleLength] = useState(initialData?.cycleLength ?? 28);
  const [cycleLengthText, setCycleLengthText] = useState<string | null>(null);
  const [periodDurationText, setPeriodDurationText] = useState<string | null>(null);
  const [cycleLengthKnown, setCycleLengthKnown] = useState(initialData?.cycleLengthKnown ?? true);
  const [periodDuration, setPeriodDuration] = useState(initialData?.periodDuration ?? 5);
  const [contraception, setContraception] = useState<ContraceptionMethod>(
    initialData?.contraception ?? 'none'
  );
  const [lifeStage, setLifeStage] = useState<CycleLifeStage>(initialData?.lifeStage ?? 'regular');

  const [goals, setGoals] = useState<CycleGoal[]>(initialData?.goals ?? []);

  useEffect(() => {
    onFormChange?.({
      lastPeriodStartDate: selectedDate,
      cycleLength,
      cycleLengthKnown,
      periodDuration,
      contraception,
      lifeStage,
      goals,
    });
  }, [
    selectedDate,
    cycleLengthKnown,
    cycleLength,
    periodDuration,
    contraception,
    lifeStage,
    goals,
    onFormChange,
  ]);

  return (
    <>
      <View className="gap-6">
        {showContext ? <CycleGoals value={goals} onChange={setGoals} /> : null}
        {showDatePicker && lifeStage !== 'no_bleeding' ? (
          <View>
            {selectedDate != null ? (
              <DatePickerInput
                label={t('onboarding.cycleSetup.anchor.title')}
                selectedDate={selectedDate}
                onPress={() => setIsDatePickerVisible(true)}
              />
            ) : (
              <View className="gap-2">
                <Text className="text-base font-semibold text-text-secondary">
                  {t('onboarding.cycleSetup.anchor.title')}
                </Text>
                <SkinPressable
                  as="touchable"
                  accessibilityRole="button"
                  onPress={() => setIsDatePickerVisible(true)}
                  className="rounded-control border border-border-default px-4 py-4"
                  style={{ borderColor: theme.colors.border.default }}
                >
                  <Text style={{ color: theme.colors.text.secondary }}>
                    {t('onboarding.cycleSetup.anchor.tapToSelect')}
                  </Text>
                </SkinPressable>
              </View>
            )}
            {selectedDate != null ? (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setSelectedDate(null)}
                className="mt-2 self-start"
              >
                <Text style={{ color: theme.colors.accent.primary }} className="text-sm">
                  {t('onboarding.cycleSetup.anchor.skipInstead')}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {lifeStage !== 'no_bleeding' || !showContext ? (
          <View>
            <Text className="mb-3 text-base font-semibold text-text-secondary">
              {t('onboarding.cycleSetup.length.cycleLength')}
            </Text>
            <Chip
              label={t('cycle.complete.unknownLength')}
              selected={!cycleLengthKnown}
              role="checkbox"
              onPress={() => setCycleLengthKnown(!cycleLengthKnown)}
            />
            <View className="mt-3 flex-row gap-4">
              <NumericInput
                label={t('onboarding.cycleSetup.length.cycleLengthLabel')}
                value={cycleLengthText ?? cycleLength.toString()}
                onBlur={() => setCycleLengthText(null)}
                onChangeText={(value) => {
                  setCycleLengthText(value);
                  setCycleLength((previous) =>
                    setupDaysFromText(value, CYCLE_LENGTH_DAYS, previous)
                  );
                }}
                onIncrement={() => {
                  setCycleLengthText(null);
                  setCycleLength((value) => Math.min(CYCLE_LENGTH_DAYS.max, value + 1));
                }}
                onDecrement={() => {
                  setCycleLengthText(null);
                  setCycleLength((value) => Math.max(CYCLE_LENGTH_DAYS.min, value - 1));
                }}
                unit={t('common.days.label')}
              />
              <NumericInput
                label={t('onboarding.cycleSetup.length.periodDurationLabel')}
                value={periodDurationText ?? periodDuration.toString()}
                onBlur={() => setPeriodDurationText(null)}
                onChangeText={(value) => {
                  setPeriodDurationText(value);
                  setPeriodDuration((previous) =>
                    setupDaysFromText(value, PERIOD_DURATION_DAYS, previous)
                  );
                }}
                onIncrement={() => {
                  setPeriodDurationText(null);
                  setPeriodDuration((value) => Math.min(PERIOD_DURATION_DAYS.max, value + 1));
                }}
                onDecrement={() => {
                  setPeriodDurationText(null);
                  setPeriodDuration((value) => Math.max(PERIOD_DURATION_DAYS.min, value - 1));
                }}
                unit={t('common.days.label')}
              />
            </View>
          </View>
        ) : null}

        {showContext ? (
          <ContextFields
            lifeStage={lifeStage}
            contraception={contraception}
            onLifeStageChange={setLifeStage}
            onContraceptionChange={setContraception}
          />
        ) : null}
      </View>

      <DatePickerModal
        visible={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        selectedDate={selectedDate ?? new Date()}
        onDateSelect={(date) => {
          setSelectedDate(localCalendarDayDate(date));
          setIsDatePickerVisible(false);
        }}
        maxDate={localCalendarDayDate(new Date())}
        maxYear={getLocalCalendarYear(new Date())}
        quickDates={[
          {
            label: t('common.oneWeekAgo'),
            date: localCalendarDayDate(subWeeks(new Date(), 1)),
          },
          {
            label: t('common.weeksAgo', { count: 2 }),
            date: localCalendarDayDate(subWeeks(new Date(), 2)),
          },
          {
            label: t('common.weeksAgo', { count: 4 }),
            date: localCalendarDayDate(subWeeks(new Date(), 4)),
          },
        ]}
      />
    </>
  );
}
