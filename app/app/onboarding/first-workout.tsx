import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ListPlus, PenLine, TrendingUp } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { HealthDisclaimer } from '@/components/HealthDisclaimer';
import { LoggyPose } from '@/components/LoggyPose';
import { MaybeLaterButton } from '@/components/MaybeLaterButton';
import { ChoiceChips } from '@/components/onboarding/ChoiceChips';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { PlanPreviewCard } from '@/components/onboarding/PlanPreviewCard';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { ScreenLayout } from '@/components/ScreenLayout';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import {
  HEALTH_CONNECT_PROMPT_PENDING,
  PERSONALIZED_SETUP_DATA,
  TRAINING_SETUP_DATA,
} from '@/constants/misc';
import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { getWorkoutTemplates, type RawWorkoutTemplate } from '@/data/workoutTemplates';
import type { LiftingExperience } from '@/database/models/User';
import { UserService } from '@/database/services/UserService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { healthDataSyncService } from '@/services/healthDataSync';
import { finishOnboarding, type FinishOnboardingResult } from '@/services/onboardingCompletion';
import { applyTrainingSetup } from '@/utils/applyTrainingSetup';
import { handleError } from '@/utils/handleError';
import { onboardingTotalFromParam, toHref } from '@/utils/onboardingRoutes';
import {
  DEFAULT_TRAINING_DAYS,
  parseTrainingSetup,
  pickStarterTemplateIndex,
  shortPlanTemplateIndex,
  type TrainingLocation,
  type TrainingSetupData,
} from '@/utils/onboardingTraining';

const HOW_IT_WORKS_STEPS = [
  {
    Icon: ListPlus,
    titleKey: 'onboarding.firstWorkout.stepAddTitle',
    bodyKey: 'onboarding.firstWorkout.stepAddBody',
  },
  {
    Icon: PenLine,
    titleKey: 'onboarding.firstWorkout.stepLogTitle',
    bodyKey: 'onboarding.firstWorkout.stepLogBody',
  },
  {
    Icon: TrendingUp,
    titleKey: 'onboarding.firstWorkout.stepNextTitle',
    bodyKey: 'onboarding.firstWorkout.stepNextBody',
  },
] as const;

const FIRST_WORKOUT_POSE_HEIGHT = 104;

const DEFAULT_QUICK_TRAINING: TrainingSetupData = {
  location: 'gym',
  daysPerWeek: DEFAULT_TRAINING_DAYS,
  autonomy: 'suggest',
};

const QUICK_LOCATION_OPTIONS: { value: TrainingLocation; labelKey: string }[] = [
  { value: 'gym', labelKey: 'onboarding.trainingSetup.location.gym' },
  { value: 'home', labelKey: 'onboarding.trainingSetup.location.home' },
  { value: 'minimal', labelKey: 'onboarding.trainingSetup.location.minimal' },
];

const QUICK_EXPERIENCE_OPTIONS: { value: LiftingExperience; labelKey: string }[] = [
  { value: 'beginner', labelKey: 'onboarding.trainingSetup.experience.beginner' },
  { value: 'intermediate', labelKey: 'onboarding.trainingSetup.experience.intermediate' },
  { value: 'advanced', labelKey: 'onboarding.trainingSetup.experience.advanced' },
];

const isExperience = (value: unknown): value is LiftingExperience =>
  value === 'beginner' || value === 'intermediate' || value === 'advanced';

function totalStepsForMode(
  mode: string | undefined,
  quickTotal: string | undefined,
  focus: TrackingFocus
): number | null {
  if (mode === 'personalized' || mode === 'quick') {
    return onboardingTotalFromParam(quickTotal, mode, focus);
  }

  return null;
}

