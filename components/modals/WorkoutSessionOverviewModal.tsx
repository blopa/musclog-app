import {
  CheckCircle,
  CheckSquare,
  ChevronRight,
  Clock,
  Dumbbell,
  Play,
  XCircle,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, Text, View } from 'react-native';

import { BottomPopUpMenu, BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { PlatedExerciseCard, PlatedWorkoutInfo } from '@/components/workout/PlatedSessionOverview';
import { isWorkoutType } from '@/constants/workoutTypes';
import WorkoutLog from '@/database/models/WorkoutLog';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useActiveWorkout } from '@/hooks/useActiveWorkout';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import {
  isPerformedWorkoutSet,
  isResolvedWorkoutSet,
  isSkippedWorkoutSet,
} from '@/utils/workoutSetCompletion';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';

const FALLBACK_EXERCISE_IMAGE = require('../../assets/exercise-fallback.webp');

type ExerciseStatus = 'completed' | 'in-progress' | 'pending' | 'skipped';

type ExerciseUIData = {
  id: string;
  name: string;
  imageUrl: string;
  status: ExerciseStatus;
  setsCompleted: number;
  totalSets: number;
};

function WorkoutInfo({
  workoutLog,
  exerciseCount,
  isLoading,
}: {
  workoutLog: WorkoutLog | null;
  exerciseCount: number;
  isLoading: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <GenericCard variant="flat">
        <View className="p-6">
          <View className="mb-2">
            <View className="h-8 w-32 rounded-tag bg-bg-primary" />
          </View>
          <View className="flex-row items-center gap-4">
            <View className="h-5 w-24 rounded-tag bg-bg-primary" />
            <View className="h-5 w-24 rounded-tag bg-bg-primary" />
          </View>
        </View>
      </GenericCard>
    );
  }

  if (isPlated(theme.skin)) {
    return (
      <PlatedWorkoutInfo
        title={workoutLog?.workoutName || t('workout.workout')}
        typeLabel={
          workoutLog?.type && isWorkoutType(workoutLog.type)
            ? t(`workout.type.${workoutLog.type}`)
            : null
        }
        exerciseCount={exerciseCount}
      />
    );
  }

  return (
    <GenericCard variant="flat">
      <View className="p-6">
        <View className="mb-2">
          <Text className="text-xl font-semibold text-text-primary">
            {workoutLog?.workoutName || t('workout.workout')}
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-3">
          {workoutLog?.type && isWorkoutType(workoutLog.type) ? (
            <View className="rounded-tag bg-bg-primary px-3 py-1">
              <Text className="text-xs font-medium text-text-secondary">
                {t(`workout.type.${workoutLog.type}`)}
              </Text>
            </View>
          ) : null}
          <View className="flex-row items-center gap-2">
            <Clock size={theme.iconSize.sm} color={theme.colors.text.secondary} />
            <Text className="text-sm font-medium text-text-secondary">
              {t('workout.inProgress')}
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Dumbbell size={theme.iconSize.sm} color={theme.colors.text.secondary} />
            <Text className="text-sm font-medium text-text-secondary">
              {t('workout.exercises', { count: exerciseCount })}
            </Text>
          </View>
        </View>
      </View>
    </GenericCard>
  );
}

