import { subYears } from 'date-fns';
import { Ruler, Scale } from 'lucide-react-native';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { type Gender } from '@/database/models';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { asBirthday } from '@/utils/ageGate';
import { clampBodyDisplay, parseBodyText } from '@/utils/bodyLimits';
import {
  formatLocalCalendarDayIso,
  getLocalCalendarYear,
  localCalendarDayDate,
} from '@/utils/calendarDate';
import { parseDobDisplayStringToPickerDate } from '@/utils/fitnessProfilePersistence';
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay } from '@/utils/unitConversion';

import { BirthdayNotes } from './BirthdayNotes';
import { BodyMeasureInput } from './BodyMeasureInput';
import { DatePickerInput } from './modals/DatePickerInput';
import { DatePickerModal } from './modals/DatePickerModal';

export type PhysicalStats = {
  dob: string;
  gender: Gender;
  weight: string;
  height: string;
  fatPercentage?: number;
  units: 'imperial' | 'metric';
};

type EditPhysicalStatsBodyProps = {
  initialData?: Partial<PhysicalStats>;
  units: 'imperial' | 'metric';
  onFormChange?: (data: PhysicalStats) => void;
  onUnitsChange?: (units: 'imperial' | 'metric') => void;
  submitAttempt?: number;
};

