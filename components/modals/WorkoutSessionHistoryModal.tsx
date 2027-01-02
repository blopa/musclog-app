import { Dumbbell, History, Share2, Weight } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PlatedSessionHero } from '@/components/workout/PlatedSessionHero';
import { WorkoutRecommendationList } from '@/components/workout/WorkoutRecommendationList';
import { ExerciseData, ExerciseItem } from '@/components/WorkoutHistoryExerciseItem';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { UserMetricService } from '@/database/services/UserMetricService';
import {
  type TemplateRecommendation,
  WorkoutProgressionService,
} from '@/database/services/WorkoutProgressionService';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useSessionTotalTime } from '@/hooks/useSessionTotalTime';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTemplateHasSessions } from '@/hooks/useTemplateHasSessions';
import { useTheme } from '@/hooks/useTheme';
import type { EnrichedWorkoutTemplateSet } from '@/hooks/useWorkoutTemplateDetails';
import { displayWeightKgNumeric, formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { WORKOUT_TIME_BUDGETS } from '@/utils/shortSession';
import { showSnackbar } from '@/utils/snackbarService';
import { getWeightUnitI18nKey } from '@/utils/units';
import {
  calculatePreviewVolumeFromTemplateSets,
  calculateSessionVolumeFromSets,
} from '@/utils/workoutCalculator';
import {
  isPerformedWorkoutSet,
  isSkippedWorkoutSet,
  isWarmupSet,
} from '@/utils/workoutSetCompletion';

import { FullScreenModal } from './FullScreenModal';

export type { SetData } from '../WorkoutHistorySetRow';

export type TemplateHistoryProps = {
  onClose: () => void;
  templateId: string;
  title: string;
};

export type WorkoutHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
  workoutLog?: WorkoutLog | null;
  workoutTemplate?: WorkoutTemplate | null;
  sets?: EnrichedWorkoutLogSet[];
  templateSets?: (WorkoutTemplateSet | EnrichedWorkoutTemplateSet)[];
  exercises?: Exercise[];
  logExercises?: { exerciseId: string }[];
  templateExercises?: { exerciseId: string }[];
  currentSetOrder?: number | null;
  isPreview?: boolean;
  shouldShowTimer?: boolean;
  onStartWorkout?: () => void;
  onStartQuickComeback?: () => void;
  onStartTimeBudget?: (minutes: number) => void;
  renderTemplateHistory?: (props: TemplateHistoryProps) => ReactNode;
};