function ExerciseCard({
  index,
  name,
  imageUrl,
  status,
  setsCompleted,
  totalSets,
  onPress,
}: {
  index: number;
  name: string;
  imageUrl: string;
  status: ExerciseStatus;
  setsCompleted: number;
  totalSets: number;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  const isCompleted = status === 'completed';
  const isSkipped = status === 'skipped';
  const isInProgress = status === 'in-progress';
  const getSetIndicatorClassName = (index: number) => {
    if (isSkipped) {
      return 'border border-border-light';
    }

    if (index < setsCompleted) {
      return 'bg-accent-primary';
    }

    return 'bg-bg-primary';
  };

  const titleClassName = useMemo(() => {
    if (isCompleted) {
      return 'text-text-primary';
    }

    if (isInProgress) {
      return 'text-text-primary';
    }

    if (isSkipped) {
      return 'text-text-tertiary';
    }

    return 'text-text-secondary';
  }, [isCompleted, isInProgress, isSkipped]);

  if (isPlated(theme.skin)) {
    return (
      <PlatedExerciseCard
        index={index}
        name={name}
        imageUrl={imageUrl}
        isCompleted={isCompleted}
        isSkipped={isSkipped}
        setsCompleted={setsCompleted}
        totalSets={totalSets}
        titleClassName={titleClassName}
        onPress={onPress}
      />
    );
  }

  return (
    <GenericCard variant="flat" isPressable onPress={onPress}>
      <View className="p-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center gap-4">
            <View
              className={`h-16 w-16 overflow-hidden rounded-control border border-border-default bg-bg-primary ${
                isSkipped ? 'opacity-60' : ''
              }`}
            >
              <Image
                source={imageUrl?.trim() ? { uri: imageUrl } : FALLBACK_EXERCISE_IMAGE}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>

            <View className="flex-1">
              <View className="flex-row items-center gap-2">
                <Text className={`text-lg font-semibold leading-tight ${titleClassName}`}>
                  {name}
                </Text>
                {isSkipped ? (
                  <View className="rounded-tag bg-bg-primary px-2 py-1">
                    <Text className="text-xs font-semibold text-text-tertiary">
                      {t('workout.skipped')}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View className="mt-2 flex-row items-center gap-2">
                {Array.from({ length: totalSets }).map((_, i) => (
                  <View
                    key={i}
                    className={`h-1.5 w-6 rounded-full ${getSetIndicatorClassName(i)}`}
                  />
                ))}
              </View>
            </View>
          </View>

          <View className="ml-2">
            {isCompleted ? (
              <CheckCircle size={theme.iconSize.lg} color={theme.colors.accent.primary} />
            ) : (
              <ChevronIndicator
                icon={ChevronRight}
                size={theme.iconSize.lg}
                color={theme.colors.text.secondary}
              />
            )}
          </View>
        </View>
      </View>
    </GenericCard>
  );
}

function ExerciseList({
  exercises,
  onSelectExercise,
}: {
  exercises: ExerciseUIData[];
  onSelectExercise?: (exerciseId: string) => void;
}) {
  const { t } = useTranslation();
  const [selectedExercise, setSelectedExercise] = useState<ExerciseUIData | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const handleExercisePress = (exercise: ExerciseUIData) => {
    setSelectedExercise(exercise);
    setShowConfirmation(true);
  };

  const handleConfirmStart = () => {
    if (selectedExercise) {
      onSelectExercise?.(selectedExercise.id);
    }

    setShowConfirmation(false);
    setSelectedExercise(null);
  };

  const handleCancelConfirmation = () => {
    setShowConfirmation(false);
    setSelectedExercise(null);
  };

  return (
    <>
      <View className="gap-3">
        <Text className="px-2 text-xs font-semibold text-text-tertiary">
          {t('workout.workoutSequence')}
        </Text>
        <View className="gap-3">
          {exercises.map((exercise, index) => (
            <ExerciseCard
              key={exercise.id}
              index={index}
              name={exercise.name}
              imageUrl={exercise.imageUrl}
              status={exercise.status}
              setsCompleted={exercise.setsCompleted}
              totalSets={exercise.totalSets}
              onPress={() => handleExercisePress(exercise)}
            />
          ))}
        </View>
      </View>

      <ConfirmationModal
        visible={showConfirmation}
        onClose={handleCancelConfirmation}
        onConfirm={handleConfirmStart}
        title={t('workout.startFromExercise.title')}
        message={
          selectedExercise
            ? t('workout.startFromExercise.message', { exerciseName: selectedExercise.name })
            : ''
        }
        confirmLabel={t('workout.startFromExercise.confirm')}
        cancelLabel={t('workout.startFromExercise.cancel')}
        variant="primary"
      />
    </>
  );
}

type WorkoutSessionOverviewModalProps = {
  visible: boolean;
  onClose: () => void;
  workoutLogId?: string;
  onStartWorkout?: () => void;
  onResumeSession?: () => void;
  onSelectExercise?: (exerciseId: string) => void;
  onCancelWorkout?: () => void;
  onFinishWorkout?: () => void;
};

export default function WorkoutSessionOverviewModal({
  visible,
  onClose,
  workoutLogId,
  onStartWorkout,
  onResumeSession,
  onSelectExercise,
  onCancelWorkout,
  onFinishWorkout,
}: WorkoutSessionOverviewModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [isMenuVisible, setIsMenuVisible] = useSubModalVisibility(visible);

  const {
    workoutLog,
    sets,
    exercises: dbExercises,
    logExercises,
    progress,
    isLoading,
    error,
  } = useActiveWorkout(workoutLogId);

  const exerciseData = useMemo(() => {
    if (!sets || !dbExercises || sets.length === 0) {
      return [];
    }

    const exerciseGroups = new Map<string, EnrichedWorkoutLogSet[]>();
    sets.forEach((set) => {
      const blockId = set.logExerciseId;
      if (!exerciseGroups.has(blockId)) {
        exerciseGroups.set(blockId, []);
      }

      exerciseGroups.get(blockId)!.push(set);
    });

    const exerciseList: ExerciseUIData[] = [];
    exerciseGroups.forEach((exerciseSets, blockId) => {
      const exercise = dbExercises.find((ex) => ex.id === exerciseSets[0].exerciseId);
      if (!exercise) {
        return;
      }

      const completedSets = exerciseSets.filter(isPerformedWorkoutSet).length;
      const skippedSets = exerciseSets.filter(isSkippedWorkoutSet).length;
      const resolvedSets = exerciseSets.filter(isResolvedWorkoutSet).length;
      const totalSets = exerciseSets.length;

      let status: ExerciseStatus;
      if (skippedSets === totalSets) {
        status = 'skipped';
      } else if (resolvedSets === totalSets) {
        status = 'completed';
      } else if (completedSets > 0) {
        status = 'in-progress';
      } else {
        status = 'pending';
      }

      exerciseList.push({
        id: blockId,
        name: exercise.name ?? '',
        imageUrl: exercise.imageUrl || '',
        status,
        setsCompleted: completedSets,
        totalSets,
      });
    });

    const orderedIds = logExercises.map((le) => le.id);
    return exerciseList.sort(
      (a, b) =>
        (orderedIds.indexOf(a.id) + 1 || Infinity) - (orderedIds.indexOf(b.id) + 1 || Infinity)
    );
  }, [sets, dbExercises, logExercises]);

  const menuItems: BottomPopUpMenuItem[] = [
    {
      icon: XCircle,
      iconColor: theme.colors.status.error,
      title: t('workoutOptions.cancelWorkout'),
      description: t('workoutOptions.cancelWorkoutDesc'),
      onPress: () => {
        setIsMenuVisible(false);
        onCancelWorkout?.();
      },
    },
    {
      icon: CheckSquare,
      iconColor: theme.colors.status.success,
      title: t('workoutOptions.finishWorkout'),
      description: t('workoutOptions.finishWorkoutDesc'),
      onPress: () => {
        setIsMenuVisible(false);
        onFinishWorkout?.();
      },
    },
  ];

  const hasStarted = progress.completedSets > 0;

  const getButtonProps = () => {
    if (!hasStarted) {
      return {
        label: t('workout.startWorkout'),
        onPress: onStartWorkout,
      };
    }

    return {
      label: t('workout.resumeSession'),
      onPress: onResumeSession,
    };
  };

  const buttonProps = getButtonProps();

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('workout.sessionOverview')}
      scrollable={false}
      headerRight={
        <HeaderMenuButton
          flatInk={theme.colors.text.primary}
          onPress={() => setIsMenuVisible(true)}
        />
      }
      footer={
        <Button
          label={buttonProps.label}
          icon={Play}
          size="md"
          width="full"
          variant="accent"
          onPress={buttonProps.onPress}
          disabled={isLoading}
        />
      }
    >
      <View className="flex-1">
        <BottomPopUpMenu
          visible={isMenuVisible}
          onClose={() => setIsMenuVisible(false)}
          title={t('workoutOptions.title')}
          items={menuItems}
        />
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: theme.spacing.padding['5xl'] }}
        >
          <View style={{ height: theme.spacing.gap.lg }} />
          <View className="gap-4 px-4">
            <WorkoutInfo
              workoutLog={workoutLog}
              exerciseCount={exerciseData.length}
              isLoading={isLoading}
            />
            <ExerciseList exercises={exerciseData} onSelectExercise={onSelectExercise} />
          </View>
        </ScrollView>
      </View>
    </FullScreenModal>
  );
}