export default function FirstWorkoutScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { trackingFocus } = useSettings();
  const { mode, quickTotal } = useLocalSearchParams<{ mode?: string; quickTotal?: string }>();
  const totalSteps = totalStepsForMode(mode, quickTotal, trackingFocus);

  const [setup, setSetup] = useState<TrainingSetupData | null>(null);
  const [showQuickChips, setShowQuickChips] = useState(false);
  const [experience, setExperience] = useState<LiftingExperience>('beginner');
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const completionPromiseRef = useRef<Promise<FinishOnboardingResult> | null>(null);

  const completeOnce = useCallback(
    (training: TrainingSetupData | null) => {
      if (!completionPromiseRef.current) {
        completionPromiseRef.current = finishOnboarding({
          focus: trackingFocus,
          training,
          isWeb: Platform.OS === 'web',
          mode: mode === 'personalized' ? 'personalized' : 'quick',
        });
      }

      const pending = completionPromiseRef.current;
      pending.catch(() => {
        if (completionPromiseRef.current === pending) {
          completionPromiseRef.current = null;
        }
      });

      return pending;
    },
    [mode, trackingFocus]
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [rawTraining, rawPersonalized] = await Promise.all([
          AsyncStorage.getItem(TRAINING_SETUP_DATA),
          AsyncStorage.getItem(PERSONALIZED_SETUP_DATA),
        ]);
        const parsed = parseTrainingSetup(rawTraining);
        if (cancelled) {
          return;
        }

        if (!parsed) {
          if (mode === 'quick') {
            setSetup(DEFAULT_QUICK_TRAINING);
            setExperience('beginner');
            setShowQuickChips(true);
            return;
          }

          if (!tracksNutrition(trackingFocus)) {
            const result = await completeOnce(null);
            router.replace(toHref(result.route));
            return;
          }

          router.replace('/app');
          return;
        }

        let personalizedExperience: unknown;
        try {
          personalizedExperience = rawPersonalized
            ? JSON.parse(rawPersonalized).liftingExperience
            : undefined;
        } catch {
          personalizedExperience = undefined;
        }

        setExperience(
          parsed.experience ??
            (isExperience(personalizedExperience) ? personalizedExperience : 'beginner')
        );
        setSetup(parsed);
      } catch (error) {
        handleError(error, 'firstWorkout.load');
        router.replace('/app');
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [completeOnce, mode, router, trackingFocus]);

  const template: RawWorkoutTemplate | null = useMemo(() => {
    if (!setup) {
      return null;
    }

    const index = setup.comingBack
      ? shortPlanTemplateIndex(setup.location)
      : pickStarterTemplateIndex(setup.location, experience, setup.daysPerWeek);
    return index === null
      ? null
      : (getWorkoutTemplates(i18n.resolvedLanguage ?? i18n.language)[index] ?? null);
  }, [setup, experience, i18n.resolvedLanguage, i18n.language]);

  const stats = useMemo(() => {
    const exercises = Array.isArray(template?.exercises) ? template.exercises : [];
    const perDay = new Map<number, number>();
    exercises.forEach((exercise) => {
      const day = exercise.day ?? 1;
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    });
    return {
      exerciseCount: exercises.length,
      dayCount: perDay.size,
      days: [...perDay.entries()].sort((a, b) => a[0] - b[0]),
    };
  }, [template]);

  const ensureOnboardingFinished = async () => {
    if (tracksNutrition(trackingFocus)) {
      return;
    }

    await completeOnce(setup);
  };

  const persistQuickTrainingChoices = async () => {
    if (!showQuickChips || !setup) {
      return;
    }

    await applyTrainingSetup(setup, trackingFocus);
    if (await UserService.getCurrentUser()) {
      await UserService.updateUserProfile({ liftingExperience: experience });
    }
  };

  const finish = async (destination: string, afterFirstWorkout: boolean) => {
    try {
      await AsyncStorage.removeItem(TRAINING_SETUP_DATA);
      if (afterFirstWorkout && Platform.OS !== 'web') {
        const syncEnabled = await healthDataSyncService.isSyncEnabled();
        if (!syncEnabled) {
          await AsyncStorage.setItem(HEALTH_CONNECT_PROMPT_PENDING, 'true');
        }
      }
    } catch (error) {
      handleError(error, 'firstWorkout.finish');
    }

    router.replace(toHref(destination));
  };

  const handleAddPlan = async () => {
    if (!template) {
      return;
    }

    setIsBusy(true);
    try {
      await ensureOnboardingFinished();
      await persistQuickTrainingChoices();
      await WorkoutTemplateService.createWorkoutsFromJsonTemplate(template);
      await finish('/app/workout/workouts', true);
    } catch (error) {
      handleError(error, 'firstWorkout.addPlan', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartEmpty = async () => {
    setIsBusy(true);
    try {
      await ensureOnboardingFinished();
      await persistQuickTrainingChoices();
      const workoutLog = await WorkoutService.startFreeWorkout(t('freeTraining.workoutName'));
      await finish(`/app/workout/workout-session?workoutLogId=${workoutLog.id}`, true);
    } catch (error) {
      handleError(error, 'firstWorkout.startEmpty', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleNotNow = async () => {
    if (isBusy) {
      return;
    }

    setIsBusy(true);
    try {
      await ensureOnboardingFinished();
      await finish('/app', true);
    } catch (error) {
      handleError(error, 'firstWorkout.notNow', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsBusy(false);
    }
  };

  if (isLoading || !setup) {
    return (
      <ScreenLayout>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={theme.colors.accent.primary} />
        </View>
      </ScreenLayout>
    );
  }

  const footer = (
    <>
      {template ? (
        <Button
          label={t('onboarding.firstWorkout.addPlan')}
          onPress={handleAddPlan}
          variant="gradientCta"
          size="md"
          width="full"
          disabled={isBusy}
          loading={isBusy}
        />
      ) : (
        <Button
          label={t('onboarding.firstWorkout.startEmpty')}
          onPress={handleStartEmpty}
          variant="gradientCta"
          size="md"
          width="full"
          disabled={isBusy}
          loading={isBusy}
        />
      )}
      <MaybeLaterButton
        onPress={() => void handleNotNow()}
        text={t('onboarding.firstWorkout.notNow')}
      />
    </>
  );

  return (
    <OnboardingScrollScaffold
      header={
        totalSteps !== null ? (
          <QuickSetupProgressBar current={totalSteps} total={totalSteps} />
        ) : null
      }
      footer={footer}
    >
      <View className="px-6 pt-10">
        <View className="mb-8 flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <Text className="mb-1 text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
              {t('onboarding.firstWorkout.title')}
            </Text>
            <Text
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.sm,
              }}
            >
              {template
                ? t('onboarding.firstWorkout.subtitlePlan')
                : t('onboarding.firstWorkout.subtitleEmpty')}
            </Text>
          </View>
          <LoggyPose pose="lifting" height={FIRST_WORKOUT_POSE_HEIGHT} />
        </View>

        <HealthDisclaimer className="mb-4" />

        {showQuickChips ? (
          <View className="mb-6 gap-4">
            <View className="gap-2">
              <QuestionLabel>{t('onboarding.trainingSetup.locationLabel')}</QuestionLabel>
              <ChoiceChips
                options={QUICK_LOCATION_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.labelKey),
                }))}
                value={setup.location}
                onChange={(location) =>
                  setSetup((current) => (current ? { ...current, location } : current))
                }
                testIDPrefix="first-workout-location"
              />
            </View>
            <View className="gap-2">
              <QuestionLabel>{t('onboarding.trainingSetup.experienceLabel')}</QuestionLabel>
              <ChoiceChips
                options={QUICK_EXPERIENCE_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.labelKey),
                }))}
                value={experience}
                onChange={setExperience}
                testIDPrefix="first-workout-experience"
              />
            </View>
          </View>
        ) : null}

        {template ? (
          <PlanPreviewCard
            title={template.title}
            description={template.description}
            dayCount={stats.dayCount}
            exerciseCount={stats.exerciseCount}
            minutes={template.duration ? Number(template.duration) : null}
            days={stats.days}
          />
        ) : (
          <SkinBox
            className="gap-2 p-5"
            style={{
              backgroundColor: theme.colors.background.cardElevated,
              borderRadius: theme.borderRadius.xl,
            }}
          >
            <Text
              className="font-bold"
              style={{
                color: theme.colors.text.primary,
                fontSize: theme.typography.fontSize.lg,
              }}
            >
              {t('onboarding.firstWorkout.emptyTitle')}
            </Text>
            <Text
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.sm,
              }}
            >
              {t('onboarding.firstWorkout.emptyDescription')}
            </Text>
          </SkinBox>
        )}
        {template ? (
          <Text
            className="mt-6"
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.sm,
              lineHeight: theme.typography.fontSize.sm * 1.5,
            }}
          >
            {t('onboarding.firstWorkout.planHint', {
              action: t('onboarding.firstWorkout.addPlan'),
              later: t('onboarding.firstWorkout.notNow'),
            })}
          </Text>
        ) : null}
        {!template ? (
          <View className="mt-8 gap-3">
            <Text
              className="font-bold"
              style={{
                color: theme.colors.text.tertiary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              {t('onboarding.firstWorkout.howTitle')}
            </Text>
            {HOW_IT_WORKS_STEPS.map(({ Icon, titleKey, bodyKey }) => (
              <SkinBox
                key={titleKey}
                className="flex-row items-center gap-4 p-4"
                style={{
                  backgroundColor: theme.colors.background.card,
                  borderRadius: theme.borderRadius.xl,
                }}
              >
                <View
                  className="h-12 w-12 items-center justify-center rounded-full"
                  style={{ backgroundColor: theme.colors.background.cardElevated }}
                >
                  <Icon size={22} color={theme.colors.accent.primary} />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text
                    className="font-bold"
                    style={{
                      color: theme.colors.text.primary,
                      fontSize: theme.typography.fontSize.base,
                    }}
                  >
                    {t(titleKey)}
                  </Text>
                  <Text
                    style={{
                      color: theme.colors.text.secondary,
                      fontSize: theme.typography.fontSize.sm,
                    }}
                  >
                    {t(bodyKey)}
                  </Text>
                </View>
              </SkinBox>
            ))}
          </View>
        ) : null}
      </View>
    </OnboardingScrollScaffold>
  );
}