export function WorkoutSessionHistoryModal({
  visible,
  onClose,
  workoutLog,
  workoutTemplate,
  sets = [],
  templateSets = [],
  exercises = [],
  logExercises,
  templateExercises,
  currentSetOrder = null,
  isPreview = false,
  shouldShowTimer = true,
  onStartWorkout,
  onStartQuickComeback,
  onStartTimeBudget,
  renderTemplateHistory,
}: WorkoutHistoryModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units: accountUnits } = useSettings();
  const { unitsFor } = useExerciseUserSettings();
  const { locale, formatInteger, formatNumber } = useFormatAppNumber();
  const { shareText } = useNativeShareText();
  const units = accountUnits;
  const weightUnitKey = getWeightUnitI18nKey(units);
  const [isSharing, setIsSharing] = useState(false);
  const [isTemplateHistoryVisible, setIsTemplateHistoryVisible] = useSubModalVisibility(visible);

  const [bodyWeightKg, setBodyWeightKg] = useState(0);
  const [recommendations, setRecommendations] = useState<TemplateRecommendation[] | null>(null);
  const hasPastSessions = useTemplateHasSessions(
    isPreview ? workoutTemplate?.id : undefined,
    visible
  );
  useEffect(() => {
    let live = true;
    if (visible && isPreview && workoutTemplate) {
      WorkoutProgressionService.projectTemplate(workoutTemplate.id)
        .then((rows) => {
          if (live) {
            setRecommendations(rows);
          }
        })
        .catch(() => {
          if (live) {
            setRecommendations([]);
          }
        });
    }

    return () => {
      live = false;
    };
  }, [visible, isPreview, workoutTemplate]);
  useEffect(() => {
    void UserMetricService.getUserBodyWeightKgForVolume().then(setBodyWeightKg);
  }, []);

  const sessionTime = useSessionTotalTime({ startTime: workoutLog?.startedAt });

  const workoutName = useMemo(() => {
    if (isPreview && workoutTemplate) {
      return workoutTemplate.name || t('workout.workout');
    }

    return workoutLog?.workoutName || t('workout.workout');
  }, [isPreview, workoutTemplate, workoutLog, t]);

  const exerciseDataList = useMemo(() => {
    if (isPreview) {
      if (!workoutTemplate || templateSets.length === 0 || exercises.length === 0) {
        return [];
      }

      const exerciseMap = new Map<string, Exercise>();
      exercises.forEach((ex) => exerciseMap.set(ex.id, ex));

      const exerciseGroups = new Map<string, (WorkoutTemplateSet | EnrichedWorkoutTemplateSet)[]>();
      templateSets.forEach((set) => {
        const exerciseId = (set as EnrichedWorkoutTemplateSet).exerciseId ?? '';
        if (!exerciseGroups.has(exerciseId)) {
          exerciseGroups.set(exerciseId, []);
        }

        exerciseGroups.get(exerciseId)!.push(set);
      });

      exerciseGroups.forEach((exerciseSets) => {
        exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
      });

      const exerciseOrder = templateExercises
        ? templateExercises.map((te) => te.exerciseId).filter((id) => exerciseGroups.has(id))
        : Array.from(exerciseGroups.keys());
      const result: ExerciseData[] = [];

      exerciseOrder.forEach((exerciseId, index) => {
        const exercise = exerciseMap.get(exerciseId);
        if (!exercise) {
          return;
        }

        const exerciseSets = exerciseGroups.get(exerciseId) || [];
        const exerciseUnits = unitsFor(exerciseId);

        const exerciseTime = '';

        const transformedSets = exerciseSets.map((set, setIndex) => {
          return {
            setNumber: setIndex + 1,
            weight: displayWeightKgNumeric(set.targetWeight ?? 0, exerciseUnits),
            reps: set.targetReps ?? 0,
            partials: 0,
            isCurrent: false,
          };
        });

        const setProgress = exerciseSets.map(() => 0);

        result.push({
          id: exerciseId,
          name: exercise.name ?? '',
          time: exerciseTime,
          exerciseNumber: index + 1,
          sets: transformedSets,
          setProgress,
          weightUnitKey: getWeightUnitI18nKey(exerciseUnits),
        });
      });

      return result;
    } else {
      if (!workoutLog || sets.length === 0 || exercises.length === 0) {
        return [];
      }

      const exerciseMap = new Map<string, Exercise>();
      exercises.forEach((ex) => exerciseMap.set(ex.id, ex));

      const exerciseGroups = new Map<string, EnrichedWorkoutLogSet[]>();
      sets.forEach((set) => {
        const exerciseId = set.exerciseId ?? '';
        if (!exerciseGroups.has(exerciseId)) {
          exerciseGroups.set(exerciseId, []);
        }

        exerciseGroups.get(exerciseId)!.push(set);
      });

      exerciseGroups.forEach((exerciseSets) => {
        exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
      });

      const exerciseOrder = logExercises
        ? logExercises.map((le) => le.exerciseId).filter((id) => exerciseGroups.has(id))
        : Array.from(exerciseGroups.keys());
      const result: ExerciseData[] = [];

      exerciseOrder.forEach((exerciseId, index) => {
        const exercise = exerciseMap.get(exerciseId);
        if (!exercise) {
          return;
        }

        const exerciseSets = exerciseGroups.get(exerciseId) || [];
        const exerciseUnits = unitsFor(exerciseId);

        let exerciseTime = '';
        if (index === 0 && workoutLog.startedAt) {
          const date = new Date(workoutLog.startedAt);
          const hours = date.getHours();
          const minutes = date.getMinutes();
          const ampm = hours >= 12 ? 'PM' : 'AM';
          const displayHours = hours % 12 || 12;
          exerciseTime = `${displayHours}:${String(minutes).padStart(2, '0')} ${ampm}`;
        } else {
          exerciseTime = '';
        }

        let workingSetNumber = 0;
        const transformedSets = exerciseSets.map((set) => {
          const isCurrent = (set.setOrder ?? 0) === currentSetOrder;
          const isWarmup = isWarmupSet(set);
          if (!isWarmup) {
            workingSetNumber += 1;
          }

          return {
            setNumber: workingSetNumber,
            isWarmup,
            weight: displayWeightKgNumeric(set.weight ?? 0, exerciseUnits),
            reps: set.reps ?? 0,
            partials: set.partials || 0,
            setNote: set.setNote,
            isCurrent,
            isSkipped: isSkippedWorkoutSet(set),
          };
        });

        const setProgress = exerciseSets.map((set) => {
          if (isSkippedWorkoutSet(set)) {
            return 0;
          }

          if (isPerformedWorkoutSet(set)) {
            return 100;
          } else if (set.setOrder === currentSetOrder) {
            return 50;
          } else {
            return 0;
          }
        });

        result.push({
          id: exerciseId,
          name: exercise.name ?? '',
          time: exerciseTime,
          exerciseNumber: index + 1,
          sets: transformedSets,
          setProgress,
          weightUnitKey: getWeightUnitI18nKey(exerciseUnits),
        });
      });

      return result;
    }
  }, [
    isPreview,
    workoutTemplate,
    workoutLog,
    templateSets,
    sets,
    exercises,
    logExercises,
    templateExercises,
    currentSetOrder,
    unitsFor,
  ]);

  const totalVolume = useMemo(() => {
    const exerciseById = new Map(exercises.map((e) => [e.id, e]));
    if (isPreview) {
      return calculatePreviewVolumeFromTemplateSets(templateSets, exerciseById, bodyWeightKg);
    }

    return calculateSessionVolumeFromSets(sets, exerciseById, bodyWeightKg, {
      onlyCompletedSets: true,
    });
  }, [isPreview, templateSets, sets, exercises, bodyWeightKg]);

  const totalVolumeDisplay = useMemo(
    () => formatDisplayWeightKg(locale, units, totalVolume),
    [locale, units, totalVolume]
  );

  const completedSetsCount = useMemo(() => {
    if (isPreview) {
      return 0;
    }

    return sets.filter(isPerformedWorkoutSet).length;
  }, [isPreview, sets]);

  let shareDuration: string | null = null;
  if (!isPreview && workoutLog?.startedAt) {
    if (workoutLog.completedAt) {
      const elapsedSeconds = Math.max(
        0,
        Math.floor((workoutLog.completedAt - workoutLog.startedAt) / 1000)
      );
      const hours = Math.floor(elapsedSeconds / 3600);
      const minutes = Math.floor((elapsedSeconds % 3600) / 60);
      const seconds = elapsedSeconds % 60;
      shareDuration = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    } else {
      shareDuration = `${String(sessionTime.hours).padStart(2, '0')}:${String(sessionTime.minutes).padStart(2, '0')}:${String(sessionTime.seconds).padStart(2, '0')}`;
    }
  }

  const shareMessageLines: string[] = [
    isPreview ? t('workoutHistory.previewTitle') : t('workoutHistory.title'),
    '',
    workoutName,
  ];

  const previewDescription = isPreview ? workoutTemplate?.description?.trim() : null;
  if (previewDescription) {
    shareMessageLines.push(previewDescription);
    shareMessageLines.push('');
  }

  if (workoutLog?.startedAt) {
    const startedAt = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(workoutLog.startedAt));
    shareMessageLines.push(`${t('workoutDetail.startTime')}: ${startedAt}`);
  }

  if (!isPreview && workoutLog?.completedAt) {
    const completedAt = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(workoutLog.completedAt));
    shareMessageLines.push(`${t('workoutDetail.endTime')}: ${completedAt}`);
  }

  if (shareDuration) {
    shareMessageLines.push(`${t('workoutHistory.duration')}: ${shareDuration}`);
  }

  shareMessageLines.push(`${t('workoutDetail.volume')}: ${totalVolumeDisplay} ${t(weightUnitKey)}`);

  if (!isPreview) {
    shareMessageLines.push(`${t('workoutHistory.setsDone')}: ${formatInteger(completedSetsCount)}`);
  }

  if (exerciseDataList.length > 0) {
    shareMessageLines.push(
      t('workoutDetail.exercisesCount', { count: formatInteger(exerciseDataList.length) })
    );
  }

  if (exerciseDataList.length > 0) {
    shareMessageLines.push('');
    exerciseDataList.forEach((exercise) => {
      shareMessageLines.push(
        `${t('workoutHistory.exercise', { number: exercise.exerciseNumber })}: ${exercise.name}`
      );
      exercise.sets.forEach((set) => {
        shareMessageLines.push(
          `  ${t('workoutHistory.set', { number: set.setNumber })}: ${formatNumber(set.weight, {
            maximumFractionDigits: 1,
          })} ${t(exercise.weightUnitKey ?? weightUnitKey)} × ${formatInteger(set.reps)}`
        );
      });
      shareMessageLines.push('');
    });
  }

  const shareMessage = shareMessageLines.join('\n').trimEnd();

  const handleShare = useCallback(async () => {
    if (isSharing) {
      return;
    }

    setIsSharing(true);
    try {
      await shareText(shareMessage, { title: workoutName }, { subject: workoutName });
    } catch (error) {
      console.error('Failed to share workout session history:', error);
      showSnackbar('error', t('workoutHistory.shareFailed'));
    } finally {
      setIsSharing(false);
    }
  }, [isSharing, shareMessage, shareText, t, workoutName]);

  const footerContent = useMemo(() => {
    if (isPreview && onStartWorkout) {
      return (
        <View className="gap-2">
          <Button
            label={t('workoutHistory.startThisWorkout')}
            variant="accent"
            size="md"
            width="full"
            onPress={onStartWorkout}
          />
          {onStartTimeBudget ? (
            <View className="gap-2">
              <Text className="text-sm font-semibold text-text-primary">
                {t('comeback.budget.title')}
              </Text>
              <View className="flex-row gap-2">
                {WORKOUT_TIME_BUDGETS.map((minutes) => (
                  <Button
                    key={minutes}
                    label={t('comeback.budget.minutes', { minutes })}
                    variant="outline"
                    size="md"
                    width="flex-1"
                    onPress={() => onStartTimeBudget(minutes)}
                    testID={`workout-budget-${minutes}`}
                  />
                ))}
              </View>
              <Text className="text-xs text-text-secondary">{t('comeback.budget.hint')}</Text>
            </View>
          ) : null}
          {onStartQuickComeback ? (
            <>
              <Button
                label={t('comeback.quick.start')}
                variant="outline"
                size="md"
                width="full"
                onPress={onStartQuickComeback}
                testID="start-quick-comeback"
              />
              <Text className="text-center text-xs text-text-secondary">
                {t('comeback.quick.hint')}
              </Text>
            </>
          ) : null}
        </View>
      );
    }

    return null;
  }, [isPreview, onStartQuickComeback, onStartTimeBudget, onStartWorkout, t]);

  let exercisesList: ReactNode;
  if (isPreview && recommendations === null) {
    exercisesList = null;
  } else if (isPreview && recommendations && recommendations.length > 0) {
    exercisesList = <WorkoutRecommendationList recommendations={recommendations} />;
  } else if (exerciseDataList.length > 0) {
    exercisesList = exerciseDataList.map((exercise, index) => (
      <ExerciseItem
        key={exercise.id}
        exercise={exercise}
        isLast={index === exerciseDataList.length - 1}
        weightUnitKey={exercise.weightUnitKey ?? weightUnitKey}
        isPreview={isPreview}
      />
    ));
  } else {
    exercisesList = (
      <Text className="text-text-secondary">{t('workoutHistory.noExercisesYet')}</Text>
    );
  }

  const plated = isPlated(theme.skin);
  const showsTimer = !isPreview && shouldShowTimer;
  const timerValue = [sessionTime.hours, sessionTime.minutes, sessionTime.seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  const eyebrow = isPreview
    ? t('workoutHistory.previewSubtitle')
    : t('workoutHistory.workoutInProgress');
  const volumeLabel = `${totalVolumeDisplay} ${t(weightUnitKey)} ${t('workoutHistory.volume')}`;
  const setsDoneLabel = isPreview
    ? null
    : `${formatInteger(completedSetsCount)} ${t('workoutHistory.setsDone')}`;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={isPreview ? t('workoutHistory.previewTitle') : t('workoutHistory.title')}
      headerRight={
        <IconButton
          icon={Share2}
          variant="header"
          flatInk={theme.colors.text.secondary}
          accessibilityLabel={t('workoutHistory.share')}
          accessibilityHint={t('workoutHistory.shareDescription')}
          onPress={() => void handleShare()}
          disabled={isSharing}
        />
      }
      footer={footerContent}
    >
      <View className="gap-6 px-4 pb-8 pt-4">
        {plated ? (
          <PlatedSessionHero
            eyebrow={eyebrow}
            title={workoutName}
            description={previewDescription}
            timer={showsTimer ? { value: timerValue, label: t('workoutHistory.duration') } : null}
            volume={volumeLabel}
            setsDone={setsDoneLabel}
          />
        ) : (
          <View className="gap-2">
            <View className="flex-row items-center justify-between gap-3">
              <View className="min-w-0 flex-1">
                <Text
                  className="mb-0.5 block text-sm font-semibold"
                  style={{ color: theme.colors.accent.primary }}
                >
                  {eyebrow}
                </Text>
                <Text className="text-xl font-semibold text-text-primary">{workoutName}</Text>
                {previewDescription ? (
                  <Text className="mt-1 text-sm text-text-secondary">{previewDescription}</Text>
                ) : null}
              </View>
              {showsTimer ? (
                <View className="shrink-0 items-end">
                  <Text className="font-mono text-3xl font-bold tabular-nums text-text-primary">
                    {timerValue}
                  </Text>
                  <Text className="text-sm font-medium text-text-secondary">
                    {t('workoutHistory.duration')}
                  </Text>
                </View>
              ) : null}
            </View>

            <View className="mt-1 flex-row flex-wrap items-center gap-x-3 gap-y-2">
              <SkinBox
                nested
                className="flex-row items-center gap-1.5 rounded-control px-3 py-1.5"
                style={{ backgroundColor: theme.colors.tint.info20 }}
              >
                <Weight size={theme.iconSize.md} color={theme.colors.status.info} />
                <Text className="text-sm font-semibold" style={{ color: theme.colors.status.info }}>
                  {volumeLabel}
                </Text>
              </SkinBox>
              {setsDoneLabel ? (
                <SkinBox
                  nested
                  className="flex-row items-center gap-1.5 rounded-control px-3 py-1.5"
                  style={{ backgroundColor: theme.colors.background.tint }}
                >
                  <Dumbbell size={theme.iconSize.md} color={theme.colors.text.secondary} />
                  <Text className="text-sm font-semibold text-text-secondary">{setsDoneLabel}</Text>
                </SkinBox>
              ) : null}
            </View>
          </View>
        )}

        {isPreview && workoutTemplate && hasPastSessions && renderTemplateHistory ? (
          <Button
            label={t('workoutHistory.viewHistory')}
            icon={History}
            variant="outline"
            size="md"
            width="full"
            onPress={() => setIsTemplateHistoryVisible(true)}
          />
        ) : null}

        {plated ? null : (
          <View className="h-px" style={{ backgroundColor: theme.colors.border.light }} />
        )}

        <View className="flex-col gap-3">{exercisesList}</View>
        <View className="h-8" />
      </View>

      {isPreview && workoutTemplate && isTemplateHistoryVisible
        ? renderTemplateHistory?.({
            onClose: () => setIsTemplateHistoryVisible(false),
            templateId: workoutTemplate.id,
            title: workoutName,
          })
        : null}
    </FullScreenModal>
  );
}
