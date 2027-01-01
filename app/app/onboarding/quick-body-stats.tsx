import { SETTINGS } from '@/constants/settingDefinitions';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from 'platework/src/components/Button';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { BirthdayNotes } from '@/components/BirthdayNotes';
import { BodyMeasureInput } from '@/components/BodyMeasureInput';
import { ChoiceChips } from '@/components/onboarding/ChoiceChips';
import { healthPlatformKey, HealthPrefillCard } from '@/components/onboarding/HealthPrefillCard';
import { MoreSetupOptionsLink } from '@/components/onboarding/MoreSetupOptionsLink';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import type { Units } from '@/constants/settings';
import { tracksNutrition } from '@/constants/trackingFocus';
import { type Gender } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { getLocalBodyMetricsPrefill } from '@/hooks/useHealthBodyMetricsPrefill';
import { useSettings } from '@/hooks/useSettings';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTheme } from '@/hooks/useTheme';
import {
  fetchHealthProfile,
  isHealthProfileAvailable,
  requestHealthProfileAccess,
} from '@/services/healthBodyMetricsPrefill';
import { readQuickSetupData, saveQuickBodyProfile } from '@/services/quickSetup';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import {
  canSkipBodyScreen,
  type HealthProfile,
  typedValue,
  usableHealthProfile,
} from '@/utils/healthProfilePrefill';
import { inBackground } from '@/utils/inBackground';
import { onboardingProgress, routeAfter, toHref } from '@/utils/onboardingRoutes';
import {
  EMPTY_QUICK_BODY_FORM,
  healthNoteFor,
  type QuickBodyForm,
  toQuickBodyProfileInput,
  withHealthProfile,
} from '@/utils/quickBodyForm';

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
  const [form, setForm] = useState<QuickBodyForm>(EMPTY_QUICK_BODY_FORM);
  const [healthAvailable, setHealthAvailable] = useState(false);
  const [isReadingHealth, setIsReadingHealth] = useState(false);
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [submitAttempt, setSubmitAttempt] = useState(0);
  const healthGrantedRef = useRef(false);

  const genderOptions: { value: Gender; label: string }[] = [
    { value: 'male', label: t('onboarding.quickPreferences.male') },
    { value: 'female', label: t('onboarding.quickPreferences.female') },
    { value: 'other', label: t('onboarding.quickPreferences.other') },
  ];

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [resolvedUnits, setup, available] = await Promise.all([
        SettingsService.get(SETTINGS.units),
        readQuickSetupData(),
        isHealthProfileAvailable(),
      ]);
      if (cancelled) {
        return;
      }

      setUnits(resolvedUnits);
      setHealthAvailable(available);
      setForm((current) => ({ ...current, gender: setup.gender ?? current.gender }));

      const local = await getLocalBodyMetricsPrefill(resolvedUnits);
      if (cancelled) {
        return;
      }

      setForm((current) => ({
        ...current,
        weight: local.weight ? { value: local.weight, origin: 'stored' } : current.weight,
        height: local.height ? { value: local.height, origin: 'stored' } : current.height,
      }));
    }

    inBackground(load(), 'QuickBodyStatsScreen.load');

    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (answers: QuickBodyForm) => {
    const input = toQuickBodyProfileInput(answers, units, Date.now());
    if (!input) {
      setSubmitAttempt((attempt) => attempt + 1);
      return;
    }

    setIsSaving(true);
    try {
      await saveQuickBodyProfile(input, { buildPlan: tracksNutrition(trackingFocus) });

      if (healthGrantedRef.current) {
        inBackground(enableSync(), 'QuickBodyStatsScreen.enableSync');
      }

      if (isEditMode && router.canGoBack()) {
        router.back();
        return;
      }

      router.navigate(toHref(routeAfter('quick', trackingFocus, 'bodyStats')));
    } finally {
      setIsSaving(false);
    }
  };

  const healthNoteText = (profile: HealthProfile, nowMs: number): string | null => {
    switch (healthNoteFor(profile, nowMs)) {
      case 'staleWeight':
        return t('onboarding.quickBodyStats.health.staleWeight', {
          date: formatLocalCalendarMonthDayShortIntl(
            profile.weight?.date ?? nowMs,
            i18n.resolvedLanguage ?? i18n.language
          ),
        });
      case 'foundHeightOnly':
        return t('onboarding.quickBodyStats.health.foundHeightOnly');
      case 'foundWeightOnly':
        return t('onboarding.quickBodyStats.health.foundWeightOnly');
      case 'noData':
        return t(NO_DATA_COPY[healthPlatformKey()]);
      case null:
        return null;
    }
  };

  const handleUseHealth = async () => {
    if (isReadingHealth || isSaving) {
      return;
    }

    setIsReadingHealth(true);
    setHealthNote(null);
    const platform = healthPlatformKey();
    let profile: HealthProfile;
    let now: number;
    try {
      const { grantedAny } = await requestHealthProfileAccess();
      if (!grantedAny) {
        setHealthNote(t(DENIED_COPY[platform]));
        return;
      }

      healthGrantedRef.current = true;
      now = Date.now();
      profile = usableHealthProfile(await fetchHealthProfile(now));
    } catch (error) {
      console.error('Error reading Health profile in quick body stats:', error);
      setHealthNote(t(DENIED_COPY[platform]));
      return;
    } finally {
      setIsReadingHealth(false);
    }

    setForm((current) => withHealthProfile(current, profile, units, now));

    if (!isEditMode && canSkipBodyScreen(profile, now)) {
      try {
        await submit(withHealthProfile(form, profile, units, now));
      } catch (error) {
        handleError(error, 'quickBodyStats.saveHealthProfile', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      }

      return;
    }

    setHealthNote(healthNoteText(profile, now));
  };

  const handleContinue = async () => {
    try {
      await submit(form);
    } catch (e) {
      handleError(e, 'quickBodyStats.handleContinue', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const typeMeasure = (measure: 'weight' | 'height', value: string) =>
    setForm((current) => ({ ...current, [measure]: typedValue(value) }));

  const hasBodyValues = form.weight.value.trim() !== '' && form.height.value.trim() !== '';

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
            <BodyMeasureInput
              measure="weight"
              label={t('onboarding.quickBodyStats.weight')}
              value={form.weight.value}
              units={units}
              onChange={(value) => typeMeasure('weight', value)}
              submitAttempt={submitAttempt}
              required
            />
          </View>
          <View className="flex-1">
            <BodyMeasureInput
              measure="height"
              label={t('onboarding.quickBodyStats.height')}
              value={form.height.value}
              units={units}
              onChange={(value) => typeMeasure('height', value)}
              submitAttempt={submitAttempt}
              unsetPlaceholder={t('heightPicker.selectHeight')}
              required
            />
          </View>
        </View>

        {form.genderFromHealth ? null : (
          <View className="gap-2">
            <QuestionLabel>{t('onboarding.quickPreferences.gender')}</QuestionLabel>
            <ChoiceChips
              options={genderOptions}
              value={form.gender}
              onChange={(gender) => setForm((current) => ({ ...current, gender }))}
              testIDPrefix="quick-gender"
            />
          </View>
        )}

        <BirthdayNotes
          birthday={form.birthday}
          onClear={() => setForm((current) => ({ ...current, birthday: null }))}
        />
      </View>
    </OnboardingScrollScaffold>
  );
}
