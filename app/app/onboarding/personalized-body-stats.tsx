import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { BirthdayNotes } from '@/components/BirthdayNotes';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { HeightPickerInput } from '@/components/modals/HeightPickerInput';
import { HeightPickerModal } from '@/components/modals/HeightPickerModal';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { Button } from '@/components/theme/Button';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { TextInput } from '@/components/theme/TextInput';
import { useBodyField } from '@/hooks/useBodyField';
import { getHealthBodyMetricsPrefill } from '@/hooks/useHealthBodyMetricsPrefill';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { commitOnboardingProfile } from '@/services/onboardingAnswersApply';
import { asBirthday, birthdayPickerDate } from '@/utils/ageGate';
import type { CompleteOnboardingAnswers } from '@/utils/aiOnboarding/contract';
import { readBodyText } from '@/utils/bodyLimits';
import {
  formatLocalCalendarDayIso,
  localCalendarDayDate,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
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
import { getHeightUnit, getWeightUnit } from '@/utils/units';

const toFieldText = (value: number): string => String(Math.round(value * 10) / 10);

export default function PersonalizedBodyStatsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { useBfForCalculations, trackingFocus } = useSettings();
  const { step, total } = onboardingProgress('personalized', trackingFocus, 'bodyStats');

  const [setupData, setSetupData] = useState<PersonalizedSetupData>({});
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [birthdayEstimated, setBirthdayEstimated] = useState(false);
  const [isBirthdayPickerVisible, setIsBirthdayPickerVisible] = useState(false);
  const [isHeightPickerVisible, setIsHeightPickerVisible] = useState(false);
  const [bodyFat, setBodyFat] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [submitAttempt, setSubmitAttempt] = useState(0);

  const units = setupData.units ?? 'metric';
  const weightUnit = getWeightUnit(units);
  const heightUnit = getHeightUnit(units);
  const weightField = useBodyField('weight', weight, units, { submitAttempt });
  const heightField = useBodyField('height', height, units, { submitAttempt });

  useEffect(() => {
    async function load() {
      const saved = await readPersonalizedSetup();
      setSetupData(saved);
      const resolvedUnits = saved.units ?? 'metric';

      const draft = await readBodyStatsDraft();
      const prefill = await getHealthBodyMetricsPrefill(resolvedUnits);

      if (draft.weightKg !== undefined) {
        setWeight(toFieldText(kgToDisplay(draft.weightKg, resolvedUnits)));
      } else if (prefill.weight) {
        setWeight(prefill.weight);
      }

      if (draft.heightCm !== undefined) {
        setHeight(toFieldText(cmToDisplay(draft.heightCm, resolvedUnits)));
      } else if (prefill.height) {
        setHeight(prefill.height);
      }

      if (draft.bodyFatPercent !== undefined) {
        setBodyFat(draft.bodyFatPercent);
      } else if (prefill.bodyFat != null) {
        setBodyFat(prefill.bodyFat);
      }

      if (draft.birthDate) {
        setBirthday(localCalendarDayDate(parseLocalCalendarDate(draft.birthDate)));
        setBirthdayEstimated(draft.dobEstimated === true);
      }
    }

    inBackground(load(), 'PersonalizedBodyStatsScreen.load');
  }, []);

  const handleContinue = useCallback(async () => {
    const weightKg = readBodyText('weight', weight, units);
    const heightCm = readBodyText('height', height, units);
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
        ...(bodyFat !== null ? { bodyFatPercent: bodyFat } : {}),
        liftingExperience: setupData.liftingExperience ?? 'beginner',
        activityLevel: setupData.activityLevel ?? 2,
        fitnessGoal: setupData.fitnessGoal ?? 'general',
        weightGoal: setupData.weightGoal ?? 'maintain',
      };

      await writeBodyStatsDraft(pickBodyStats(answers));
      await commitOnboardingProfile(answers, { useBodyFat: useBfForCalculations });
      await setCurrentOnboardingStep('/app/onboarding/personalized-body-stats');
      router.navigate(toHref(routeAfter('personalized', trackingFocus, 'bodyStats')));
    } catch (e) {
      console.error('Error in personalized body stats:', e);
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
    trackingFocus,
    useBfForCalculations,
  ]);

  const hasBodyValues = weight.trim() !== '' && height.trim() !== '';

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
        <>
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

          <HeightPickerModal
            visible={isHeightPickerVisible}
            onClose={() => setIsHeightPickerVisible(false)}
            totalInches={parseFloat(height) || 67}
            onHeightSelect={(totalInches) => {
              setHeight(String(totalInches));
              setIsHeightPickerVisible(false);
            }}
            title={t('heightPicker.selectHeight')}
          />
        </>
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
            <TextInput
              label={t('onboarding.quickBodyStats.weight')}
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
              required
              icon={
                <Text className="text-center text-sm font-medium text-text-tertiary">
                  {weightUnit}
                </Text>
              }
            />
          </View>
          <View className="flex-1">
            {units === 'imperial' ? (
              <HeightPickerInput
                label={t('onboarding.quickBodyStats.height')}
                totalInches={parseFloat(height) || 67}
                onPress={() => setIsHeightPickerVisible(true)}
                unset={!height}
                unsetPlaceholder={t('heightPicker.selectHeight')}
                error={heightField.error}
              />
            ) : (
              <TextInput
                label={t('onboarding.quickBodyStats.height')}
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
                required
                icon={
                  <Text className="text-center text-sm font-medium text-text-tertiary">
                    {heightUnit}
                  </Text>
                }
              />
            )}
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
              {bodyFat === null ? (
                <Pressable
                  onPress={() => setBodyFat(20)}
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
                <Pressable onPress={() => setBodyFat(null)} className="active:opacity-70">
                  <Text
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.tertiary }}
                  >
                    {t('common.clear')}
                  </Text>
                </Pressable>
              )}
            </View>
            {bodyFat !== null ? (
              <View className="mt-3">
                <StepperInlineInput
                  label={t('onboarding.quickBodyStats.bodyFat')}
                  value={bodyFat}
                  maxFractionDigits={1}
                  onIncrement={() => setBodyFat((prev) => Math.min(50, (prev ?? 20) + 0.5))}
                  onDecrement={() => setBodyFat((prev) => Math.max(5, (prev ?? 20) - 0.5))}
                  onChangeValue={(value) => setBodyFat(Math.min(50, Math.max(5, value)))}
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
