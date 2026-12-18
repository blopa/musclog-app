import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { useCoach } from '@/components/CoachContext';
import { ComebackSummaryLine } from '@/components/comeback/ComebackSummaryLine';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { HOME_ROUTE } from '@/components/navigation/navDestinations';
import { SetupNudgeCard } from '@/components/onboarding/SetupNudgeCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { WorkoutSessionFeedback } from '@/components/workout/WorkoutSessionFeedback';
import { WorkoutSummaryProgression } from '@/components/workout/WorkoutSummaryProgression';
import { WorkoutSummaryCelebration } from '@/components/WorkoutSummaryCelebration';
import { HEALTH_CONNECT_PROMPT_PENDING } from '@/constants/misc';
import { useUnreadChat } from '@/context/UnreadChatContext';
import type { WorkoutCompletedPayload } from '@/database/models/ChatMessage';
import { ChatService } from '@/database/services/ChatService';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useSettings } from '@/hooks/useSettings';
import { useSetupNudge } from '@/hooks/useSetupNudge';
import { useTheme } from '@/hooks/useTheme';
import AiService from '@/services/AiService';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { startCoachReply } from '@/services/coachReplyStream';
import { recordPositiveMoment } from '@/services/reviewPrompt';
import { displayWeightKgNumeric, formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';
import { getWeightUnitI18nKey } from '@/utils/units';
import { formatWorkoutDuration } from '@/utils/workout';
import { buildWorkoutCompletedSummaryForLLM } from '@/utils/workoutAI';
import { JUST_FINISHED_WINDOW_MS, playWorkoutSummaryHaptic } from '@/utils/workoutSummaryHaptic';

const REVIEW_MOMENT_DELAY_MS = 2500;

export default function WorkoutSummaryScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const router = useRouter();
  const params = useLocalSearchParams<{ workoutLogId?: string; showSessionFeedback?: string }>();
  const workoutLogId = params.workoutLogId;
  const { setUnreadCount } = useUnreadChat();
  const { openCoach } = useCoach();
  const { units, isAiConfigured } = useSettings();
  const { shareText } = useNativeShareText();
  const setupNudge = useSetupNudge(['workout']);
  const processedWorkoutRef = useRef<string | null>(null);

  const [totalTime, setTotalTime] = useState<string>('0m');
  const [volume, setVolume] = useState<string>('');
  const [volumeUnit, setVolumeUnit] = useState<string>('');
  const [caloriesBurned, setCaloriesBurned] = useState<number>(0);
  const [personalRecords, setPersonalRecords] = useState<number>(0);
  const [goalProgress, setGoalProgress] = useState<
    { exerciseName: string; current: number; target: number; unit: string }[]
  >([]);
  const [isLoadingWorkout, setIsLoading] = useKeyedState(() => true, [workoutLogId]);
  const [loadError, setError] = useKeyedState<string | null>(() => null, [workoutLogId]);
  const isLoading = workoutLogId ? isLoadingWorkout : false;
  const error = workoutLogId ? loadError : t('workout.summary.noWorkoutId');
  const [isFeedbackLoading, setIsFeedbackLoading] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showHealthPrompt, setShowHealthPrompt] = useState(false);

  useKeepScreenAwake('workout-feedback', isFeedbackLoading);

  const healthPromptShownRef = useRef(false);
  const reviewMomentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (reviewMomentTimerRef.current) {
        clearTimeout(reviewMomentTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    const consumeHealthPrompt = async () => {
      try {
        if ((await AsyncStorage.getItem(HEALTH_CONNECT_PROMPT_PENDING)) === 'true') {
          await AsyncStorage.removeItem(HEALTH_CONNECT_PROMPT_PENDING);
          healthPromptShownRef.current = true;
          if (!cancelled) {
            setShowHealthPrompt(true);
          }
        }
      } catch (e) {
        handleError(e, 'workout-summary.healthPrompt');
      }
    };

    inBackground(consumeHealthPrompt(), 'WorkoutSummaryScreen.consumeHealthPrompt');

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const loadWorkoutData = async () => {
      if (!workoutLogId) {
        return;
      }

      if (processedWorkoutRef.current === workoutLogId) {
        return;
      }

      processedWorkoutRef.current = workoutLogId;

      try {
        const { workoutLog } = await WorkoutService.getWorkoutWithDetails(workoutLogId);

        let completedWorkout = workoutLog;
        let personalRecordsData: Awaited<
          ReturnType<typeof WorkoutService.completeWorkout>
        >['personalRecords'] = [];
        if (!workoutLog.completedAt) {
          const result = await WorkoutService.completeWorkout(workoutLogId);
          completedWorkout = result.workoutLog;
          personalRecordsData = result.personalRecords;
        } else {
          personalRecordsData = await WorkoutAnalytics.detectPersonalRecords(workoutLog);
        }

        let durationStr = `0 ${t('common.min')}`;
        if (completedWorkout.startedAt && completedWorkout.completedAt) {
          const durationMs = completedWorkout.completedAt - completedWorkout.startedAt;
          const durationMinutes = Math.round(durationMs / 60000);
          const { value, suffix } = formatWorkoutDuration(durationMinutes);
          durationStr = suffix ? `${value} ${suffix}` : value;
          setTotalTime(durationStr);
        }

        const weightUnitKey = getWeightUnitI18nKey(units);
        const weightUnit = t(weightUnitKey);
        const formattedVolume = completedWorkout.totalVolume
          ? formatDisplayWeightKg(
              i18n.resolvedLanguage ?? i18n.language,
              units,
              completedWorkout.totalVolume
            )
          : '0';
        const volumeStr = `${formattedVolume} ${weightUnit}`;

        setVolume(formattedVolume);
        setVolumeUnit(weightUnit);

        if (completedWorkout.caloriesBurned && completedWorkout.caloriesBurned > 0) {
          setCaloriesBurned(completedWorkout.caloriesBurned);
        }

        const prsCount =
          personalRecordsData && Array.isArray(personalRecordsData)
            ? personalRecordsData.length
            : 0;
        setPersonalRecords(prsCount);

        const relevantExerciseIds = [...new Set(personalRecordsData.map((pr) => pr.exerciseId))];
        const progress: {
          exerciseName: string;
          current: number;
          target: number;
          unit: string;
        }[] = [];

        for (const exerciseId of relevantExerciseIds) {
          const activeGoals = await ExerciseGoalService.getActiveGoalsForExercise(exerciseId);
          const prForExercise = personalRecordsData.find(
            (pr) => pr.exerciseId === exerciseId && pr.type === 'weight'
          );

          if (prForExercise && activeGoals.length > 0) {
            for (const goal of activeGoals) {
              if (goal.goalType === '1rm' && goal.targetWeight) {
                progress.push({
                  exerciseName: goal.exerciseNameSnapshot || prForExercise.exerciseName,
                  current: displayWeightKgNumeric(prForExercise.newRecord.weight, units),
                  target: displayWeightKgNumeric(goal.targetWeight, units),
                  unit: weightUnit,
                });
              }
            }
          }
        }

        setGoalProgress(progress);

        const llmSummary = await buildWorkoutCompletedSummaryForLLM(workoutLogId, {
          volumeStr,
          durationStr,
          personalRecords: prsCount,
          weightUnit,
          format: 'json',
        });

        const workoutCompletedPayload: WorkoutCompletedPayload = {
          type: 'workoutCompleted',
          workoutLogId,
          workoutName: completedWorkout.workoutName,
          volume: volumeStr,
          duration: durationStr,
          personalRecords: prsCount,
          weightUnit,
        };
        await ChatService.saveMessage({
          sender: 'coach',
          message: t('workoutSummary.completedMessage', {
            workoutName: completedWorkout.workoutName,
          }),
          context: 'exercise',
          summarizedMessage: llmSummary,
          payloadJson: JSON.stringify(workoutCompletedPayload),
        });

        inBackground(
          setUnreadCount('exercise', (prev) => prev + 1),
          'WorkoutSummaryScreen.setUnreadCount'
        );

        setShowConfetti(true);
        playWorkoutSummaryHaptic({
          personalRecords: prsCount,
          completedAt: completedWorkout.completedAt,
        });
        setIsLoading(false);

        const finishedAt = completedWorkout.completedAt;
        if (finishedAt && Date.now() - finishedAt <= JUST_FINISHED_WINDOW_MS) {
          reviewMomentTimerRef.current = setTimeout(() => {
            if (!healthPromptShownRef.current) {
              void recordPositiveMoment('workoutCompleted');
            }
          }, REVIEW_MOMENT_DELAY_MS);
        }
      } catch (err) {
        handleError(err, 'WorkoutSummaryScreen.load', { showSnackbar: false });
        setError(err instanceof Error ? err.message : t('workout.summary.failedToLoad'));
        setIsLoading(false);
      }
    };

    inBackground(loadWorkoutData(), 'WorkoutSummaryScreen.loadWorkoutData');
  }, [
    i18n.language,
    i18n.resolvedLanguage,
    setError,
    setIsLoading,
    setUnreadCount,
    t,
    units,
    workoutLogId,
  ]);

  const handleGoHome = () => {
    router.navigate(HOME_ROUTE);
  };

  const handleShareSummary = async () => {
    const lines = [
      t('workoutSummary.shareText'),
      '',
      `${t('workoutSummary.duration')}: ${totalTime}`,
      `${t('workoutSummary.volume')}: ${volume} ${volumeUnit}`,
      ...(caloriesBurned > 0
        ? [
            `${t('workoutSummary.caloriesBurned')}: ${t('common.amount_kcal', {
              amount: formatEnergyWithUnit(caloriesBurned),
            })}`,
          ]
        : []),
      ...(personalRecords > 0
        ? [t('workoutSummary.sharePersonalRecords', { count: personalRecords })]
        : []),
    ];

    try {
      await shareText(lines.join('\n'));
    } catch (err) {
      console.error('Error sharing workout summary:', err);
    }
  };

  const handleGetFeedback = async () => {
    if (!workoutLogId) {
      showSnackbar('error', t('workout.summary.noWorkoutId'));
      return;
    }

    setIsFeedbackLoading(true);
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('ai.settings.notConfigured'));
        return;
      }

      if (isCoachReplyBusy()) {
        showSnackbar('error', t('coach.errors.replyInProgress'));
        return;
      }

      await SettingsService.setCoachConversationContext('exercise');
      void startCoachReply({
        kind: 'workoutFeedback',
        aiConfig,
        context: 'exercise',
        workoutLogId,
      });
      router.navigate(HOME_ROUTE);
      openCoach();
    } catch (err) {
      handleError(err, 'workout-summary.getFeedback', {
        snackbarMessage: t('workout.summary.failedToGetFeedback'),
        consoleMessage: '[WorkoutSummary] Error getting feedback:',
      });
    } finally {
      setIsFeedbackLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg-primary">
        <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-bg-primary px-6">
        <ErrorStateCard
          icon={WifiOff}
          title={error}
          description={t('workout.summary.unableToLoad')}
          buttonLabel={t('common.goHome')}
          onButtonPress={handleGoHome}
        />
      </View>
    );
  }

  return (
    <AreaLockGate area="workout">
      <WorkoutSummaryCelebration
        onGoHome={handleGoHome}
        onShareSummary={handleShareSummary}
        onGetFeedback={isAiConfigured ? handleGetFeedback : undefined}
        isGetFeedbackLoading={isFeedbackLoading}
        sessionFeedback={
          workoutLogId ? (
            <WorkoutSessionFeedback
              logId={workoutLogId}
              initiallyOpen={params.showSessionFeedback === '1'}
            />
          ) : null
        }
        totalTime={totalTime}
        volume={volume}
        volumeUnit={volumeUnit}
        personalRecords={personalRecords}
        caloriesBurned={caloriesBurned}
        goalProgress={goalProgress}
      >
        {setupNudge ? <SetupNudgeCard {...setupNudge} /> : null}
        <ComebackSummaryLine />
        {workoutLogId ? <WorkoutSummaryProgression logId={workoutLogId} /> : null}
      </WorkoutSummaryCelebration>
      {showConfetti ? <ConfettiOverlay withLoggy={false} /> : null}
      <ConfirmationModal
        visible={showHealthPrompt}
        onClose={() => setShowHealthPrompt(false)}
        onConfirm={() => router.navigate('/app/onboarding/health-connect?nextRoute=/app')}
        title={t('workout.summary.healthPrompt.title')}
        message={t('workout.summary.healthPrompt.message')}
        confirmLabel={t('workout.summary.healthPrompt.confirm')}
        cancelLabel={t('workout.summary.healthPrompt.later')}
        variant="primary"
      />
    </AreaLockGate>
  );
}
