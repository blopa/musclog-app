import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle, ChevronRight, Dumbbell, Repeat } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, ScrollView, Text, View } from 'react-native';

import { DetailedItemCard } from '@/components/cards/DetailedItemCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { EndWorkoutModal } from '@/components/modals/EndWorkoutModal';
import { WorkoutOptionsModal } from '@/components/modals/WorkoutOptionsModal';
import WorkoutSessionOverviewModal from '@/components/modals/WorkoutSessionOverviewModal';
import { WorkoutSettingsModal } from '@/components/modals/WorkoutSettingsModal';
import { RestTimer } from '@/components/RestTimer';
import { RestTimerControls } from '@/components/RestTimerControls';
import { UpNextLabel } from '@/components/UpNextLabel';
import { WorkoutTimeTracker } from '@/components/WorkoutTimeTracker';
import { isStaticExport } from '@/constants/platform';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWorkoutSessionState } from '@/hooks/useWorkoutSessionState';
import { NotificationService } from '@/services/NotificationService';
import {
  clearActiveWorkoutLogId,
  clearRestTimerEndAt,
  getRestTimerEndAt,
  setRestTimerEndAt,
} from '@/utils/activeWorkoutStorage';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { hapticBeat, resolveRestSeconds, restPhase } from '@/utils/restTimer';
import { playRestBeat } from '@/utils/restTimerHaptics';
import { getWeightUnitI18nKey } from '@/utils/units';

