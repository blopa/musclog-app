import { addMonths } from 'date-fns';
import { LinearGradient } from 'expo-linear-gradient';
import { Dumbbell, Lightbulb, Minus, Plus, Search, TrendingUp, User } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';

import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';
import { FilterTabs } from '@/components/FilterTabs';
import { OptionsSelector, SelectorOption } from '@/components/OptionsSelector';
import { Button } from '@/components/theme/Button';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { TextInput } from '@/components/theme/TextInput';
import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import type Exercise from '@/database/models/Exercise';
import type { MuscleGroup } from '@/database/models/Exercise';
import { type ExerciseGoalType } from '@/database/models/ExerciseGoal';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { type ProgressiveOverloadDataPoint } from '@/database/services/WorkoutAnalytics';
import { useCreatableExercises } from '@/hooks/useCreatableExercises';
import { useExercises } from '@/hooks/useExercises';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  estimateConservativeTargetDate,
  projectGoal,
  type ProjectionResult,
} from '@/utils/exerciseGoalProjection';
import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';
import { inBackground } from '@/utils/inBackground';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import CreateExerciseModal from './CreateExerciseModal';
import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { GoalOptionItem } from './GoalOptionItem';

type MuscleGroupFilter = 'all' | 'chest' | 'back' | 'legs' | 'arms';

type ExerciseData = {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  imageUrl?: string;
  loadMultiplier?: number;
};

type CreationStep = 'type' | 'exercise' | 'target' | 'summary';

interface ExerciseGoalCreationModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: any) => void;
}

function normalizeMuscleGroup(muscleGroup: string): MuscleGroupFilter | null {
  const normalized = muscleGroup.toLowerCase();
  if (normalized.includes('chest')) {
    return 'chest';
  }

  if (normalized.includes('back') || normalized.includes('lat')) {
    return 'back';
  }

  if (
    normalized.includes('leg') ||
    normalized.includes('quad') ||
    normalized.includes('hamstring') ||
    normalized.includes('calf') ||
    normalized.includes('glute')
  ) {
    return 'legs';
  }

  if (
    normalized.includes('arm') ||
    normalized.includes('bicep') ||
    normalized.includes('tricep') ||
    normalized.includes('shoulder') ||
    normalized.includes('deltoid')
  ) {
    return 'arms';
  }

  return null;
}

function getExerciseType(mechanicType: string, equipmentType: string): string {
  const mechanic = mechanicType?.toLowerCase() || '';
  const equipment = equipmentType?.toLowerCase() || '';
  if (equipment.includes('bodyweight') || equipment.includes('body weight')) {
    return 'bodyweight';
  }

  if (mechanic.includes('compound')) {
    return 'compound';
  }

  if (equipment.includes('machine')) {
    return 'machine';
  }

  return 'isolation';
}

function getExerciseIcon(type: string) {
  if (type === 'bodyweight') {
    return User;
  }

  return Dumbbell;
}

