import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { BirthdayNotes } from '@/components/BirthdayNotes';
import { HeightPickerInput } from '@/components/modals/HeightPickerInput';
import { HeightPickerModal } from '@/components/modals/HeightPickerModal';
import { ChoiceChips } from '@/components/onboarding/ChoiceChips';
import { healthPlatformKey, HealthPrefillCard } from '@/components/onboarding/HealthPrefillCard';
import { MoreSetupOptionsLink } from '@/components/onboarding/MoreSetupOptionsLink';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { Button } from '@/components/theme/Button';
import { TextInput } from '@/components/theme/TextInput';
import type { Units } from '@/constants/settings';
import { tracksNutrition } from '@/constants/trackingFocus';
import { type Gender } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { useBodyField } from '@/hooks/useBodyField';
import { getLocalBodyMetricsPrefill } from '@/hooks/useHealthBodyMetricsPrefill';
import { useSettings } from '@/hooks/useSettings';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTheme } from '@/hooks/useTheme';
import {
  fetchHealthProfile,
  isHealthProfileAvailable,
  requestHealthProfileAccess,
} from '@/services/healthBodyMetricsPrefill';
import {
  type QuickHealthSource,
  readQuickSetupData,
  saveQuickBodyProfile,
} from '@/services/quickSetup';
import { readBodyText } from '@/utils/bodyLimits';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';
import {
  bodyMetricSource,
  canSkipBodyScreen,
  freshBodyFat,
  type HealthProfile,
  isWeightFreshEnoughToSkip,
  toDisplayPrefill,
  usableDateOfBirthMs,
  usableHealthProfile,
} from '@/utils/healthProfilePrefill';
import { inBackground } from '@/utils/inBackground';
import { onboardingProgress, routeAfter, toHref } from '@/utils/onboardingRoutes';
import { getHeightUnit, getWeightUnit } from '@/utils/units';

const NO_DATA_COPY = {
  apple: 'onboarding.quickBodyStats.health.noDataApple',
  android: 'onboarding.quickBodyStats.health.noDataAndroid',
} as const;

const DENIED_COPY = {
  apple: 'onboarding.quickBodyStats.health.deniedApple',
  android: 'onboarding.quickBodyStats.health.deniedAndroid',
} as const;

