import { useRouter } from 'expo-router';
import { Button } from 'platework/src/components/Button';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { BirthdayNotes } from '@/components/BirthdayNotes';
import { BodyMeasureInput } from '@/components/BodyMeasureInput';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { Units } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { getHealthBodyMetricsPrefill } from '@/hooks/useHealthBodyMetricsPrefill';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { commitOnboardingProfile } from '@/services/onboardingAnswersApply';
import { asBirthday, birthdayPickerDate } from '@/utils/ageGate';
import type { CompleteOnboardingAnswers } from '@/utils/aiOnboarding/contract';
import { clampBodyDisplay, readBodyText } from '@/utils/bodyLimits';
import {
  formatLocalCalendarDayIso,
  localCalendarDayDate,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { enteredReading, typedValue, usableDateOfBirthMs } from '@/utils/healthProfilePrefill';
import { inBackground } from '@/utils/inBackground';
import {
  type PersonalizedSetupData,
  pickBodyStats,
  readBodyStatsDraft,
  readPersonalizedSetup,
  writeBodyStatsDraft,
} from '@/utils/onboardingDraft';
import { onboardingProgress, routeAfter, toHref } from '@/utils/onboardingRoutes';
import { setCurrentOnboardingStep } from '@/utils/onboardingService';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';

const toFieldText = (value: number): string => String(Math.round(value * 10) / 10);

export default function PersonalizedBodyStatsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { units: settingUnits, useBfForCalculations, trackingFocus } = useSettings();
  const { step, total } = onboardingProgress('personalized', trackingFocus, 'bodyStats');

  const [setupData, setSetupData] = useState<PersonalizedSetupData>({});
  const [units, setUnits] = useState<Units>(settingUnits);
  const [height, setHeight] = useState(typedValue(''));
  const [weight, setWeight] = useState(typedValue(''));
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [birthdayEstimated, setBirthdayEstimated] = useState(false);
  const [isBirthdayPickerVisible, setIsBirthdayPickerVisible] = useState(false);
  const [bodyFat, setBodyFat] = useState(typedValue<number | null>(null));
  const [isSaving, setIsSaving] = useState(false);
  const [submitAttempt, setSubmitAttempt] = useState(0);

  useEffect(() => {
    async function load() {
      const [saved, storedUnits] = await Promise.all([
        readPersonalizedSetup(),
        SettingsService.get(SETTINGS.units),
      ]);
      setSetupData(saved);
      const resolvedUnits = saved.units ?? storedUnits;
      setUnits(resolvedUnits);

      const draft = await readBodyStatsDraft();
      const prefill = await getHealthBodyMetricsPrefill(resolvedUnits);

      if (draft.weightKg !== undefined) {
        setWeight(typedValue(toFieldText(kgToDisplay(draft.weightKg, resolvedUnits))));
      } else if (prefill.weight) {
        setWeight({ value: prefill.weight, origin: prefill.health?.weight ?? 'typed' });
      }

      if (draft.heightCm !== undefined) {
        setHeight(typedValue(toFieldText(cmToDisplay(draft.heightCm, resolvedUnits))));
      } else if (prefill.height) {
        setHeight({ value: prefill.height, origin: prefill.health?.height ?? 'typed' });
      }

      if (draft.bodyFatPercent !== undefined) {
        setBodyFat(typedValue<number | null>(draft.bodyFatPercent));
      } else if (prefill.bodyFat != null) {
        setBodyFat({ value: prefill.bodyFat, origin: prefill.health?.bodyFat ?? 'typed' });
      }

      if (draft.birthDate) {
        setBirthday(localCalendarDayDate(parseLocalCalendarDate(draft.birthDate)));
        setBirthdayEstimated(draft.dobEstimated === true);
      } else if (prefill.health) {
        const dobMs = usableDateOfBirthMs(prefill.health, Date.now());
        if (dobMs !== undefined) {
          setBirthday(localCalendarDayDate(new Date(dobMs)));
          setBirthdayEstimated(false);
        }
      }
    }

    inBackground(load(), 'PersonalizedBodyStatsScreen.load');
  }, []);

  const handleContinue = useCallback(async () => {
    const weightKg = readBodyText('weight', weight.value, units);
    const heightCm = readBodyText('height', height.value, units);
    if (weightKg === null || heightCm === null) {
      setSubmitAttempt((attempt) => attempt + 1);
      return;
    }

    setIsSaving(true);
    try {
      const answers: CompleteOnboardingAnswers = {
        ...(setupData.fullName?.trim() ? { fullName: setupData.fullName.trim() } : {}),
        units,
        gender: setupData.gender ?? 'other',
        ...(birthday ? { birthDate: formatLocalCalendarDayIso(birthday) } : {}),
        ...(birthday && birthdayEstimated ? { dobEstimated: true } : {}),
        heightCm,
        weightKg,
        ...(bodyFat.value !== null ? { bodyFatPercent: bodyFat.value } : {}),
        liftingExperience: setupData.liftingExperience ?? 'beginner',
        activityLevel: setupData.activityLevel ?? 2,
        fitnessGoal: setupData.fitnessGoal ?? 'general',
        weightGoal: setupData.weightGoal ?? 'maintain',
      };

      const nowMs = Date.now();
      await writeBodyStatsDraft(pickBodyStats(answers));
      await commitOnboardingProfile(answers, {
        useBodyFat: useBfForCalculations,
        readings: {
          weightReading: enteredReading(weight.origin, weightKg, nowMs),
          heightReading: enteredReading(height.origin, heightCm, nowMs),
          ...(bodyFat.value !== null
            ? { bodyFatReading: enteredReading(bodyFat.origin, bodyFat.value, nowMs) }
            : {}),
        },
      });
      await setCurrentOnboardingStep('/app/onboarding/personalized-body-stats');
      router.navigate(toHref(routeAfter('personalized', trackingFocus, 'bodyStats')));
    } catch (e) {
      handleError(e, 'personalizedBodyStats.handleContinue', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    weight,
    height,
    units,
    bodyFat,
    birthday,
    birthdayEstimated,
    setupData,
    router,
    t,
    trackingFocus,
    useBfForCalculations,
  ]);

  const hasBodyValues = weight.value.trim() !== '' && height.value.trim() !== '';

  const typeBodyFat = (value: number | null) => setBodyFat(typedValue(value));

  const footer = (
    <>
      {isSaving ? (
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      ) : (
        <Button
          label={t('onboarding.quickBodyStats.continue')}
          onPress={handleContinue}
          variant="gradientCta"
          size="md"
          width="full"
          disabled={!hasBodyValues || isSaving}
        />
      )}
      <View style={{ height: theme.spacing.margin.md }} />
    </>
  );

  return (
    <OnboardingScrollScaffold
      keyboardAware
      header={<QuickSetupProgressBar current={step} total={total} />}
      footer={footer}
      overlays={
        <DatePickerModal
          visible={isBirthdayPickerVisible}
          onClose={() => setIsBirthdayPickerVisible(false)}
          selectedDate={birthdayPickerDate(birthday)}
          onDateSelect={(date) => {
            const answer = asBirthday(localCalendarDayDate(date));
            if (answer) {
              setBirthday(answer);
              setBirthdayEstimated(false);
            }

            setIsBirthdayPickerVisible(false);
          }}
          minYear={1920}
          maxYear={new Date().getFullYear() - 10}
        />
      }
    >
      <View className="gap-6 px-6 pt-6">
        <View>
          <Text className="mb-1 text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
            {t('onboarding.quickBodyStats.title')}
          </Text>
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            {t('onboarding.quickBodyStats.subtitle')}
          </Text>
        </View>

        <View className="flex-row gap-4">
          <View className="flex-1">
            <BodyMeasureInput
              measure="weight"
              label={t('onboarding.quickBodyStats.weight')}
              value={weight.value}
              units={units}
              onChange={(value) => setWeight(typedValue(value))}
              submitAttempt={submitAttempt}
              required
            />
          </View>
          <View className="flex-1">
            <BodyMeasureInput
              measure="height"
              label={t('onboarding.quickBodyStats.height')}
              value={height.value}
              units={units}
              onChange={(value) => setHeight(typedValue(value))}
              submitAttempt={submitAttempt}
              unsetPlaceholder={t('heightPicker.selectHeight')}
              required
            />
          </View>
        </View>

        <View className="gap-2">
          <QuestionLabel>{t('onboarding.quickBodyStats.birthday')}</QuestionLabel>
          <DatePickerInput
            hideLabel
            selectedDate={birthdayPickerDate(birthday)}
            unset={birthday === null}
            unsetPlaceholder={t('editPersonalInfo.dateOfBirthPlaceholder')}
            onPress={() => setIsBirthdayPickerVisible(true)}
          />
          <Text
            style={{
              color: theme.colors.text.tertiary,
              fontSize: theme.typography.fontSize.xs,
            }}
          >
            {birthdayEstimated
              ? t('onboarding.quickBodyStats.birthdayEstimated')
              : t('onboarding.quickBodyStats.birthdayHelper')}
          </Text>
          <BirthdayNotes
            birthday={birthday}
            onClear={() => {
              setBirthday(null);
              setBirthdayEstimated(false);
            }}
          />
        </View>

        <View className="gap-3">
          <QuestionLabel>{t('onboarding.quickBodyStats.bodyFat')}</QuestionLabel>
          <Text
            style={{
              color: theme.colors.text.tertiary,
              fontSize: theme.typography.fontSize.xs,
            }}
          >
            {t('onboarding.quickBodyStats.bodyFatHelper')}
          </Text>
          <View className="mt-1">
            <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <Text className="text-sm font-medium text-text-secondary">
                {t('onboarding.quickBodyStats.bodyFat')}
              </Text>
              {bodyFat.value === null ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => typeBodyFat(20)}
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
                <Pressable
                  accessibilityRole="button"
                  onPress={() => typeBodyFat(null)}
                  className="active:opacity-70"
                >
                  <Text
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.tertiary }}
                  >
                    {t('common.clear')}
                  </Text>
                </Pressable>
              )}
            </View>
            {bodyFat.value !== null ? (
              <View className="mt-3">
                <StepperInlineInput
                  label={t('onboarding.quickBodyStats.bodyFat')}
                  value={bodyFat.value}
                  maxFractionDigits={1}
                  onIncrement={() =>
                    typeBodyFat(clampBodyDisplay('bodyFat', (bodyFat.value ?? 20) + 0.5, units))
                  }
                  onDecrement={() =>
                    typeBodyFat(clampBodyDisplay('bodyFat', (bodyFat.value ?? 20) - 0.5, units))
                  }
                  onChangeValue={(value) => typeBodyFat(clampBodyDisplay('bodyFat', value, units))}
                  unit="%"
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