export function EditPhysicalStatsBody({
  initialData,
  units,
  onFormChange,
  onUnitsChange,
  submitAttempt,
}: EditPhysicalStatsBodyProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatDecimal } = useFormatAppNumber();
  const [dob, setDob] = useState(initialData?.dob ?? '');
  const [gender, setGender] = useState<Gender>(initialData?.gender ?? 'other');
  const [weight, setWeight] = useKeyedState<string>(
    (previous) =>
      previous === undefined
        ? formatDecimal(parseFloat(initialData?.weight || '0'), 2)
        : formatDecimal(
            kgToDisplay(
              displayToKg(parseBodyText(previous.value) ?? 0, previous.deps[0] as typeof units),
              units
            ),
            2
          ),
    [units]
  );
  const [height, setHeight] = useKeyedState<string>(
    (previous) =>
      previous === undefined
        ? (initialData?.height ?? '0')
        : String(
            Math.round(
              cmToDisplay(
                displayToCm(parseBodyText(previous.value) ?? 0, previous.deps[0] as typeof units),
                units
              ) * 100
            ) / 100
          ),
    [units]
  );
  const [fatPercentage, setFatPercentage] = useState<number | null>(
    initialData?.fatPercentage ?? null
  );
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);

  const handleDateSelect = useCallback((date: Date) => {
    const answer = asBirthday(localCalendarDayDate(date));
    if (answer) {
      setDob(formatLocalCalendarDayIso(answer));
    }
  }, []);

  useEffect(() => {
    onFormChange?.({
      dob,
      gender,
      weight,
      height,
      fatPercentage: fatPercentage ?? undefined,
      units,
    });
  }, [dob, gender, weight, height, fatPercentage, units, onFormChange]);

  return (
    <>
      <View className="gap-8 px-4 pb-6 pt-2">
        <View className="gap-2">
          <Text className="ml-1 text-sm font-semibold text-text-tertiary">
            {t('editFitnessDetails.units')}
          </Text>
          <SegmentedControl
            options={[
              {
                label: t('editFitnessDetails.imperial'),
                value: 'imperial',
                icon: (_selected: boolean, color: string) => (
                  <Scale size={theme.iconSize.md} color={color} />
                ),
              },
              {
                label: t('editFitnessDetails.metric'),
                value: 'metric',
                icon: (_selected: boolean, color: string) => (
                  <Ruler size={theme.iconSize.md} color={color} />
                ),
              },
            ]}
            value={units}
            onValueChange={(val) => onUnitsChange?.(val as 'imperial' | 'metric')}
          />
        </View>

        <View className="gap-2">
          <Text className="ml-1 text-sm font-semibold text-text-tertiary">
            {t('editPersonalInfo.dateOfBirth')}
          </Text>
          <DatePickerInput
            hideLabel
            unset={!dob}
            unsetPlaceholder={t('editPersonalInfo.dateOfBirthPlaceholder')}
            selectedDate={parseDobDisplayStringToPickerDate(dob)}
            onPress={() => setIsDatePickerVisible(true)}
          />
          <BirthdayNotes
            birthday={dob ? parseDobDisplayStringToPickerDate(dob) : null}
            onClear={() => setDob('')}
          />
        </View>

        <View className="gap-2">
          <Text className="ml-1 text-sm font-semibold text-text-tertiary">
            {t('editFitnessDetails.gender')}
          </Text>
          <SegmentedControl
            options={[
              { label: t('editFitnessDetails.male'), value: 'male' },
              { label: t('editFitnessDetails.female'), value: 'female' },
              { label: t('editFitnessDetails.other'), value: 'other' },
            ]}
            value={gender}
            onValueChange={(val) => setGender(val as Gender)}
          />
        </View>

        <View className="gap-4">
          <Text className="ml-1 text-xl font-bold text-text-primary">
            {t('editFitnessDetails.bodyStats')}
          </Text>
          <View className="flex-row gap-4">
            <View className="flex-1">
              <BodyMeasureInput
                measure="weight"
                label={t('editFitnessDetails.currentWeight')}
                value={weight}
                units={units}
                onChange={setWeight}
                submitAttempt={submitAttempt}
                zeroIsUnset
              />
            </View>
            <View className="flex-1">
              <BodyMeasureInput
                measure="height"
                label={t('editFitnessDetails.height')}
                value={height}
                units={units}
                onChange={setHeight}
                submitAttempt={submitAttempt}
                zeroIsUnset
              />
            </View>
          </View>

          <View className="mt-4">
            <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <Text className="text-sm font-medium text-text-secondary">
                {t('editFitnessDetails.fatPercentage')}
              </Text>
              {fatPercentage === null ? (
                <Pressable
                  onPress={() => setFatPercentage(20)}
                  className="ml-auto shrink active:opacity-70"
                >
                  <Text
                    className="text-right text-sm font-medium"
                    style={{ color: theme.colors.text.tertiary }}
                  >
                    {t('editFitnessDetails.fatPercentageNotSet')}
                  </Text>
                </Pressable>
              ) : (
                <View className="flex-row items-center gap-2">
                  <Pressable onPress={() => setFatPercentage(null)} className="active:opacity-70">
                    <Text
                      className="text-sm font-medium"
                      style={{ color: theme.colors.text.tertiary }}
                    >
                      {t('common.clear')}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
            {fatPercentage !== null ? (
              <View className="mt-3">
                <StepperInlineInput
                  label={t('editFitnessDetails.fatPercentage')}
                  value={fatPercentage}
                  maxFractionDigits={1}
                  onIncrement={() =>
                    setFatPercentage((prev) =>
                      clampBodyDisplay('bodyFat', (prev ?? 20) + 0.5, units)
                    )
                  }
                  onDecrement={() =>
                    setFatPercentage((prev) =>
                      clampBodyDisplay('bodyFat', (prev ?? 20) - 0.5, units)
                    )
                  }
                  onChangeValue={(value) =>
                    setFatPercentage(clampBodyDisplay('bodyFat', value, units))
                  }
                  unit="%"
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <DatePickerModal
        visible={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        selectedDate={parseDobDisplayStringToPickerDate(dob)}
        onDateSelect={handleDateSelect}
        minYear={1900}
        maxYear={getLocalCalendarYear(new Date())}
        quickDates={[
          {
            label: t('datePicker.xYearsAgo', { count: 18 }),
            date: localCalendarDayDate(subYears(new Date(), 18)),
          },
          {
            label: t('datePicker.xYearsAgo', { count: 25 }),
            date: localCalendarDayDate(subYears(new Date(), 25)),
          },
          {
            label: t('datePicker.xYearsAgo', { count: 30 }),
            date: localCalendarDayDate(subYears(new Date(), 30)),
          },
        ]}
      />
    </>
  );
}