export default function RestTimerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  useKeepScreenAwake('workout-rest-timer');
  const router = useRouter();
  const params = useLocalSearchParams<{ workoutLogId?: string; completedSetOrder?: string }>();
  const { units } = useSettings();
  const weightUnitKey = getWeightUnitI18nKey(units);
  const { locale } = useFormatAppNumber();
  const formatDisplayWeight = useCallback(
    (kg: number) => formatDisplayWeightKg(locale, units, kg),
    [locale, units]
  );

  const workoutLogId = params.workoutLogId;
  const completedSetOrder =
    params.completedSetOrder != null ? parseInt(params.completedSetOrder, 10) : null;

  const sessionState = useWorkoutSessionState(
    workoutLogId && completedSetOrder !== null ? workoutLogId : undefined
  );
  const {
    workoutLog,
    sets,
    exercises,
    currentSet: nextSetFromHook,
    isLoading: sessionLoading,
    error: sessionError,
  } = sessionState;

  const completedSet = useMemo(() => {
    if (completedSetOrder === null || sets.length === 0) {
      return null;
    }

    const set = sets.find((s) => (s.setOrder ?? 0) === completedSetOrder);
    if (!set) {
      return null;
    }

    const exercise = exercises.find((e) => e.id === set.exerciseId);
    if (!exercise) {
      return null;
    }

    return { set, exercise };
  }, [sets, exercises, completedSetOrder]);

  const nextSet = useMemo(() => {
    if (!nextSetFromHook) {
      return null;
    }

    const exercise = exercises.find((e) => e.id === nextSetFromHook.exerciseId);
    if (!exercise) {
      return null;
    }

    return { set: nextSetFromHook, exercise };
  }, [nextSetFromHook, exercises]);

  const { defaultRestSeconds, restTimerHaptics, restHapticStrength, restHeadsUpSeconds } =
    useSettings();
  const [restTime, setRestTime] = useState(defaultRestSeconds);
  const [initialRestTime, setInitialRestTime] = useState(defaultRestSeconds);
  const [isTimerReady, setIsTimerReady] = useState(false);
  const [isOptionsModalVisible, setIsOptionsModalVisible] = useState(false);
  const [isWorkoutSettingsVisible, setIsWorkoutSettingsVisible] = useState(false);
  const [isEndWorkoutModalVisible, setIsEndWorkoutModalVisible] = useState(false);
  const [isWorkoutOverviewModalVisible, setIsWorkoutOverviewModalVisible] = useState(false);
  const [rotationAnim] = useState(() => new Animated.Value(0));
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const endAtRef = useRef<number>(0);

  const hasRequiredParams = Boolean(workoutLogId && completedSetOrder !== null);
  const isLoading = hasRequiredParams ? sessionLoading : false;

  const getRestTimerError = (): string | null => {
    if (!hasRequiredParams) {
      return t('restTimer.missingWorkoutData');
    }

    if (sessionError) {
      return sessionError;
    }

    if (!sessionLoading && sets.length > 0 && !completedSet) {
      return t('restTimer.completedSetNotFound');
    }

    return null;
  };

  const error = getRestTimerError();

  const navigateToNextScreen = useCallback(async () => {
    await clearRestTimerEndAt();

    if (!workoutLogId) {
      router.back();
      return;
    }

    if (!nextSet) {
      router.replace(`/app/workout/workout-session?workoutLogId=${workoutLogId}`);
      return;
    }

    const sameSupersetGroup =
      completedSet &&
      nextSet.set.groupId &&
      completedSet.set.groupId &&
      nextSet.set.groupId === completedSet.set.groupId;

    const differentExercise = completedSet && nextSet.exercise.id !== completedSet.exercise.id;

    if (differentExercise && !sameSupersetGroup) {
      router.replace(
        `/app/workout/exercise-transition?workoutLogId=${workoutLogId}&completedExerciseId=${completedSet.exercise.id}&nextExerciseId=${nextSet.exercise.id}`
      );

      return;
    }

    router.replace(
      `/app/workout/workout-session?workoutLogId=${workoutLogId}&logExerciseId=${nextSet.set.logExerciseId}`
    );
  }, [completedSet, nextSet, router, workoutLogId]);

  useEffect(() => {
    if (!completedSet || !workoutLogId) {
      return;
    }

    const init = async () => {
      const storedEndAt = await getRestTimerEndAt(workoutLogId);

      if (storedEndAt !== null) {
        const remaining = Math.ceil((storedEndAt - Date.now()) / 1000);
        endAtRef.current = storedEndAt;

        if (remaining <= 0) {
          void navigateToNextScreen().catch((error) => {
            console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
          });
          return;
        }

        const duration = resolveRestSeconds(completedSet.set.restTimeAfter, defaultRestSeconds);
        setInitialRestTime(duration);
        setRestTime(remaining);
        setIsTimerReady(true);
      } else {
        const duration = resolveRestSeconds(completedSet.set.restTimeAfter, defaultRestSeconds);
        const endAt = Date.now() + duration * 1000;
        endAtRef.current = endAt;
        void setRestTimerEndAt(workoutLogId, endAt).catch((error) => {
          console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
        });
        setInitialRestTime(duration);
        setRestTime(duration);
        setIsTimerReady(true);
      }
    };

    void init().catch((error) => {
      console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completedSet, workoutLogId]);

  useEffect(() => {
    NotificationService.setRestCueVisible(true);
    return () => NotificationService.setRestCueVisible(false);
  }, []);

  useEffect(() => {
    if (isLoading || !completedSet || initialRestTime <= 0) {
      return;
    }

    void NotificationService.scheduleRestTimerNotification(initialRestTime, workoutLogId).catch(
      (error) => {
        console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
      }
    );

    return () => {
      void NotificationService.cancelRestTimerNotification().catch((error) => {
        console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
      });
    };
  }, [isLoading, completedSet, initialRestTime, workoutLogId]);

  useEffect(() => {
    if (isStaticExport || isLoading || !isTimerReady) {
      return;
    }

    if (countdownIntervalRef.current) {
      return;
    }

    countdownIntervalRef.current = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRestTime(remaining);

      if (remaining <= 0) {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      }
    }, 1000);

    return () => {
      if (!countdownIntervalRef.current) {
        return;
      }

      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    };
  }, [isLoading, isTimerReady]);

  const lastRemainingRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isTimerReady) {
      return;
    }

    const beat = hapticBeat(
      lastRemainingRef.current,
      restTime,
      initialRestTime > restHeadsUpSeconds ? restHeadsUpSeconds : 0
    );
    lastRemainingRef.current = restTime;
    if (beat && restTimerHaptics) {
      void playRestBeat(beat, restHapticStrength);
    }
  }, [
    isTimerReady,
    restTime,
    initialRestTime,
    restTimerHaptics,
    restHapticStrength,
    restHeadsUpSeconds,
  ]);

  const phase = restPhase(restTime, initialRestTime, restHeadsUpSeconds);

  useEffect(() => {
    if (restTime !== 0 || isLoading || !workoutLogId) {
      return;
    }

    const timer = setTimeout(() => {
      void navigateToNextScreen().catch((error) => {
        console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [restTime, isLoading, workoutLogId, completedSet, nextSet, router, navigateToNextScreen]);

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotationAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    ).start();
  }, [rotationAnim]);

  const handleMinus5s = () => {
    endAtRef.current = Math.max(Date.now() + 1_000, endAtRef.current - 5_000);
    const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
    setRestTime(remaining);

    if (workoutLogId) {
      void setRestTimerEndAt(workoutLogId, endAtRef.current).catch((error) => {
        console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
      });
    }

    const doTask = async () => {
      try {
        if (workoutLog && completedSet) {
          await workoutLog.updateSet(completedSet.set.id, { restTimeAfter: remaining });
        }
      } catch (err) {
        void handleError(err, 'rest-timer.handleMinus5s');
        console.error('Error saving rest time:', err);
      }
    };

    void doTask().catch((error) => {
      console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
    });
  };

  const handlePlus5s = () => {
    endAtRef.current += 5_000;
    const remaining = Math.ceil((endAtRef.current - Date.now()) / 1000);
    setRestTime(remaining);

    if (workoutLogId) {
      void setRestTimerEndAt(workoutLogId, endAtRef.current).catch((error) => {
        console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
      });
    }

    const doTask = async () => {
      try {
        if (workoutLog && completedSet) {
          await workoutLog.updateSet(completedSet.set.id, { restTimeAfter: remaining });
        }
      } catch (err) {
        void handleError(err, 'rest-timer.handlePlus5s');
        console.error('Error saving rest time:', err);
      }
    };

    void doTask().catch((error) => {
      console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
    });
  };

  const handleSkipRest = () => {
    if (workoutLogId) {
      void navigateToNextScreen().catch((error) => {
        console.error('Background task failed in app/app/workout/rest-timer.tsx:', error);
      });
    } else {
      router.back();
    }
  };

  const handleEndWorkout = () => {
    setIsOptionsModalVisible(false);
    setIsEndWorkoutModalVisible(true);
  };

  if (isLoading) {
    return (
      <MasterLayout showNavigationMenu={false}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      </MasterLayout>
    );
  }

  if (error || !completedSet || !workoutLog) {
    return (
      <MasterLayout showNavigationMenu={false}>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-text-primary">{error || t('errors.failedToLoadData')}</Text>
        </View>
      </MasterLayout>
    );
  }

  return (
    <MasterLayout showNavigationMenu={false}>
      <AreaLockGate area="workout">
        <View className="flex-1">
          <View
            className="absolute right-[-40%] top-[-20%] h-[20%] w-[110%] overflow-hidden rounded-full"
            style={{
              ...theme.shadows.purpleGlow,
              backgroundColor: theme.colors.background.purpleBlob,
            }}
          />
          <View
            className="absolute bottom-[-40%] left-[-20%] h-[50%] w-[110%] overflow-hidden rounded-full"
            style={{
              ...theme.shadows.purpleGlow,
              backgroundColor: theme.colors.background.brandBlob,
            }}
          />

          <View className="relative z-20">
            <WorkoutTimeTracker
              onClose={() => setIsEndWorkoutModalVisible(true)}
              onOptionsPress={() => setIsOptionsModalVisible(true)}
              startTime={workoutLog.startedAt}
            />
          </View>

          <ScrollView
            className="z-10 flex-1"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              gap: theme.spacing.gap['2xl'],
              paddingTop: theme.spacing.padding.sm,
            }}
            showsVerticalScrollIndicator={false}
          >
            <View className="items-center gap-10 px-6">
              <RestTimer
                restTime={restTime}
                rotationAnim={rotationAnim}
                initialRestTime={initialRestTime}
                phase={phase}
              />

              {nextSet ? (
                <View className="items-center gap-1" testID="rest-up-next">
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {t('restTimer.upNext')}
                  </Text>
                  <Text
                    className="text-center text-3xl font-bold tabular-nums"
                    style={{ color: theme.colors.text.primary }}
                  >
                    {`${formatDisplayWeight(nextSet.set.weight ?? 0)} ${t(weightUnitKey)} × ${nextSet.set.reps ?? 0}`}
                  </Text>
                </View>
              ) : null}

              <RestTimerControls
                onMinus5s={handleMinus5s}
                onSkipRest={handleSkipRest}
                onPlus5s={handlePlus5s}
              />
            </View>
            <View className="mx-auto w-full max-w-lg gap-4 px-4 pb-8">
              <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2">
                <View className="min-w-0 grow basis-[160px] flex-row items-center gap-2">
                  <CheckCircle size={theme.iconSize.md} color={theme.colors.accent.primary} />
                  <Text className="flex-1 text-sm" style={{ color: theme.colors.overlay.ink50 }}>
                    {t('restTimer.done')}:{' '}
                    <Text className="font-medium text-text-primary">
                      {completedSet.exercise.name ?? ''}
                    </Text>
                  </Text>
                </View>
                <Text
                  className="grow text-right font-medium"
                  style={{ color: theme.colors.overlay.ink70 }}
                >
                  {formatDisplayWeight(completedSet.set.weight ?? 0)} {t(weightUnitKey)}{' '}
                  <Text style={{ color: theme.colors.overlay.ink30 }}>×</Text>{' '}
                  {completedSet.set.reps ?? 0} {t('restTimer.reps')}
                </Text>
              </View>

              {nextSet ? (
                <DetailedItemCard
                  item={{
                    name: nextSet.exercise.name ?? '',
                    media: nextSet.exercise.imageUrl
                      ? { uri: nextSet.exercise.imageUrl }
                      : { icon: Dumbbell, color: theme.colors.text.secondary },
                    itemOne: {
                      value: `${formatDisplayWeight(nextSet.set.weight ?? 0)} ${t(weightUnitKey)}`,
                      icon: Dumbbell,
                    },
                    itemTwo: {
                      value: t('restTimer.repsWithCount', {
                        count: nextSet.set.reps ?? 0,
                      }),
                      icon: Repeat,
                    },
                    itemThree: {
                      value: t('restTimer.repsWithCount', {
                        count: nextSet.set.reps ?? 0,
                      }),
                      icon: ChevronRight,
                    },
                  }}
                  onPress={() => {
                    void navigateToNextScreen().catch((error) => {
                      console.error(
                        'Background task failed in app/app/workout/rest-timer.tsx:',
                        error
                      );
                    });
                  }}
                  ctaLabel={<UpNextLabel />}
                />
              ) : null}
            </View>
          </ScrollView>
        </View>
        {isOptionsModalVisible ? (
          <WorkoutOptionsModal
            visible={isOptionsModalVisible}
            onClose={() => setIsOptionsModalVisible(false)}
            onPreviewWorkout={() => {
              setIsOptionsModalVisible(false);
              setIsWorkoutOverviewModalVisible(true);
            }}
            onWorkoutSettings={() => {
              setIsOptionsModalVisible(false);
              setIsWorkoutSettingsVisible(true);
            }}
            onEndWorkout={handleEndWorkout}
          />
        ) : null}
        {isWorkoutSettingsVisible ? (
          <WorkoutSettingsModal
            visible={isWorkoutSettingsVisible}
            onClose={() => setIsWorkoutSettingsVisible(false)}
          />
        ) : null}
        {isEndWorkoutModalVisible ? (
          <EndWorkoutModal
            visible={isEndWorkoutModalVisible}
            onClose={() => setIsEndWorkoutModalVisible(false)}
            onFinishAndSave={async () => {
              if (!workoutLog) {
                return;
              }

              await WorkoutService.completeWorkout(workoutLog.id);
              router.replace(
                `/app/workout/workout-summary?workoutLogId=${workoutLog.id}&showSessionFeedback=1`
              );
            }}
            onFinishAndDiscard={async () => {
              if (workoutLog) {
                await clearActiveWorkoutLogId();
              }

              router.replace('/app/workout/workouts');
            }}
          />
        ) : null}

        {isWorkoutOverviewModalVisible ? (
          <WorkoutSessionOverviewModal
            visible={isWorkoutOverviewModalVisible}
            onClose={() => setIsWorkoutOverviewModalVisible(false)}
            workoutLogId={workoutLogId}
            onStartWorkout={() => {
              setIsWorkoutOverviewModalVisible(false);
              router.replace(`/app/workout/workout-session?workoutLogId=${workoutLogId}`);
            }}
            onResumeSession={() => {
              setIsWorkoutOverviewModalVisible(false);
              router.replace(`/app/workout/workout-session?workoutLogId=${workoutLogId}`);
            }}
            onSelectExercise={(logExerciseId) => {
              setIsWorkoutOverviewModalVisible(false);
              router.replace(
                `/app/workout/workout-session?workoutLogId=${workoutLogId}&logExerciseId=${logExerciseId}`
              );
            }}
            onCancelWorkout={() => {
              setIsWorkoutOverviewModalVisible(false);
              setIsEndWorkoutModalVisible(true);
            }}
            onFinishWorkout={async () => {
              setIsWorkoutOverviewModalVisible(false);
              if (workoutLog) {
                try {
                  await WorkoutService.completeWorkout(workoutLog.id);
                  router.replace(
                    `/app/workout/workout-summary?workoutLogId=${workoutLog.id}&showSessionFeedback=1`
                  );
                } catch (err) {
                  void handleError(err, 'rest-timer.onFinishWorkout');
                  console.error('Error completing workout:', err);
                }
              }
            }}
          />
        ) : null}
      </AreaLockGate>
    </MasterLayout>
  );
}
