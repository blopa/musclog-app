import { format } from 'date-fns';
import { Download, Info, Pencil, RefreshCw, Share2, Trophy } from 'lucide-react-native';
import {
  type ComponentProps,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { GenericCard } from '@/components/cards/GenericCard';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedKey } from '@/components/skin/PlatedKey';
import { PlatedSectionHeading } from '@/components/skin/PlatedSectionHeading';
import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { Button } from '@/components/theme/Button';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { MenuButton } from '@/components/theme/MenuButton';
import { CardioSummaryCard } from '@/components/workout/CardioSummaryCard';
import { PlatedWorkoutSummary } from '@/components/workout/PlatedWorkoutSummary';
import { VolumeTrendCard } from '@/components/workout/VolumeTrendCard';
import { WorkoutMusclesDetails } from '@/components/WorkoutMusclesDetails';
import type { Units } from '@/constants/settings';
import { CoachSheetContext } from '@/context/CoachSheetContext';
import { database } from '@/database';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import { MuscleService } from '@/database/services/MuscleService';
import { type EnrichedWorkoutLogSet, WorkoutService } from '@/database/services/WorkoutService';
import { useChartCapture } from '@/hooks/useChartCapture';
import { useCoachFeedback } from '@/hooks/useCoachFeedback';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useEditWorkoutSets } from '@/hooks/useEditWorkoutSets';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useExerciseVolumeTrend } from '@/hooks/useExerciseVolumeTrend';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { usePastWorkoutDetail } from '@/hooks/usePastWorkoutDetail';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { healthConnectService } from '@/services/healthConnect';
import { writeWorkoutToHealthConnect } from '@/services/healthConnectWorkout';
import { formatDistance, formatPace } from '@/utils/cardioFormat';
import { layoutTableColumns } from '@/utils/fitText';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { isPlated, listCardTone, tiltFor } from '@/utils/skin';
import { showSnackbar } from '@/utils/snackbarService';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import { formatWorkoutDuration } from '@/utils/workout';
import {
  buildEditedExerciseSetUpdates,
  type WorkoutExercise,
  type WorkoutSet,
} from '@/utils/workoutDetail';
import { isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

import { ConfirmationModal } from './ConfirmationModal';
import EditPastWorkoutDataModal from './EditPastWorkoutDataModal';
import EditWorkoutMetadataModal from './EditWorkoutMetadataModal';
import { FullScreenModal } from './FullScreenModal';
import { PastWorkoutBottomMenu } from './PastWorkoutBottomMenu';
import { type ExerciseSetRef, WorkoutMusclesModal } from './WorkoutMusclesModal';
import { WorkoutSessionHistoryModal } from './WorkoutSessionHistoryModal';

type WorkoutSummaryCardProps = {
  totalTime: number;
  volume: number;
  calories: number;
  units: Units;
  weightUnitKey: 'workoutSession.kg' | 'workoutSession.lb';
  onEditTime?: () => void;
  onEdit?: () => void;
};

function FlatWorkoutSummaryCard({
  totalTime,
  volume,
  calories,
  units,
  weightUnitKey,
  onEditTime,
  onEdit,
}: WorkoutSummaryCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const durationDisplay = formatWorkoutDuration(totalTime);

  return (
    <View className="overflow-hidden rounded-control">
      <SkinBox
        style={{
          backgroundColor: theme.colors.background.card,
          padding: theme.spacing.padding.lg,
          borderRadius: theme.borderRadius.xl,
        }}
      >
        {onEdit ? (
          <View className="mb-1 items-end">
            <SkinPressable
              accessibilityRole="button"
              accessibilityLabel={t('common.edit')}
              onPress={onEdit}
              className="h-8 w-8 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.colors.background.tint }}
            >
              <Pencil size={14} color={theme.colors.text.secondary} />
            </SkinPressable>
          </View>
        ) : null}
        <View className="flex-row gap-2">
          <Pressable className="flex-1 flex-col" onPress={onEditTime}>
            <Text className="text-xs font-semibold text-text-primary" style={{ opacity: 0.8 }}>
              {t('workoutDetail.totalTime')}
            </Text>
            <View className="flex-row flex-wrap items-baseline gap-x-1">
              <Text className="text-2xl font-bold tabular-nums text-text-primary">
                {durationDisplay.value}
              </Text>
              {durationDisplay.suffix ? (
                <Text className="text-xs font-medium text-text-primary" style={{ opacity: 0.8 }}>
                  {durationDisplay.suffix}
                </Text>
              ) : null}
            </View>
          </Pressable>

          <View
            className="flex-1 flex-col border-l pl-2"
            style={{ borderLeftColor: theme.colors.background.ink2 }}
          >
            <Text className="text-xs font-semibold text-text-primary" style={{ opacity: 0.8 }}>
              {t('workoutDetail.volume')}
            </Text>
            <View className="flex-row flex-wrap items-baseline gap-x-1">
              <Text className="text-2xl font-bold tabular-nums text-text-primary">
                {formatDisplayWeightKg(locale, units, volume)}
              </Text>
              <Text className="text-xs font-medium text-text-primary" style={{ opacity: 0.8 }}>
                {t(weightUnitKey)}
              </Text>
            </View>
          </View>

          <View
            className="flex-1 flex-col border-l pl-2"
            style={{ borderLeftColor: theme.colors.background.ink2 }}
          >
            <Text className="text-xs font-semibold text-text-primary" style={{ opacity: 0.8 }}>
              {t('workoutDetail.calories')}
            </Text>
            <View className="flex-row flex-wrap items-baseline gap-x-1">
              <Text className="text-2xl font-bold tabular-nums text-text-primary">
                {formatEnergy(calories)}
              </Text>
              <Text className="text-xs font-medium text-text-primary" style={{ opacity: 0.8 }}>
                {unitLabel}
              </Text>
            </View>
          </View>
        </View>
      </SkinBox>
    </View>
  );
}

function WorkoutSummaryCard(props: WorkoutSummaryCardProps) {
  const { skin } = useTheme();
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();

  if (!isPlated(skin)) {
    return <FlatWorkoutSummaryCard {...props} />;
  }

  return (
    <PlatedWorkoutSummary
      duration={formatWorkoutDuration(props.totalTime)}
      volume={formatDisplayWeightKg(locale, props.units, props.volume)}
      volumeUnit={t(props.weightUnitKey)}
      energy={formatEnergy(props.calories)}
      energyUnit={unitLabel}
      onEditTime={props.onEditTime}
      onEdit={props.onEdit}
    />
  );
}

function tableColumnStyle(basis: number) {
  return { flexBasis: basis, flexGrow: 1, flexShrink: 1, minWidth: 0 } as const;
}

type SetRowProps = {
  set: WorkoutSet;
  columns: number[];
};

function SetRow({ set, columns }: SetRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const textDecorationLine = set.isSkipped ? ('line-through' as const) : ('none' as const);
  const highlighted = set.isHighlighted && !set.isSkipped;
  const { skin } = theme;
  const sticker = highlighted && isPlated(skin) ? skin.tones.yellow : null;
  const restingColor = set.isSkipped ? theme.colors.text.tertiary : theme.colors.text.primary;
  const valueColor = sticker?.ink ?? restingColor;
  const numberColor = set.isHighlighted ? theme.colors.accent.primary : theme.colors.text.tertiary;
  const rowSurface = sticker
    ? {
        backgroundColor: sticker.fill,
        borderColor: sticker.outline,
        borderRadius: theme.borderRadius.tag,
        borderWidth: skin.outline.regular,
        marginVertical: theme.spacing.gap.xs,
      }
    : {
        backgroundColor: highlighted ? theme.colors.tint.primary5 : 'transparent',
        borderBottomColor: theme.colors.background.ink5,
      };

  return (
    <View
      className={sticker ? 'flex-row items-center' : 'flex-row items-center border-b'}
      style={[rowSurface, { opacity: set.isSkipped ? 0.6 : 1 }]}
    >
      <View className="items-center py-3" style={tableColumnStyle(columns[0])}>
        <View className="flex-row items-center gap-1">
          {highlighted ? (
            <Trophy size={12} color={sticker?.ink ?? theme.colors.accent.primary} />
          ) : null}
          <Text
            className="font-bold"
            style={{ color: sticker?.ink ?? numberColor, textDecorationLine }}
          >
            {set.isWarmup ? 'W' : set.setNumber}
          </Text>
        </View>
      </View>
      <View className="items-center py-3" style={tableColumnStyle(columns[1])}>
        <Text className="text-sm" style={{ color: valueColor, textDecorationLine }}>
          {set.weight}
        </Text>
      </View>
      <View className="items-center py-3" style={tableColumnStyle(columns[2])}>
        <Text className="text-sm" style={{ color: valueColor, textDecorationLine }}>
          {set.reps}
        </Text>
      </View>
      <View className="items-center py-3" style={tableColumnStyle(columns[3])}>
        <Text className="text-sm" style={{ color: valueColor, textDecorationLine }}>
          {set.partial}
        </Text>
      </View>
      <View className="items-center py-3" style={tableColumnStyle(columns[4])}>
        <Text className="text-sm" style={{ color: valueColor, textDecorationLine }}>
          {set.rirRecorded === false ? t('trainingFlow.unrated') : set.repsInReserve}
        </Text>
      </View>
    </View>
  );
}

type SetsTableProps = {
  sets: WorkoutSet[];
};

function SetsTable({ sets }: SetsTableProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width: tableWidth, fontScale, onLayout: onTableLayout } = useMeasuredWidth();
  const headers = [
    t('workoutDetail.set'),
    t('workoutDetail.weight'),
    t('workoutDetail.reps'),
    t('workoutDetail.partial'),
    t('workoutDetail.rirShort'),
  ];
  const { fontSize, bases } = layoutTableColumns(
    headers,
    tableWidth === null ? null : tableWidth - theme.spacing.padding.sm * 2,
    {
      maxSize: theme.typography.fontSize.xs,
      minSize: 10,
      padding: 4,
      minBasis: 28,
      fontScale,
    }
  );
  const { skin } = theme;
  const plated = isPlated(skin);
  const headerStyle = {
    fontSize,
    fontWeight: theme.typography.fontWeight.semibold,
    color: plated ? theme.colors.text.primary : theme.colors.text.tertiary,
    textAlign: 'center',
  } as const;
  const headerRule = plated
    ? { borderBottomColor: skin.tones.dark.outline, borderBottomWidth: skin.outline.regular }
    : {
        backgroundColor: theme.colors.background.tint,
        borderBottomColor: theme.colors.background.ink5,
      };

  return (
    <View
      className="mt-0 overflow-hidden"
      onLayout={onTableLayout}
      style={{
        paddingHorizontal: theme.spacing.padding.sm,
        paddingBottom: theme.spacing.padding.base,
      }}
    >
      <View className="flex-row border-b" style={headerRule}>
        <View className="items-center py-2" style={tableColumnStyle(bases[0])}>
          <Text style={headerStyle}>{headers[0]}</Text>
        </View>
        <View className="items-center px-0.5 py-2" style={tableColumnStyle(bases[1])}>
          <Text style={headerStyle}>{headers[1]}</Text>
        </View>
        <View className="items-center px-0.5 py-2" style={tableColumnStyle(bases[2])}>
          <Text style={headerStyle}>{headers[2]}</Text>
        </View>
        <View className="items-center px-0.5 py-2" style={tableColumnStyle(bases[3])}>
          <Text style={headerStyle}>{headers[3]}</Text>
        </View>
        <View className="items-center px-0.5 py-2" style={tableColumnStyle(bases[4])}>
          <Text accessibilityLabel={t('workoutDetail.rir')} style={headerStyle}>
            {headers[4]}
          </Text>
        </View>
      </View>

      <View>
        {sets.map((set, index) => (
          <View key={index}>
            <SetRow set={set} columns={bases} />
            {set.setNote ? (
              <Text className="px-3 py-2 text-sm text-text-secondary">{set.setNote}</Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

type ExerciseCardProps = {
  exercise: WorkoutExercise;
  onEdit?: (exerciseId?: string) => void;
  onInfo?: (exerciseId: string) => void;
};

const EXERCISE_STICKER_SIZE = 32;
const EXERCISE_KEY_FACE = 34;

function PlatedExerciseCard({
  exercise,
  index,
  onEdit,
  onInfo,
}: ExerciseCardProps & { index: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isCramped = useIsCramped();
  const tone = listCardTone(index);

  return (
    <View style={{ opacity: exercise.isSkipped ? 0.7 : 1 }}>
      <PlatedBandCard
        tone={tone}
        plateTone={tone}
        title={exercise.name}
        titleStruck={exercise.isSkipped}
        subtitle={
          exercise.isSkipped
            ? t('workout.skipped')
            : t('workoutDetail.setsLogged', { count: exercise.performedSetCount })
        }
        leading={
          isCramped ? null : (
            <Sticker size={EXERCISE_STICKER_SIZE} tone="paper" tilt={tiltFor(index)}>
              {(ink) => createElement(exercise.icon, { size: theme.iconSize.sm, color: ink })}
            </Sticker>
          )
        }
        trailing={
          <>
            <PlatedKey
              face={EXERCISE_KEY_FACE}
              tone="paper"
              radius={theme.borderRadius.inner}
              accessibilityLabel={t('common.a11y.moreInfo')}
              hitSlop={4}
              onPress={() => onInfo?.(exercise.id)}
            >
              {(ink) => <Info size={theme.iconSize.sm} color={ink} strokeWidth={2.5} />}
            </PlatedKey>
            <PlatedKey
              face={EXERCISE_KEY_FACE}
              tone="paper"
              radius={theme.borderRadius.inner}
              accessibilityLabel={t('common.edit')}
              hitSlop={4}
              onPress={() => onEdit?.(exercise.id)}
            >
              {(ink) => <Pencil size={theme.iconSize.sm} color={ink} strokeWidth={2.5} />}
            </PlatedKey>
          </>
        }
      >
        <SetsTable sets={exercise.sets} />
      </PlatedBandCard>
    </View>
  );
}

function ExerciseCard({ exercise, onEdit, onInfo }: ExerciseCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <GenericCard variant="flat" containerStyle={{ opacity: exercise.isSkipped ? 0.7 : 1 }}>
      <View
        className="mb-0 flex-row items-center justify-between border-b pb-4"
        style={{
          padding: theme.spacing.padding.base,
          borderBottomColor: theme.colors.background.ink5,
        }}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View
            className="h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: exercise.iconBgColor }}
          >
            {createElement(exercise.icon, {
              size: theme.iconSize.md,
              color: exercise.iconColor,
            })}
          </View>
          <View className="min-w-0 flex-1">
            <Text
              className="font-bold text-text-primary"
              style={{ textDecorationLine: exercise.isSkipped ? 'line-through' : 'none' }}
            >
              {exercise.name}
            </Text>
            <Text
              className="text-xs font-medium text-text-tertiary"
              style={{ marginTop: theme.spacing.gap.xs }}
            >
              {exercise.isSkipped
                ? t('workout.skipped')
                : t('workoutDetail.setsLogged', { count: exercise.performedSetCount })}
            </Text>
          </View>
        </View>
        <View className="shrink-0 flex-row items-center gap-1">
          <MenuButton
            accessibilityLabel={t('common.a11y.moreInfo')}
            size="md"
            color={theme.colors.text.tertiary}
            onPress={() => onInfo?.(exercise.id)}
            icon={Info}
            className="h-10 w-10"
          />
          <MenuButton
            accessibilityLabel={t('common.edit')}
            size="md"
            color={theme.colors.text.primary}
            onPress={() => {
              onEdit?.(exercise.id);
            }}
            icon={Pencil}
            className="h-10 w-10"
          />
        </View>
      </View>

      <SetsTable sets={exercise.sets} />
    </GenericCard>
  );
}

type MusclesWorkedSectionProps = {
  muscleGroups: string[];
  captureRef: ComponentProps<typeof WorkoutMusclesDetails>['captureRef'];
  isCapturing: boolean;
  onShare: () => void;
};

function MusclesWorkedSection({
  muscleGroups,
  captureRef,
  isCapturing,
  onShare,
}: MusclesWorkedSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const title = t('workoutDetail.musclesWorked');
  const ShareIcon = Platform.OS === 'web' ? Download : Share2;
  const shareLabel =
    Platform.OS === 'web' ? t('common.a11y.downloadImage') : t('common.a11y.shareImage');

  if (isPlated(theme.skin)) {
    return (
      <PlatedBandCard
        tone="lilac"
        title={title}
        trailing={
          <PlatedKey
            face={EXERCISE_KEY_FACE}
            tone="paper"
            radius={theme.borderRadius.inner}
            accessibilityLabel={shareLabel}
            busy={isCapturing}
            hitSlop={6}
            onPress={onShare}
          >
            {(ink) => <ShareIcon size={theme.iconSize.sm} color={ink} strokeWidth={2.5} />}
          </PlatedKey>
        }
      >
        <WorkoutMusclesDetails muscleGroups={muscleGroups} captureRef={captureRef} embedded />
      </PlatedBandCard>
    );
  }

  return (
    <View>
      <View className="mb-2 flex-row items-center justify-between px-1">
        <Text className="text-xs font-semibold text-text-tertiary">{title}</Text>
        {!isCapturing ? (
          <MenuButton
            accessibilityLabel={shareLabel}
            icon={ShareIcon}
            size="sm"
            color={theme.colors.text.tertiary}
            onPress={onShare}
          />
        ) : null}
      </View>
      <WorkoutMusclesDetails muscleGroups={muscleGroups} captureRef={captureRef} />
    </View>
  );
}

type ExercisesSectionProps = {
  exercises: WorkoutExercise[];
  onEdit?: (exerciseId?: string) => void;
  onInfo?: (exerciseId: string) => void;
};

function ExercisesSection({ exercises, onEdit, onInfo }: ExercisesSectionProps) {
  const { t } = useTranslation();
  const { skin } = useTheme();
  const plated = isPlated(skin);
  const heading = t('workoutDetail.exercisesCount', { count: exercises.length });

  return (
    <View className="flex-col gap-4">
      {plated ? (
        <PlatedSectionHeading label={heading} />
      ) : (
        <Text className="px-1 text-xs font-semibold text-text-tertiary">{heading}</Text>
      )}

      {exercises.map((exercise, index) =>
        plated ? (
          <PlatedExerciseCard
            key={exercise.id}
            exercise={exercise}
            index={index}
            onEdit={onEdit}
            onInfo={onInfo}
          />
        ) : (
          <ExerciseCard key={exercise.id} exercise={exercise} onEdit={onEdit} onInfo={onInfo} />
        )
      )}

      <View className="h-8" />
    </View>
  );
}

type PastWorkoutDetailModalProps = {
  visible: boolean;
  onClose: () => void;
  workoutId?: string;
  allowDelete?: boolean;
  onDeleted?: () => void;
  onSetsSaved?: () => void;
  onFeedbackRequested?: () => void;
};

export default function PastWorkoutDetailModal({
  visible,
  onClose,
  workoutId,
  allowDelete = true,
  onDeleted,
  onSetsSaved,
  onFeedbackRequested,
}: PastWorkoutDetailModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const errorInk = useSkinInk('error');
  const { units, isAiConfigured } = useSettings();
  const renderCoachSheet = useContext(CoachSheetContext);
  const [isCoachVisible, setIsCoachVisible] = useSubModalVisibility(visible);
  const { askCoach, isRequesting: isFeedbackLoading } = useCoachFeedback(
    onFeedbackRequested ?? (() => setIsCoachVisible(true))
  );
  const { unitsFor } = useExerciseUserSettings();
  const { locale } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const weightUnitKey = getWeightUnitI18nKey(units);
  const scrollViewRef = useRef<KeyboardAwareScrollViewRef>(null);

  const {
    workout,
    isLoading,
    isMenuVisible,
    setIsMenuVisible,
    rawSets,
    logExercises,
    exercises,
    externalId,
    setExternalId,
    reload,
  } = usePastWorkoutDetail({
    visible,
    workoutId,
  });

  const { isSaving: isSavingSets, error: saveError, saveSets } = useEditWorkoutSets();
  const { shareText } = useNativeShareText();
  const {
    captureRef: musclesCaptureRef,
    isCapturing: isMusclesCapturing,
    captureAndShare: shareMuscles,
  } = useChartCapture();
  const [isSavingToHC, setIsSavingToHC] = useState(false);
  const isSavingToHCRef = useRef(false);

  const [editingExerciseId, setEditingExerciseId] = useSubModalState<string | null>(visible, null);
  const editingUnits = unitsFor(editingExerciseId ?? undefined);
  const [isEditModalVisible, setIsEditModalVisible] = useSubModalVisibility(visible);
  const [isEditMetadataVisible, setIsEditMetadataVisible] = useSubModalVisibility(visible);
  const [isPreviewModalVisible, setIsPreviewModalVisible] = useSubModalVisibility(visible);
  const [isConfirmDeleteVisible, setIsConfirmDeleteVisible] = useSubModalVisibility(visible);
  const nested = useCloseAfterNestedModals(onClose);
  const [infoExerciseId, setInfoExerciseId] = useSubModalState<string | null>(visible, null);
  const [loadedInfoMuscles, setLoadedInfoMuscles] = useState<{
    exerciseId: string;
    groups: string[];
  } | null>(null);
  const [allWorkoutMuscles, setAllWorkoutMuscles] = useState<string[]>([]);
  const infoExercise = workout?.exercises.find((e) => e.id === infoExerciseId);
  const infoCoarseMuscleGroup = infoExercise?.muscleGroup;
  const infoMuscleGroups =
    loadedInfoMuscles?.exerciseId === infoExerciseId ? loadedInfoMuscles.groups : [];
  const infoSets = useMemo<ExerciseSetRef[]>(
    () =>
      (rawSets ?? [])
        .filter((s) => s.exerciseId === infoExerciseId)
        .sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0))
        .map((s, idx) => ({ id: s.id, setNumber: idx + 1 })),
    [rawSets, infoExerciseId]
  );
  const infoTrend = useExerciseVolumeTrend(workoutId, infoExerciseId, dateFnsLocale);

  useEffect(() => {
    if (!infoExerciseId) {
      return;
    }

    let live = true;
    async function loadInfoMuscles(exerciseId: string) {
      let groups: string[];
      try {
        const muscles = await MuscleService.getMusclesForExercise(exerciseId);
        groups = muscles.map((m) => m.name);
        if (groups.length === 0 && infoCoarseMuscleGroup) {
          groups = [infoCoarseMuscleGroup];
        }
      } catch (err) {
        console.warn('[PastWorkoutDetailModal] getMusclesForExercise error:', err);
        groups = [];
      }

      if (live) {
        setLoadedInfoMuscles({ exerciseId, groups });
      }
    }

    inBackground(loadInfoMuscles(infoExerciseId), 'PastWorkoutDetailModal.loadInfoMuscles');

    return () => {
      live = false;
    };
  }, [infoExerciseId, infoCoarseMuscleGroup]);

  useEffect(() => {
    if (!workout) {
      return;
    }

    async function loadAllMuscles() {
      const collected: string[] = [];
      for (const exercise of workout!.exercises.filter((item) => !item.isSkipped)) {
        try {
          const muscles = await MuscleService.getMusclesForExercise(exercise.id);
          if (muscles.length > 0) {
            collected.push(...muscles.map((m) => m.name));
          } else if (exercise.muscleGroup) {
            collected.push(exercise.muscleGroup);
          }
        } catch {
          if (exercise.muscleGroup) {
            collected.push(exercise.muscleGroup);
          }
        }
      }

      setAllWorkoutMuscles([...new Set(collected)]);
    }

    inBackground(loadAllMuscles(), 'PastWorkoutDetailModal.loadAllMuscles');
  }, [workout]);
  const [previewWorkoutData, setPreviewWorkoutData] = useState<{
    workoutLog: WorkoutLog;
    sets: EnrichedWorkoutLogSet[];
    exercises: Exercise[];
    logExercises: { exerciseId: string }[];
  } | null>(null);

  const handleShare = async () => {
    if (!workout) {
      return;
    }

    try {
      const message = t('workoutDetail.shareMessage', {
        volume: formatDisplayWeightKg(locale, units, workout.volume),
        unit: t(weightUnitKey),
        calories: formatEnergyWithUnit(workout.calories),
      });

      await shareText(message);
    } catch (err) {
      console.error('Failed to share workout:', err);
    }
  };

  const handleSaveToHealthConnect = async () => {
    if (!workoutId || isSavingToHCRef.current) {
      return;
    }

    isSavingToHCRef.current = true;
    setIsSavingToHC(true);
    try {
      const hasWrite = await healthConnectService.hasPermissionForRecordType(
        'ExerciseSession',
        'write'
      );

      if (!hasWrite) {
        const { denied } = await healthConnectService.requestPermissions([
          { accessType: 'write', recordType: 'ExerciseSession' },
        ]);

        if (denied.length > 0) {
          setIsSavingToHC(false);
          return;
        }
      }

      const {
        workoutLog: log,
        sets,
        exercises,
        logExercises: hcLogExercises,
      } = await WorkoutService.getWorkoutWithDetails(workoutId);

      if (log.externalId) {
        setExternalId(log.externalId);
        return;
      }

      const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
      const byExercise = new Map<string, (typeof sets)[number][]>();
      for (const set of sets.filter(isPerformedWorkoutSet)) {
        const eid = set.exerciseId ?? '';
        if (!byExercise.has(eid)) {
          byExercise.set(eid, []);
        }

        byExercise.get(eid)!.push(set);
      }

      const orderedHcIds = hcLogExercises.map((le) => le.exerciseId);
      const segmentItems = [...byExercise.entries()]
        .sort(
          (a, b) =>
            (orderedHcIds.indexOf(a[0]) + 1 || Infinity) -
            (orderedHcIds.indexOf(b[0]) + 1 || Infinity)
        )
        .map(([exerciseId, exerciseSets]) => ({
          exerciseName: exerciseMap.get(exerciseId)?.name ?? t('bodyMetrics.metrics.exercise'),
          totalReps: exerciseSets.reduce((sum, s) => sum + (s.reps ?? 0), 0),
          sets: exerciseSets.map((s) => ({ reps: s.reps ?? 0, weight: s.weight ?? 0 })),
        }));

      const hcRecordId = await writeWorkoutToHealthConnect(
        {
          workoutName: log.workoutName,
          startedAt: log.startedAt,
          completedAt: log.completedAt!,
          totalVolume: log.totalVolume ?? undefined,
          caloriesBurned: log.caloriesBurned ?? undefined,
          workoutType: log.type ?? undefined,
          activity: log.activity === 'walk' || log.activity === 'run' ? log.activity : undefined,
          distanceM: log.distanceM ?? undefined,
          segmentItems,
        },
        { manual: true }
      );

      if (hcRecordId) {
        await database.write(async () => {
          await log.update((l) => {
            l.externalId = hcRecordId;
          });
        });
        setExternalId(hcRecordId);
      }
    } catch (err) {
      handleError(err, 'PastWorkoutDetailModal.handleSaveToHealthConnect', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      isSavingToHCRef.current = false;
      setIsSavingToHC(false);
    }
  };

  const handleGetFeedback = async () => {
    if (workoutId) {
      await askCoach({ kind: 'workoutFeedback', workoutLogId: workoutId });
    }
  };

  const formatDate = (date: Date) => {
    return format(date, 'PPPPp', { locale: dateFnsLocale });
  };

  const headerRight = isFeedbackLoading ? (
    <ActivityIndicator size="small" color={theme.colors.accent.primary} />
  ) : (
    <HeaderMenuButton flatInk={theme.colors.text.primary} onPress={() => setIsMenuVisible(true)} />
  );

  async function handleConfirmDelete() {
    if (!workoutId) {
      return;
    }

    try {
      await WorkoutService.deleteWorkoutLog(workoutId);
    } catch (err) {
      setIsConfirmDeleteVisible(false);
      handleError(err, 'PastWorkoutDetailModal.deleteWorkout', { showSnackbar: false });
      showSnackbar('error', t('errors.somethingWentWrong'));
      return;
    }

    setIsConfirmDeleteVisible(false);
    onDeleted?.();
    nested.closeAfterNested();
  }

  if (!workout) {
    return (
      <FullScreenModal visible={visible} onClose={onClose} title="" scrollable={false}>
        <View className="flex-1 items-center justify-center">
          {isLoading || !workoutId ? (
            <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          ) : (
            <Text className="text-text-secondary">{t('common.error')}</Text>
          )}
        </View>
      </FullScreenModal>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={workout.name}
      subtitle={formatDate(workout.date)}
      headerRight={headerRight}
      scrollViewRef={scrollViewRef}
    >
      <View className="flex-1 gap-5 p-4">
        {saveError ? (
          <SkinBox
            tone="error"
            className="rounded-control px-4 py-3"
            style={{ backgroundColor: theme.colors.status.error + '20' }}
          >
            <Text
              className="text-sm font-medium"
              style={{ color: errorInk ?? theme.colors.status.error }}
            >
              {t('workoutDetail.saveError')}
            </Text>
          </SkinBox>
        ) : null}

        <WorkoutSummaryCard
          totalTime={workout.totalTime}
          volume={workout.volume}
          calories={workout.calories}
          units={units}
          weightUnitKey={weightUnitKey}
          onEditTime={() => setIsEditMetadataVisible(true)}
          onEdit={() => setIsEditMetadataVisible(true)}
        />

        {workout.cardio ? (
          <CardioSummaryCard
            activity={workout.cardio.activity}
            distance={formatDistance(locale, workout.cardio.distanceM, units)}
            pace={formatPace(locale, workout.cardio.distanceM, workout.cardio.durationS, units)}
          />
        ) : null}

        {workout.notes ? (
          <SkinBox
            tone="highlight"
            className="gap-1 rounded-card p-4"
            style={{ backgroundColor: theme.colors.background.tint }}
            testID="workout-notes"
          >
            <Text className="text-xs font-semibold text-text-tertiary">
              {t('workoutDetail.notes')}
            </Text>
            <Text className="text-base text-text-primary">{workout.notes}</Text>
          </SkinBox>
        ) : null}

        {Platform.OS === 'android' && !externalId ? (
          <Button
            label={t('workoutDetail.syncToHealthConnect')}
            icon={RefreshCw}
            variant="outline"
            width="full"
            size="sm"
            loading={isSavingToHC}
            onPress={handleSaveToHealthConnect}
          />
        ) : null}

        {workout.volumeTrend.data.length > 0 ? (
          <VolumeTrendCard
            trend={workout.volumeTrend}
            onInteractionStart={() =>
              scrollViewRef.current?.setNativeProps({ scrollEnabled: false })
            }
            onInteractionEnd={() => scrollViewRef.current?.setNativeProps({ scrollEnabled: true })}
          />
        ) : null}

        {allWorkoutMuscles.length > 0 ? (
          <MusclesWorkedSection
            muscleGroups={allWorkoutMuscles}
            captureRef={musclesCaptureRef}
            isCapturing={isMusclesCapturing}
            onShare={() => shareMuscles(t('workoutDetail.musclesWorked'))}
          />
        ) : null}

        <ExercisesSection
          exercises={workout.exercises}
          onEdit={(exerciseId?: string) => {
            if (!exerciseId || isSavingSets) {
              return;
            }

            setEditingExerciseId(exerciseId);
            setIsEditModalVisible(true);
          }}
          onInfo={setInfoExerciseId}
        />
      </View>

      {/* Sub-modals are rendered inside FullScreenModal so iOS presents them from
            the active UIViewController rather than the blocked host controller.
            See docs/FIXES.md for the fix pattern. */}
      <PastWorkoutBottomMenu
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        workoutName={workout.name}
        onEdit={() => {
          setIsMenuVisible(false);
          setIsEditMetadataVisible(true);
        }}
        onShare={handleShare}
        onGetFeedback={isAiConfigured && renderCoachSheet ? handleGetFeedback : undefined}
        onDelete={
          allowDelete && workoutId
            ? () => {
                setIsConfirmDeleteVisible(true);
              }
            : undefined
        }
        onPreview={async () => {
          if (!workoutId) {
            return;
          }

          try {
            const data = await WorkoutService.getWorkoutWithDetails(workoutId);
            setPreviewWorkoutData({
              workoutLog: data.workoutLog,
              sets: data.sets,
              exercises: data.exercises,
              logExercises: data.logExercises.map((le) => ({ exerciseId: le.exerciseId })),
            });
            setIsPreviewModalVisible(true);
          } catch (error) {
            console.error('Error loading workout for preview:', error);
          }
        }}
      />
      {isCoachVisible ? renderCoachSheet?.(() => setIsCoachVisible(false)) : null}
      <NestedModalScope closer={nested}>
        <ConfirmationModal
          visible={isConfirmDeleteVisible}
          onClose={() => setIsConfirmDeleteVisible(false)}
          onConfirm={handleConfirmDelete}
          title={t('workoutDetails.deleteConfirmTitle')}
          message={t('workoutDetails.deleteConfirmMessage')}
          confirmLabel={t('workoutDetails.delete')}
          cancelLabel={t('common.cancel')}
          variant="destructive"
        />
      </NestedModalScope>

      {workoutId && workout ? (
        <EditWorkoutMetadataModal
          visible={isEditMetadataVisible}
          onClose={() => setIsEditMetadataVisible(false)}
          onSave={async (data) => {
            try {
              await WorkoutService.updateWorkoutMetadata(workoutId, data);
              if (data.reorderedExercises && data.reorderedExercises.length > 0) {
                await WorkoutService.reorderWorkoutLogExercises(workoutId, data.reorderedExercises);
              }

              reload();
            } catch (err) {
              console.error('Failed to save workout metadata:', err);
              showSnackbar('error', t('errors.somethingWentWrong'));
              throw err;
            }
          }}
          initialStartedAt={workout.startedAt ?? workout.date.getTime()}
          initialCompletedAt={
            workout.completedAt ?? workout.date.getTime() + workout.totalTime * 60000
          }
          workoutLogId={workoutId}
          logExercises={logExercises}
          exercises={exercises}
        />
      ) : null}
      {editingExerciseId ? (
        <EditPastWorkoutDataModal
          visible={isEditModalVisible}
          onClose={() => setIsEditModalVisible(false)}
          onSave={async (updatedSets) => {
            if (!workoutId) {
              return;
            }

            const { updates, deletedSetIds } = buildEditedExerciseSetUpdates(
              rawSets || [],
              logExercises.map((le) => le.exerciseId),
              editingExerciseId,
              updatedSets.map((s) => ({
                id: s.id,
                weightKg: displayToKg(s.weight, editingUnits),
                reps: s.reps,
                partialReps: s.partialReps,
                rest: s.rest,
                repsInReserve: s.repsInReserve,
                rirRecorded: s.rirRecorded,
              }))
            );
            try {
              await saveSets(workoutId, updates, deletedSetIds);
              reload();
              onSetsSaved?.();
            } catch (err) {
              handleError(err, 'PastWorkoutDetailModal.saveEditedSets', { showSnackbar: false });
              throw err;
            }
          }}
          workoutId={workoutId!}
          exerciseId={editingExerciseId}
          units={editingUnits}
          initialSets={(rawSets || [])
            .filter((s) => s.exerciseId === editingExerciseId)
            .sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0))
            .map((s) => ({
              id: s.id,
              weight: kgToDisplay(s.weight ?? 0, editingUnits),
              reps: s.reps,
              partialReps: s.partials ?? 0,
              rest: s.restTimeAfter ?? 0,
              repsInReserve: s.repsInReserve ?? 0,
              rirRecorded: s.rirRecorded,
            }))}
        />
      ) : null}

      {previewWorkoutData ? (
        <WorkoutSessionHistoryModal
          visible={isPreviewModalVisible}
          onClose={() => {
            setIsPreviewModalVisible(false);
            setPreviewWorkoutData(null);
          }}
          workoutLog={previewWorkoutData.workoutLog}
          sets={previewWorkoutData.sets}
          exercises={previewWorkoutData.exercises}
          logExercises={previewWorkoutData.logExercises}
          shouldShowTimer={false}
        />
      ) : null}

      <WorkoutMusclesModal
        visible={infoExerciseId !== null}
        onClose={() => setInfoExerciseId(null)}
        title={infoExercise?.name}
        volumeTrend={infoTrend}
        muscleGroups={infoMuscleGroups}
        exerciseSets={infoSets}
      />
    </FullScreenModal>
  );
}
