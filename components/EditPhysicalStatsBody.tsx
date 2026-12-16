import { subYears } from 'date-fns';
import { Ruler, Scale } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { type Gender } from '@/database/models';
import { useBodyField } from '@/hooks/useBodyField';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { asBirthday } from '@/utils/ageGate';
import { parseBodyText } from '@/utils/bodyLimits';
import {
  formatLocalCalendarDayIso,
  getLocalCalendarYear,
  localCalendarDayDate,
} from '@/utils/calendarDate';
import { parseDobDisplayStringToPickerDate } from '@/utils/fitnessProfilePersistence';
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';

import { BirthdayNotes } from './BirthdayNotes';
import { DatePickerInput } from './modals/DatePickerInput';
import { DatePickerModal } from './modals/DatePickerModal';
import { HeightPickerInput } from './modals/HeightPickerInput';
import { HeightPickerModal } from './modals/HeightPickerModal';
import { SegmentedControl } from './theme/SegmentedControl';
import { StepperInlineInput } from './theme/StepperInlineInput';
import { TextInput } from './theme/TextInput';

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
  const [isHeightPickerVisible, setIsHeightPickerVisible] = useState(false);
  const weightField = useBodyField('weight', weight, units, { submitAttempt, zeroIsUnset: true });
  const heightField = useBodyField('height', height, units, { submitAttempt, zeroIsUnset: true });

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
              <TextInput
                label={t('editFitnessDetails.currentWeight')}
                value={weight}
                onChangeText={(text) => {
                  weightField.onEdit();
                  setWeight(text);
                }}
                onBlur={weightField.onBlur}
                error={weightField.error}
                placeholder="0.0"
                keyboardType="numeric"
                selectTextOnFocus={true}
                icon={
                  <Text className="text-center text-sm font-medium text-text-tertiary">
                    {getWeightUnit(units)}
                  </Text>
                }
              />
            </View>
            <View className="flex-1">
              {units === 'imperial' ? (
                <HeightPickerInput
                  label={t('editFitnessDetails.height')}
                  totalInches={parseFloat(height) || 67}
                  onPress={() => setIsHeightPickerVisible(true)}
                  error={heightField.error}
                />
              ) : (
                <TextInput
                  label={t('editFitnessDetails.height')}
                  value={height}
                  onChangeText={(text) => {
                    const dotIndex = text.indexOf('.');
                    if (dotIndex !== -1 && text.length - dotIndex > 3) {
                      return;
                    }

                    heightField.onEdit();
                    setHeight(text);
                  }}
                  onBlur={heightField.onBlur}
                  error={heightField.error}
                  placeholder="0"
                  keyboardType="numeric"
                  selectTextOnFocus={true}
                  icon={
                    <Text className="text-center text-sm font-medium text-text-tertiary">cm</Text>
                  }
                />
              )}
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
                  onIncrement={() => setFatPercentage((prev) => Math.min(50, (prev ?? 20) + 0.5))}
                  onDecrement={() => setFatPercentage((prev) => Math.max(5, (prev ?? 20) - 0.5))}
                  onChangeValue={(value) => setFatPercentage(Math.min(50, Math.max(5, value)))}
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

      <HeightPickerModal
        visible={isHeightPickerVisible}
        onClose={() => setIsHeightPickerVisible(false)}
        totalInches={parseFloat(height) || 67}
        onHeightSelect={(totalInches) => setHeight(String(totalInches))}
        title={t('heightPicker.selectHeight')}
      />
    </>
  );
}