export default function ExerciseGoalCreationModal({
  visible,
  onClose,
  onSave,
}: ExerciseGoalCreationModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { locale, formatRoundedDecimal } = useFormatAppNumber();
  const weightUnitKey = getWeightUnitI18nKey(units);

  const closedUnits = visible ? null : units;
  const resetOnClosedUnits = closedUnits !== null;

  const [step, setStep] = useKeyedState<CreationStep>(
    (previous) => (previous === undefined || resetOnClosedUnits ? 'type' : previous.value),
    [closedUnits]
  );
  const [goalType, setGoalType] = useKeyedState<ExerciseGoalType>(
    (previous) => (previous === undefined || resetOnClosedUnits ? '1rm' : previous.value),
    [closedUnits]
  );
  const [selectedExercise, setSelectedExercise] = useKeyedState<ExerciseData | null>(
    (previous) => (previous === undefined || resetOnClosedUnits ? null : previous.value),
    [closedUnits]
  );
  const [targetWeightDisplay, setTargetWeightDisplay] = useKeyedState<string>(
    (previous) => {
      if (previous === undefined || resetOnClosedUnits) {
        return units === 'imperial' ? '225' : '100';
      }

      return previous.value;
    },
    [closedUnits]
  );
  const [sessionsPerWeek, setSessionsPerWeek] = useKeyedState<number>(
    (previous) => (previous === undefined || resetOnClosedUnits ? 3 : previous.value),
    [closedUnits]
  );
  const [targetDate, setTargetDate] = useKeyedState<Date | null>(
    (previous) => (previous === undefined || resetOnClosedUnits ? null : previous.value),
    [closedUnits]
  );
  const [hasManuallySetTargetDate, setHasManuallySetTargetDate] = useKeyedState<boolean>(
    (previous) => (previous === undefined || resetOnClosedUnits ? false : previous.value),
    [closedUnits]
  );
  const [notes] = useKeyedState<string>(
    (previous) => (previous === undefined || resetOnClosedUnits ? '' : previous.value),
    [closedUnits]
  );

  const [activeMuscle, setActiveMuscle] = useKeyedState<MuscleGroupFilter>(
    (previous) => (previous === undefined || resetOnClosedUnits ? 'all' : previous.value),
    [closedUnits]
  );
  const [searchQuery, setSearchQuery] = useKeyedState<string>(
    (previous) => (previous === undefined || resetOnClosedUnits ? '' : previous.value),
    [closedUnits]
  );
  const [datePickerVisible, setDatePickerVisible] = useSubModalVisibility(visible);

  const {
    exercises: listedExercises,
    isLoading: exercisesLoading,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useExercises({
    visible: step === 'exercise',
    enableReactivity: true,
    searchTerm: searchQuery.trim() || undefined,
    initialLimit: 20,
    batchSize: 20,
  });

  const {
    exercises: allExercises,
    newName,
    setNewName,
    setCreated,
  } = useCreatableExercises(listedExercises, visible, searchQuery);

  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [exerciseDataPoints, setExerciseDataPoints] = useKeyedState<ProgressiveOverloadDataPoint[]>(
    (previous) => (previous === undefined || resetOnClosedUnits ? [] : previous.value),
    [closedUnits]
  );
  const [current1RM, setCurrent1RM] = useKeyedState<number | null>(
    (previous) => (previous === undefined || resetOnClosedUnits ? null : previous.value),
    [closedUnits]
  );
  const [bodyWeight, setBodyWeight] = useState(0);
  const [userGender, setUserGender] = useState<'male' | 'female' | 'other'>('other');

  useEffect(() => {
    if (!selectedExercise || goalType !== '1rm') {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-adjust-state-on-prop-change -- the reset must run on each selection, goal type or units change; a single key cannot track them
    setIsLoadingHistory(true);
    setTargetDate(null);
    setHasManuallySetTargetDate(false);
    inBackground(
      Promise.all([
        WorkoutAnalytics.getProgressiveOverloadData(selectedExercise.id),
        WorkoutAnalytics.getRecentFirstSetAverage1RM(selectedExercise.id),
        UserMetricService.getUserBodyWeightKgForVolume(),
        UserService.getCurrentUser(),
      ])
        .then(([data, recentAverage, bw, user]) => {
          setExerciseDataPoints(data);
          setBodyWeight(bw);
          setUserGender(user?.gender ?? 'other');

          const recent1RM = recentAverage?.average1RM;
          let nextTargetDisplay: string | undefined;

          if (recent1RM != null) {
            nextTargetDisplay = (
              Math.round(kgToDisplay(recent1RM * 1.1, units) * 2) / 2
            ).toString();
            setCurrent1RM(recent1RM);
            setTargetWeightDisplay(nextTargetDisplay);
          } else if (data.length > 0) {
            const latest1RM = data[data.length - 1].estimated1RM;

            nextTargetDisplay = (
              Math.round(kgToDisplay(latest1RM * 1.1, units) * 2) / 2
            ).toString();
            setCurrent1RM(latest1RM);
            setTargetWeightDisplay(nextTargetDisplay);
          } else {
            setCurrent1RM(null);
            const defaultTargetKg =
              Math.round((bw * (selectedExercise.loadMultiplier ?? 1.0)) / 2.5) * 2.5;
            setTargetWeightDisplay(
              (Math.round(kgToDisplay(defaultTargetKg, units) * 2) / 2).toString()
            );
          }
        })
        .finally(() => setIsLoadingHistory(false)),
      'ExerciseGoalCreationModal.loadExerciseStats'
    );
  }, [
    selectedExercise,
    goalType,
    units,
    setCurrent1RM,
    setExerciseDataPoints,
    setHasManuallySetTargetDate,
    setTargetDate,
    setTargetWeightDisplay,
  ]);

  useEffect(() => {
    if (
      goalType !== '1rm' ||
      !selectedExercise ||
      current1RM === null ||
      hasManuallySetTargetDate
    ) {
      return;
    }

    const targetKg = displayToKg(parseFloat(targetWeightDisplay), units);
    if (Number.isNaN(targetKg) || targetKg <= 0) {
      return;
    }

    const proj = projectGoal({
      dataPoints: exerciseDataPoints,
      baseline1rm: current1RM,
      targetWeight: targetKg,
      bodyWeight,
      loadMultiplier: selectedExercise.loadMultiplier ?? 1.0,
      userGender,
      muscleGroup: selectedExercise.muscleGroup || null,
    });

    setTargetDate(
      proj.projectedDate ??
        estimateConservativeTargetDate(current1RM, targetKg, {
          bodyWeightKg: bodyWeight,
          loadMultiplier: selectedExercise.loadMultiplier ?? 1.0,
          gender: userGender,
          muscleGroup: selectedExercise.muscleGroup || null,
        })
    );
  }, [
    setTargetDate,
    targetWeightDisplay,
    selectedExercise,
    goalType,
    current1RM,
    exerciseDataPoints,
    bodyWeight,
    userGender,
    units,
    hasManuallySetTargetDate,
  ]);

  const muscleTabs = useMemo(
    () => [
      { id: 'all', label: t('workouts.addExercise.muscleGroups.all') },
      { id: 'chest', label: t('workouts.addExercise.muscleGroups.chest') },
      { id: 'back', label: t('workouts.addExercise.muscleGroups.back') },
      { id: 'legs', label: t('workouts.addExercise.muscleGroups.legs') },
      { id: 'arms', label: t('workouts.addExercise.muscleGroups.arms') },
    ],
    [t]
  );

  const exerciseOptions = useMemo(() => {
    const grouped: Record<MuscleGroupFilter, SelectorOption<string>[]> = {
      all: [],
      chest: [],
      back: [],
      legs: [],
      arms: [],
    };
    allExercises.forEach((exercise) => {
      const group = normalizeMuscleGroup(exercise.muscleGroup ?? '');
      const exerciseType = getExerciseType(
        exercise.mechanicType ?? '',
        exercise.equipmentType ?? ''
      );
      const Icon = getExerciseIcon(exerciseType);
      const muscleGroupI18nKey = getMuscleGroupTranslationKey(exercise.muscleGroup ?? '');
      const exerciseTypeI18nKey = getExerciseTypeTranslationKey(exerciseType);

      const option: SelectorOption<string> = {
        id: exercise.id,
        label: exercise.name ?? '',
        description: `${t(muscleGroupI18nKey)} • ${t(exerciseTypeI18nKey)}`,
        icon: Icon,
        iconBgColor:
          exerciseType === 'bodyweight'
            ? theme.colors.background.ink5
            : theme.colors.accent.primary10,
        iconColor:
          exerciseType === 'bodyweight' ? theme.colors.text.secondary : theme.colors.accent.primary,
        imageUrl: exercise.imageUrl,
      };

      if (group) {
        grouped[group].push(option);
      }

      grouped.all.push(option);
    });
    return grouped;
  }, [allExercises, theme, t]);

  const filteredExercises = useMemo(
    () => exerciseOptions[activeMuscle],
    [exerciseOptions, activeMuscle]
  );

  const handleNext = useCallback(() => {
    if (step === 'type') {
      setStep('exercise');
    } else if (step === 'exercise') {
      setStep('target');
    } else if (step === 'target') {
      if (!targetDate) {
        setTargetDate(addMonths(new Date(), 3));
      }

      setStep('summary');
    }
  }, [step, targetDate, setStep, setTargetDate]);

  const chooseExercise = useCallback(
    (exercise: Exercise) => {
      setSelectedExercise({
        id: exercise.id,
        name: exercise.name,
        muscleGroup: exercise.muscleGroup ?? '',
        imageUrl: exercise.imageUrl,
        loadMultiplier: exercise.loadMultiplier ?? 1.0,
      });
      handleNext();
    },
    [handleNext, setSelectedExercise]
  );

  const handleSelectExercise = useCallback(
    (id: string) => {
      const exercise = allExercises.find((e) => e.id === id);
      if (exercise) {
        chooseExercise(exercise);
      }
    },
    [allExercises, chooseExercise]
  );

  const projection = useMemo<ProjectionResult | null>(() => {
    if (!selectedExercise || goalType !== '1rm' || !targetWeightDisplay || current1RM === null) {
      return null;
    }

    const targetKg = displayToKg(parseFloat(targetWeightDisplay), units);
    return projectGoal({
      dataPoints: exerciseDataPoints,
      baseline1rm: current1RM,
      targetWeight: targetKg,
      bodyWeight,
      loadMultiplier: selectedExercise.loadMultiplier ?? 1.0,
      userGender,
      muscleGroup: selectedExercise.muscleGroup || null,
    });
  }, [
    selectedExercise,
    goalType,
    targetWeightDisplay,
    current1RM,
    exerciseDataPoints,
    bodyWeight,
    userGender,
    units,
  ]);

  const isRealistic = useMemo(() => {
    return projection?.isRealistic ?? true;
  }, [projection]);

  const handleBack = () => {
    if (step === 'exercise') {
      setStep('type');
    } else if (step === 'target') {
      setStep('exercise');
    } else if (step === 'summary') {
      setStep('target');
    } else {
      onClose();
    }
  };

  const handleSave = () => {
    const targetKg = displayToKg(parseFloat(targetWeightDisplay), units);
    onSave({
      goalType,
      exerciseId: selectedExercise?.id,
      exerciseNameSnapshot: selectedExercise?.name,
      targetWeight: targetKg,
      baseline1rm: current1RM,
      targetSessionsPerWeek: sessionsPerWeek,
      targetDate: targetDate?.toISOString(),
      notes,
    });
  };

  const renderTypeStep = () => (
    <View style={{ gap: 12 }}>
      <Text
        style={{
          fontSize: theme.typography.fontSize.sm,
          color: theme.colors.text.secondary,
          marginBottom: 8,
        }}
      >
        {t('exerciseGoals.creation.chooseType')}
      </Text>

      <GoalOptionItem
        icon={<TrendingUp size={theme.iconSize.md} color={theme.colors.accent.primary} />}
        title={t('exerciseGoals.goalTypes.1rm')}
        description={t('exerciseGoals.goalTypes.1rmDescription')}
        onPress={() => {
          setGoalType('1rm');
          handleNext();
        }}
        isSelected={goalType === '1rm'}
      />

      <GoalOptionItem
        icon={<Dumbbell size={theme.iconSize.md} color={theme.colors.text.secondary} />}
        title={t('exerciseGoals.goalTypes.consistency')}
        description={t('exerciseGoals.goalTypes.consistencyDescription')}
        onPress={() => {
          setGoalType('consistency');
          handleNext();
        }}
        isSelected={goalType === 'consistency'}
      />
    </View>
  );

  const renderExerciseStep = () => {
    if (selectedExercise) {
      const rawExercise = allExercises.find((e) => e.id === selectedExercise.id);
      return (
        <View style={{ gap: 16 }}>
          <SelectedExerciseCard
            exerciseName={selectedExercise.name}
            exerciseCategory={selectedExercise.muscleGroup}
            exerciseType={
              rawExercise
                ? getExerciseType(rawExercise.mechanicType ?? '', rawExercise.equipmentType ?? '')
                : 'isolation'
            }
            onChange={() => setSelectedExercise(null)}
          />
          {isLoadingHistory ? (
            <ActivityIndicator size="small" color={theme.colors.accent.primary} />
          ) : null}
          {!isLoadingHistory ? (
            <View className="rounded-card bg-bg-tint p-4">
              {current1RM !== null ? (
                <Text className="text-sm text-text-primary">
                  {t('exerciseGoals.creation.currentEstimated1RM', {
                    value: formatRoundedDecimal(kgToDisplay(current1RM, units), 1),
                    unit: t(weightUnitKey),
                  })}
                </Text>
              ) : (
                <Text className="text-sm text-text-secondary">
                  {t('exerciseGoals.creation.noHistoryForExercise')}
                </Text>
              )}
            </View>
          ) : null}
        </View>
      );
    }

    const renderExerciseList = () => {
      if (exercisesLoading && filteredExercises.length === 0) {
        return (
          <View className="items-center justify-center py-12">
            <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          </View>
        );
      }

      if (filteredExercises.length > 0) {
        return (
          <>
            <OptionsSelector
              title=""
              options={filteredExercises}
              selectedId={undefined}
              onSelect={handleSelectExercise as any}
            />
            {hasMore ? (
              <View className="py-4">
                <Button
                  label={isLoadingMore ? t('common.loading') : t('common.loadMore')}
                  variant="outline"
                  size="md"
                  width="full"
                  onPress={loadMore}
                  disabled={isLoadingMore}
                  loading={isLoadingMore}
                />
              </View>
            ) : null}
          </>
        );
      }

      return (
        <View className="items-center justify-center py-12">
          <Text
            style={{
              fontSize: theme.typography.fontSize.base,
              color: theme.colors.text.secondary,
              textAlign: 'center',
            }}
          >
            {searchQuery
              ? t('workouts.addExercise.noExercisesFound', { query: searchQuery })
              : t('workouts.addExercise.noExercisesAvailable', {
                  muscle: muscleTabs.find((tab) => tab.id === activeMuscle)?.label ?? activeMuscle,
                })}
          </Text>
        </View>
      );
    };

    return (
      <View style={{ gap: 16 }}>
        <View>
          <FilterTabs
            tabs={muscleTabs}
            activeTab={activeMuscle}
            onTabChange={(id) => setActiveMuscle(id as MuscleGroupFilter)}
            showContainer={false}
            withCheckmark={true}
            scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
          />
        </View>
        <View>
          <TextInput
            label=""
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('workouts.addExercise.searchPlaceholderAll')}
            icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
          />
        </View>
        <View>{renderExerciseList()}</View>
        <CreateExerciseButton query={searchQuery} exercises={allExercises} onPress={setNewName} />
      </View>
    );
  };

  const renderTargetStep = () => (
    <View className="gap-6">
      {goalType === '1rm' ? (
        <View>
          <StepperInlineInput
            label={t('exerciseGoals.creation.targetWeight', { unit: t(weightUnitKey) })}
            value={parseFloat(targetWeightDisplay)}
            onChangeValue={(v) => setTargetWeightDisplay(v.toString())}
            onIncrement={() =>
              setTargetWeightDisplay((parseFloat(targetWeightDisplay) + 2.5).toString())
            }
            onDecrement={() =>
              setTargetWeightDisplay((parseFloat(targetWeightDisplay) - 2.5).toString())
            }
            unit={t(weightUnitKey)}
            step={2.5}
          />

          {projection?.projectedWeeks ? (
            <View className="mt-4 rounded-card bg-accent-primary/10 p-4">
              <Text className="text-sm font-semibold text-accent-primary">
                {t('exerciseGoals.creation.projectionPreview', {
                  weeks: Math.ceil(projection.projectedWeeks),
                  date: projection.projectedDate?.toLocaleDateString(locale, {
                    month: 'short',
                    year: 'numeric',
                  }),
                })}
              </Text>
            </View>
          ) : null}

          <View className="mt-4 flex-row items-start gap-3 rounded-card bg-bg-tint p-4">
            <Lightbulb size={20} color={theme.colors.accent.primary} />
            <Text className="flex-1 text-sm text-text-secondary">
              {isRealistic
                ? t('exerciseGoals.creation.realisticNudge')
                : t('exerciseGoals.creation.ambitiousNudge')}
            </Text>
          </View>
        </View>
      ) : (
        <StepperInlineInput
          label={t('exerciseGoals.creation.sessionsPerWeek')}
          value={sessionsPerWeek}
          onChangeValue={setSessionsPerWeek}
          onIncrement={() => setSessionsPerWeek((v) => Math.min(7, v + 1))}
          onDecrement={() => setSessionsPerWeek((v) => Math.max(1, v - 1))}
          step={1}
          maxFractionDigits={0}
        />
      )}

      <DatePickerInput
        label={t('exerciseGoals.creation.targetDate')}
        selectedDate={targetDate || addMonths(new Date(), 3)}
        onPress={() => setDatePickerVisible(true)}
        unset={!targetDate}
      />
    </View>
  );

  const renderSummaryStep = () => (
    <View style={{ gap: 16 }}>
      <View
        style={{
          borderRadius: 24,
          overflow: 'hidden',
          height: 200,
          backgroundColor: theme.colors.background.card,
        }}
      >
        <Image
          source={
            selectedExercise?.imageUrl?.trim()
              ? { uri: selectedExercise.imageUrl }
              : FALLBACK_EXERCISE_IMAGE
          }
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['transparent', theme.colors.overlay.backdrop]}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            top: 0,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: 20,
          }}
        >
          <View
            style={{
              alignSelf: 'flex-start',
              backgroundColor: theme.colors.accent.primary20,
              paddingHorizontal: 12,
              paddingVertical: 4,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.colors.accent.primary,
            }}
          >
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.accent.primary,
              }}
            >
              {t('exerciseGoals.creation.reviewSummary')}
            </Text>
          </View>
          <Text
            style={{
              fontSize: 28,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.primary,
              marginTop: 8,
            }}
          >
            {t('exerciseGoals.creation.confirmTitle')}
          </Text>
        </View>
      </View>

      <View
        style={{
          borderRadius: 20,
          backgroundColor: theme.colors.background.card,
          padding: 20,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.secondary,
              }}
            >
              {t('exerciseGoals.creation.exerciseLabel')}
            </Text>
            <Text
              style={{
                fontSize: theme.typography.fontSize.xl,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.primary,
                marginTop: 4,
              }}
              numberOfLines={1}
            >
              {selectedExercise?.name || '-'}
            </Text>
          </View>
          <View
            style={{
              height: 48,
              width: 48,
              borderRadius: 12,
              backgroundColor: theme.colors.background.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Dumbbell size={24} color={theme.colors.accent.primary} />
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View
          style={{
            flex: 1,
            borderRadius: 20,
            backgroundColor: theme.colors.background.card,
            padding: 16,
          }}
        >
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
            }}
          >
            {t('exerciseGoals.creation.typeLabel')}
          </Text>
          <Text
            style={{
              fontSize: theme.typography.fontSize.lg,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.primary,
              marginTop: 4,
            }}
          >
            {t(`exerciseGoals.goalTypes.${goalType}`)}
          </Text>
        </View>
        <View
          style={{
            flex: 1,
            borderRadius: 20,
            backgroundColor: theme.colors.background.card,
            padding: 16,
          }}
        >
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
            }}
          >
            {t('exerciseGoals.creation.targetLabel')}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginTop: 8,
              gap: 8,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.decrease')}
              onPress={() => {
                if (goalType === '1rm') {
                  setTargetWeightDisplay((parseFloat(targetWeightDisplay) - 2.5).toString());
                } else {
                  setSessionsPerWeek((v) => Math.max(1, v - 1));
                }
              }}
              style={{
                height: 32,
                width: 32,
                borderRadius: 999,
                backgroundColor: theme.colors.accent.primary10,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Minus size={16} color={theme.colors.accent.primary} />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text
                style={{
                  fontSize: theme.typography.fontSize.xl,
                  fontWeight: theme.typography.fontWeight.bold,
                  color: theme.colors.accent.primary,
                }}
              >
                {goalType === '1rm' ? targetWeightDisplay : sessionsPerWeek}
              </Text>
              <Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.bold,
                  color: theme.colors.accent.primary,
                }}
              >
                {goalType === '1rm' ? t(weightUnitKey) : t('exerciseGoals.creation.perWeek')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.increase')}
              onPress={() => {
                if (goalType === '1rm') {
                  setTargetWeightDisplay((parseFloat(targetWeightDisplay) + 2.5).toString());
                } else {
                  setSessionsPerWeek((v) => Math.min(7, v + 1));
                }
              }}
              style={{
                height: 32,
                width: 32,
                borderRadius: 999,
                backgroundColor: theme.colors.accent.primary10,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={16} color={theme.colors.accent.primary} />
            </Pressable>
          </View>
        </View>
      </View>

      <DatePickerInput
        label={t('exerciseGoals.creation.targetDateShort')}
        selectedDate={targetDate || addMonths(new Date(), 3)}
        onPress={() => setDatePickerVisible(true)}
        unset={!targetDate}
        unsetPlaceholder={t('exerciseGoals.creation.notSet')}
        variant="default"
        showLeadingIcon={true}
        dateDisplay="stacked"
      />

      {projection?.projectedWeeks ? (
        <View
          style={{
            borderRadius: 20,
            backgroundColor: theme.colors.accent.primary10,
            padding: 16,
          }}
        >
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.accent.primary,
            }}
          >
            {t('exerciseGoals.creation.projectionPreview', {
              weeks: Math.ceil(projection.projectedWeeks),
              date: projection.projectedDate?.toLocaleDateString(locale, {
                month: 'short',
                year: 'numeric',
              }),
            })}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const footer = useMemo(() => {
    if (step === 'type') {
      return null;
    }

    if (step === 'summary') {
      return (
        <View style={{ width: '100%', gap: 12 }}>
          <Button
            label={t('exerciseGoals.creation.save')}
            variant="gradientCta"
            size="md"
            width="full"
            onPress={handleSave}
          />
          <Button
            label={t('common.back')}
            variant="outline"
            size="md"
            width="full"
            onPress={handleBack}
          />
        </View>
      );
    }

    return (
      <View className="flex-row gap-3">
        <Button label={t('common.back')} variant="outline" width="flex-1" onPress={handleBack} />
        <Button
          label={t('common.next')}
          variant="gradientCta"
          width="flex-2"
          disabled={step === 'exercise' ? !selectedExercise : false}
          onPress={handleNext}
        />
      </View>
    );
  }, [handleBack, handleNext, handleSave, selectedExercise, step, t]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('exerciseGoals.creation.title')}
      footer={footer}
    >
      <View style={{ padding: 20 }}>{renderStepContent()}</View>
      <DatePickerModal
        visible={datePickerVisible}
        onClose={() => setDatePickerVisible(false)}
        selectedDate={targetDate || addMonths(new Date(), 3)}
        onDateSelect={(date) => {
          setTargetDate(date);
          setHasManuallySetTargetDate(true);
          setDatePickerVisible(false);
        }}
      />
      {newName === null ? null : (
        <CreateExerciseModal
          visible
          initialName={newName}
          onClose={() => setNewName(null)}
          onCreated={(exercise) => {
            setCreated(exercise);
            chooseExercise(exercise);
          }}
        />
      )}
    </FullScreenModal>
  );

  function renderStepContent() {
    switch (step) {
      case 'type':
        return renderTypeStep();
      case 'exercise':
        return renderExerciseStep();
      case 'target':
        return renderTargetStep();
      case 'summary':
        return renderSummaryStep();
      default:
        return null;
    }
  }
}