export default function QuickBodyStatsScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditMode = edit === 'true';
  const { units: settingUnits, trackingFocus } = useSettings();
  const { enableSync } = useSyncTracking();
  const { step, total } = onboardingProgress('quick', trackingFocus, 'bodyStats');

  const [units, setUnits] = useState<Units>(settingUnits);
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [healthProfile, setHealthProfile] = useState<HealthProfile | null>(null);
  const [weightTouched, setWeightTouched] = useState(false);
  const [heightTouched, setHeightTouched] = useState(false);
  const [healthAvailable, setHealthAvailable] = useState(false);
  const [isReadingHealth, setIsReadingHealth] = useState(false);
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [isHeightPickerVisible, setIsHeightPickerVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [submitAttempt, setSubmitAttempt] = useState(0);
  const healthGrantedRef = useRef(false);

  const weightUnit = getWeightUnit(units);
  const heightUnit = getHeightUnit(units);
  const weightField = useBodyField('weight', weight, units, { submitAttempt });
  const heightField = useBodyField('height', height, units, { submitAttempt });

  const genderOptions: { value: Gender; label: string }[] = [
    { value: 'male', label: t('onboarding.quickPreferences.male') },
    { value: 'female', label: t('onboarding.quickPreferences.female') },
    { value: 'other', label: t('onboarding.quickPreferences.other') },
  ];

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [resolvedUnits, setup, available] = await Promise.all([
        SettingsService.getUnits(),
        readQuickSetupData(),
        isHealthProfileAvailable(),
      ]);
      if (cancelled) {
        return;
      }

      setUnits(resolvedUnits);
      setHealthAvailable(available);
      if (setup.gender && !setup.genderAssumed) {
        setGender(setup.gender);
      }

      const local = await getLocalBodyMetricsPrefill(resolvedUnits);
      if (cancelled) {
        return;
      }

      if (local.weight) {
        setWeight(local.weight);
      }

      if (local.height) {
        setHeight(local.height);
      }
    }

    inBackground(load(), 'QuickBodyStatsScreen.load');

    return () => {
      cancelled = true;
    };
  }, []);

  const persistAndContinue = useCallback(
    async ({
      weightKg,
      heightCm,
      profile,
      touchedWeight,
      touchedHeight,
      selectedGender,
      selectedBirthday,
      nowMs,
    }: {
      weightKg: number;
      heightCm: number;
      profile: HealthProfile | null;
      touchedWeight: boolean;
      touchedHeight: boolean;
      selectedGender: Gender | null;
      selectedBirthday: Date | null;
      nowMs: number;
    }) => {
      const weightNeedsSaving = touchedWeight || profile?.weight !== undefined;
      const heightNeedsSaving = touchedHeight || profile?.height !== undefined;
      const weightSource = weightNeedsSaving
        ? bodyMetricSource({
            entered: weightKg,
            reading: profile?.weight,
            readingValue: profile?.weight?.kg,
            touched: touchedWeight,
            nowMs,
          })
        : undefined;
      const heightSource = heightNeedsSaving
        ? bodyMetricSource({
            entered: heightCm,
            reading: profile?.height,
            readingValue: profile?.height?.cm,
            touched: touchedHeight,
            nowMs,
          })
        : undefined;
      const bodyFatReading = profile ? freshBodyFat(profile, nowMs) : undefined;
      const bodyFatSource = bodyFatReading
        ? {
            value: bodyFatReading.pct,
            date: bodyFatReading.measuredAtMs,
            ...(bodyFatReading.externalId ? { externalId: bodyFatReading.externalId } : {}),
          }
        : undefined;
      const healthSource: QuickHealthSource | undefined =
        !touchedWeight && !touchedHeight && profile?.weight && profile?.height
          ? {
              weightKg: profile.weight.kg,
              heightCm: profile.height.cm,
              weightMeasuredAtMs: profile.weight.measuredAtMs,
            }
          : undefined;

      await saveQuickBodyProfile(
        {
          weight: weightSource,
          height: heightSource,
          bodyFat: bodyFatSource,
          gender: selectedGender ?? undefined,
          dateOfBirthMs: selectedBirthday ? selectedBirthday.getTime() : undefined,
          healthSource,
        },
        { buildPlan: tracksNutrition(trackingFocus) }
      );

      if (healthGrantedRef.current) {
        inBackground(enableSync(), 'QuickBodyStatsScreen.enableSync');
      }

      if (isEditMode && router.canGoBack()) {
        router.back();
        return;
      }

      router.navigate(toHref(routeAfter('quick', trackingFocus, 'bodyStats')));
    },
    [enableSync, isEditMode, router, trackingFocus]
  );

  const handleUseHealth = useCallback(async () => {
    if (isReadingHealth || isSaving) {
      return;
    }

    setIsReadingHealth(true);
    setHealthNote(null);
    const platform = healthPlatformKey();
    try {
      const { grantedAny } = await requestHealthProfileAccess();
      if (!grantedAny) {
        setHealthNote(t(DENIED_COPY[platform]));
        return;
      }

      healthGrantedRef.current = true;
      const now = Date.now();
      const profile = usableHealthProfile(await fetchHealthProfile(now));
      const display = toDisplayPrefill(profile, units);
      const dobMs = usableDateOfBirthMs(profile, now);
      const nextBirthday = dobMs === undefined ? null : new Date(dobMs);

      setHealthProfile(profile);
      if (display.weight) {
        setWeight(display.weight);
        setWeightTouched(false);
      }

      if (display.height) {
        setHeight(display.height);
        setHeightTouched(false);
      }

      if (profile.gender) {
        setGender(profile.gender);
      }

      if (nextBirthday) {
        setBirthday(nextBirthday);
      }

      if (!isEditMode && canSkipBodyScreen(profile, now) && profile.weight && profile.height) {
        setIsSaving(true);
        try {
          await persistAndContinue({
            weightKg: profile.weight.kg,
            heightCm: profile.height.cm,
            profile,
            touchedWeight: false,
            touchedHeight: false,
            selectedGender: profile.gender ?? gender,
            selectedBirthday: nextBirthday,
            nowMs: now,
          });
        } finally {
          setIsSaving(false);
        }

        return;
      }

      const hasWeight = Boolean(display.weight);
      const hasHeight = Boolean(display.height);
      const localeTag = i18n.resolvedLanguage ?? i18n.language;
      if (hasWeight && hasHeight && profile.weight && !isWeightFreshEnoughToSkip(profile, now)) {
        setHealthNote(
          t('onboarding.quickBodyStats.health.staleWeight', {
            date: formatLocalCalendarMonthDayShortIntl(profile.weight.measuredAtMs, localeTag),
          })
        );
      } else if (hasHeight && !hasWeight) {
        setHealthNote(t('onboarding.quickBodyStats.health.foundHeightOnly'));
      } else if (hasWeight && !hasHeight) {
        setHealthNote(t('onboarding.quickBodyStats.health.foundWeightOnly'));
      } else if (!hasWeight && !hasHeight) {
        setHealthNote(t(NO_DATA_COPY[platform]));
      }
    } catch (error) {
      console.error('Error reading Health profile in quick body stats:', error);
      setHealthNote(t(DENIED_COPY[platform]));
    } finally {
      setIsReadingHealth(false);
    }
  }, [
    gender,
    i18n.language,
    i18n.resolvedLanguage,
    isEditMode,
    isReadingHealth,
    isSaving,
    persistAndContinue,
    t,
    units,
  ]);

  const handleContinue = useCallback(async () => {
    const weightKg = readBodyText('weight', weight, units);
    const heightCm = readBodyText('height', height, units);
    if (weightKg === null || heightCm === null) {
      setSubmitAttempt((attempt) => attempt + 1);
      return;
    }

    setIsSaving(true);
    try {
      await persistAndContinue({
        weightKg,
        heightCm,
        profile: healthProfile,
        touchedWeight: weightTouched,
        touchedHeight: heightTouched,
        selectedGender: gender,
        selectedBirthday: birthday,
        nowMs: Date.now(),
      });
    } catch (e) {
      console.error('Error in quick body stats:', e);
    } finally {
      setIsSaving(false);
    }
  }, [
    birthday,
    gender,
    healthProfile,
    height,
    heightTouched,
    persistAndContinue,
    units,
    weight,
    weightTouched,
  ]);

  const hasBodyValues = weight.trim() !== '' && height.trim() !== '';
  const showGenderRow = healthProfile?.gender === undefined;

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
          disabled={!hasBodyValues || isSaving || isReadingHealth}
        />
      )}
      <MoreSetupOptionsLink screen="bodyStats" />
      <View style={{ height: theme.spacing.margin.md }} />
    </>
  );

  return (
    <OnboardingScrollScaffold
      keyboardAware
      header={<QuickSetupProgressBar current={step} total={total} />}
      footer={footer}
      overlays={
        <HeightPickerModal
          visible={isHeightPickerVisible}
          onClose={() => setIsHeightPickerVisible(false)}
          totalInches={parseFloat(height) || 67}
          onHeightSelect={(totalInches) => {
            setHeightTouched(true);
            setHeight(String(totalInches));
            setIsHeightPickerVisible(false);
          }}
          title={t('heightPicker.selectHeight')}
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

        {healthAvailable ? (
          <HealthPrefillCard
            loading={isReadingHealth}
            note={healthNote}
            onPress={() => void handleUseHealth()}
          />
        ) : null}

        <View className="flex-row gap-4">
          <View className="flex-1">
            <TextInput
              label={t('onboarding.quickBodyStats.weight')}
              value={weight}
              onChangeText={(text) => {
                weightField.onEdit();
                setWeightTouched(true);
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
                  setHeightTouched(true);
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

        {showGenderRow ? (
          <View className="gap-2">
            <QuestionLabel>{t('onboarding.quickPreferences.gender')}</QuestionLabel>
            <ChoiceChips
              options={genderOptions}
              value={gender}
              onChange={setGender}
              testIDPrefix="quick-gender"
            />
          </View>
        ) : null}

        <BirthdayNotes birthday={birthday} onClear={() => setBirthday(null)} />
      </View>
    </OnboardingScrollScaffold>
  );
}
