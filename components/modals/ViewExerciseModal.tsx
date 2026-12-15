import { Q } from '@nozbe/watermelondb';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Copy, MoreVertical, Pencil, Share2, Trash2, Video, Zap } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu, BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { GenericCard } from '@/components/cards/GenericCard';
import { SettingsCard } from '@/components/cards/SettingsCard';
import { LineChart, type LineChartDataPoint } from '@/components/charts/LineChart';
import { PlatedChip } from '@/components/skin/PlatedChip';
import {
  StrengthHowItWorks,
  StrengthLevelSummary,
} from '@/components/strength/StrengthLevelSummary';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { ListGroup } from '@/components/theme/ListGroup';
import { ExerciseAliasesSection } from '@/components/workout/ExerciseAliasesSection';
import { ExerciseRestrictionSection } from '@/components/workout/ExerciseRestrictionSection';
import { ExerciseUserSettingsSection } from '@/components/workout/ExerciseUserSettingsSection';
import { useAppLock } from '@/context/AppLockContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { database } from '@/database';
import type ExerciseModel from '@/database/models/Exercise';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseImageSource } from '@/hooks/useExerciseImageSource';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useStrengthLevels } from '@/hooks/useStrengthLevels';
import { useTheme } from '@/hooks/useTheme';
import { defaultRepCeilingFor } from '@/utils/bodyweightRepCeiling';
import {
  getPaddedYDomain,
  getTimeSeriesXDomain,
  getXAxisLabels,
  type XAxisLabel,
} from '@/utils/chartUtils';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { inBackground } from '@/utils/inBackground';
import { summarizeOneRepMaxTrend } from '@/utils/oneRepMaxTrend';
import { isPlated } from '@/utils/skin';
import { isStrengthGraded } from '@/utils/strengthGradedLifts';
import { getWeightUnitI18nKey } from '@/utils/units';

import { ConfirmationModal } from './ConfirmationModal';
import type { DataLogModalVariant } from './DataLogModal';
import { FullScreenModal } from './FullScreenModal';
import { GenericEditModal } from './GenericEditModal';
import { getEditFields } from './GenericEditModal/entityEditConfig';
import type { EditFormValues } from './GenericEditModal/types';
import { useEditRecord } from './GenericEditModal/useEditRecord';

export type ViewExerciseModalProps = {
  visible: boolean;
  onClose: () => void;
  exerciseId?: string | null;
  exercise?: ExerciseModel | null;
  onExerciseDeleted?: () => void;
  onExerciseUpdated?: () => void;
  onExerciseDuplicated?: () => void;
};

export default function ViewExerciseModal({
  visible,
  onClose,
  exerciseId,
  exercise: exerciseProp,
  onExerciseDeleted,
  onExerciseUpdated,
  onExerciseDuplicated,
}: ViewExerciseModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { units } = useSettings();
  const { locale, formatRoundedDecimal } = useFormatAppNumber();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { shareText } = useNativeShareText();
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [fetchedExercise, setExercise] = useState<ExerciseModel | null>(null);
  const [personalBest, setPersonalBest] = useState<{ value: number; unit: string } | null>(null);
  const [avgFrequency, setAvgFrequency] = useState<{ value: number; unit: string }>({
    value: 0,
    unit: 'perWeek',
  });
  const [workouts, setWorkouts] = useState<
    { id: string; name: string; subtitle: string; icon: typeof Zap }[]
  >([]);
  const [oneRepMaxTrend, setOneRepMaxTrend] = useState<LineChartDataPoint[]>([]);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [dependencyWarning, setDependencyWarning] = useState<string | null>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editRecordId, setEditRecordId] = useState<string | null>(null);

  const resolvedId = exerciseId ?? exerciseProp?.id ?? null;
  const [isFetchingExercise, setIsLoadingData] = useKeyedState<boolean>(
    (previous) => (previous === undefined || visible ? true : previous.value),
    [visible, resolvedId, exerciseProp]
  );
  const exercise = resolvedId ? fetchedExercise : (exerciseProp ?? null);
  const isLoadingData = resolvedId ? isFetchingExercise : false;
  const { isLocked } = useAppLock();
  const workoutLocked = isLocked('workout');
  const strengthIds = resolvedId && isStrengthGraded(resolvedId) ? [resolvedId] : [];
  const { grades: strengthGrades } = useStrengthLevels(strengthIds, {
    enabled: visible && !workoutLocked,
  });
  const strengthGrade = resolvedId ? strengthGrades.get(resolvedId) : undefined;

  const {
    initialValues: editInitialValues,
    isLoading: isLoadingEdit,
    error: editError,
    save: saveEdit,
  } = useEditRecord('exercise' as DataLogModalVariant, editRecordId, editModalVisible);
  const editFields = getEditFields('exercise');

  const loadStatsAndWorkouts = useCallback(
    async (ex: ExerciseModel | null) => {
      if (!ex?.id) {
        setPersonalBest(null);
        setAvgFrequency({ value: 0, unit: 'perWeek' });
        setOneRepMaxTrend([]);
        setWorkouts([]);
        return;
      }

      try {
        const [pb, freq, overload] = await Promise.all([
          WorkoutAnalytics.getPersonalBestForExercise(ex.id),
          WorkoutAnalytics.getAverageFrequencyPerWeek(ex.id),
          WorkoutAnalytics.getProgressiveOverloadData(ex.id),
        ]);

        setPersonalBest(pb ? { value: pb.weight, unit: pb.unit } : null);
        setAvgFrequency(freq);
        setOneRepMaxTrend(overload.map((point) => ({ x: point.date, y: point.estimated1RM })));

        const templateExercises = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .query(Q.where('exercise_id', ex.id), Q.where('deleted_at', Q.eq(null)))
          .fetch();

        const templateIds = [...new Set(templateExercises.map((te) => te.templateId))];
        if (templateIds.length === 0) {
          setWorkouts([]);
          return;
        }

        const templates = await database
          .get<WorkoutTemplate>('workout_templates')
          .query(Q.where('id', Q.oneOf(templateIds)), Q.where('deleted_at', Q.eq(null)))
          .fetch();

        const workoutItems = templates.map((template) => ({
          id: template.id,
          name: template.name ?? t('workouts.unnamed'),
          subtitle: template.description
            ? template.description
            : t('exercises.viewExercise.usedInTemplatesShort'),
          icon: Zap,
        }));
        setWorkouts(workoutItems);
      } catch {
        setPersonalBest(null);
        setAvgFrequency({ value: 0, unit: 'perWeek' });
        setOneRepMaxTrend([]);
        setWorkouts([]);
      }
    },
    [t]
  );

  useEffect(() => {
    if (!visible || !resolvedId) {
      return;
    }

    let cancelled = false;
    ExerciseService.getExerciseById(resolvedId)
      .then((fetched) => {
        if (!cancelled) {
          setExercise(fetched ?? exerciseProp ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setExercise(exerciseProp ?? null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingData(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, resolvedId, exerciseProp, setIsLoadingData]);

  useEffect(() => {
    if (!exercise) {
      return;
    }

    const runLoad = () => {
      inBackground(loadStatsAndWorkouts(exercise), 'ViewExerciseModal.loadStatsAndWorkouts');
    };

    runLoad();
  }, [exercise, exercise?.id, loadStatsAndWorkouts]);

  const backgroundImage = useExerciseImageSource(exercise?.imageUrl);

  const weightUnitKey = getWeightUnitI18nKey(units);

  const trendXAxisLabels = useMemo<XAxisLabel[]>(
    () =>
      getXAxisLabels(oneRepMaxTrend, (x) =>
        new Date(x).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
      ),
    [oneRepMaxTrend, locale]
  );

  const trendYDomain = useMemo(() => getPaddedYDomain(oneRepMaxTrend), [oneRepMaxTrend]);

  const trendXDomain = useMemo(() => getTimeSeriesXDomain(oneRepMaxTrend), [oneRepMaxTrend]);

  const trendSummary = useMemo(
    () => summarizeOneRepMaxTrend(oneRepMaxTrend, units),
    [oneRepMaxTrend, units]
  );

  const hasOneRepMaxTrend = trendSummary.kind !== 'none';

  const latestOneRepMaxKg = hasOneRepMaxTrend ? oneRepMaxTrend[oneRepMaxTrend.length - 1].y : 0;

  const handleWatchTechnique = () => {
    const name = encodeURIComponent(exercise?.name ?? '');
    const url = `https://www.youtube.com/results?search_query=${name}+exercise+technique`;
    Linking.openURL(url).catch(() => {
      showSnackbar('error', t('common.error'), {
        subtitle: t('exercises.viewExercise.couldNotOpenLink'),
      });
    });
  };

  const handleWorkoutPress = (workoutId: string) => {
    onClose();
    router.navigate(`/app/workout/workouts?previewTemplateId=${workoutId}`);
  };

  const checkExerciseDependencies = async (id: string): Promise<string | null> => {
    try {
      const templateExercises = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .query(Q.where('exercise_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const templateExerciseIds = templateExercises.map((te) => te.id);
      const templateSets =
        templateExerciseIds.length > 0
          ? await database
              .get('workout_template_sets')
              .query(
                Q.where('template_exercise_id', Q.oneOf(templateExerciseIds)),
                Q.where('deleted_at', Q.eq(null))
              )
              .fetch()
          : [];
      const logExercises = await database
        .get('workout_log_exercises')
        .query(Q.where('exercise_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const logExerciseIds = logExercises.map((le) => le.id);
      const logSets =
        logExerciseIds.length > 0
          ? await database
              .get('workout_log_sets')
              .query(
                Q.where('log_exercise_id', Q.oneOf(logExerciseIds)),
                Q.where('deleted_at', Q.eq(null))
              )
              .fetch()
          : [];

      if (templateSets.length > 0 || logSets.length > 0) {
        const parts = [];
        if (templateSets.length > 0) {
          parts.push(
            t('exercises.manageExerciseData.usedInTemplates', { count: templateSets.length })
          );
        }

        if (logSets.length > 0) {
          parts.push(t('exercises.manageExerciseData.usedInLogs', { count: logSets.length }));
        }

        return parts.join('. ');
      }
    } catch {}

    return null;
  };

  const handleEdit = () => {
    setIsMenuVisible(false);
    if (exercise?.id) {
      setEditRecordId(exercise.id);
      setEditModalVisible(true);
    }
  };

  const handleCloseEditModal = () => {
    setEditModalVisible(false);
    setEditRecordId(null);
  };

  const handleSaveEdit = async (values: EditFormValues) => {
    await saveEdit(values);
    if (exercise?.id) {
      const updated = await ExerciseService.getExerciseById(exercise.id);
      setExercise(updated ?? exercise);
    }

    onExerciseUpdated?.();
  };

  const handleShare = () => {
    setIsMenuVisible(false);
    const name = exercise?.name ?? '';
    const muscleGroup = exercise?.muscleGroup ?? '';
    const equipment = exercise?.equipmentType ?? '';
    const parts = [name, muscleGroup, equipment].filter(Boolean);
    const message = parts.length
      ? parts.reduce((first, second) => t('common.joinDot', { first, second }))
      : '';
    shareText(message, { title: name }).catch(() => {});
  };

  const handleDuplicate = async () => {
    setIsMenuVisible(false);
    if (!exercise?.id) {
      return;
    }

    try {
      await ExerciseService.duplicateExercise(exercise.id);
      showSnackbar('success', t('exercises.viewExercise.duplicateSuccess'));
      onExerciseDuplicated?.();
    } catch {
      showSnackbar('error', t('common.duplicateFailed'));
    }
  };

  const handleDeletePress = () => {
    setIsMenuVisible(false);
    if (!exercise?.id) {
      return;
    }

    inBackground(
      checkExerciseDependencies(exercise.id).then((warning) => {
        setDependencyWarning(warning);
        setDeleteConfirmVisible(true);
      }),
      'ViewExerciseModal.checkExerciseDependencies'
    );
  };

  const handleConfirmDelete = async () => {
    if (!exercise?.id) {
      return;
    }

    setIsDeleting(true);
    try {
      await ExerciseService.deleteExercise(exercise.id);
      setDeleteConfirmVisible(false);
      nested.closeAfterNested();
      onExerciseDeleted?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common.deleteFailed');
      showSnackbar('error', msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const isAppExercise = exercise?.source === 'app';

  const menuItems: BottomPopUpMenuItem[] = [
    {
      icon: Pencil,
      iconColor: theme.colors.accent.primary,
      title: t('exercises.viewExercise.editExercise'),
      description: t('exercises.viewExercise.editExerciseDescription'),
      onPress: handleEdit,
    },
    {
      icon: Share2,
      iconColor: theme.colors.accent.primary,
      title: t('exercises.viewExercise.share'),
      description: t('exercises.viewExercise.shareDescription'),
      onPress: handleShare,
    },
    {
      icon: Copy,
      iconColor: theme.colors.accent.primary,
      title: t('exercises.viewExercise.duplicate'),
      description: t('exercises.viewExercise.duplicateDescription'),
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      onPress: handleDuplicate,
    },
    ...(!isAppExercise
      ? [
          {
            icon: Trash2,
            iconColor: theme.colors.status.error,
            title: t('exercises.viewExercise.delete'),
            description: t('exercises.viewExercise.deleteDescription'),
            titleColor: theme.colors.status.error,
            onPress: handleDeletePress,
          } satisfies BottomPopUpMenuItem,
        ]
      : []),
  ];

  const displayName = exercise?.name ?? t('exercises.manageExerciseData.unknownExercise');
  const primaryMuscle =
    exercise?.muscleGroup != null ? t(getMuscleGroupTranslationKey(exercise.muscleGroup)) : '—';
  const equipment =
    exercise?.equipmentType != null
      ? t(getExerciseTypeTranslationKey(exercise.equipmentType))
      : '—';
  const mechanic =
    exercise?.mechanicType != null ? t(getExerciseTypeTranslationKey(exercise.mechanicType)) : '—';

  const oneRepMaxTrendSummary = () => {
    if (trendSummary.kind === 'none') {
      return '';
    }

    const sessions = formatRoundedDecimal(trendSummary.sessions, 0);
    if (trendSummary.kind === 'steady') {
      return t('exercises.viewExercise.oneRepMaxTrendSteady', { sessions });
    }

    return t(
      trendSummary.kind === 'up'
        ? 'exercises.viewExercise.oneRepMaxTrendUp'
        : 'exercises.viewExercise.oneRepMaxTrendDown',
      {
        change: formatDisplayWeightKg(locale, units, trendSummary.changeKg),
        unit: t(weightUnitKey),
        sessions,
      }
    );
  };

  if (!visible) {
    return null;
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={displayName}
      headerRight={
        <IconButton
          icon={MoreVertical}
          variant="header"
          accessibilityLabel={t('common.a11y.moreOptions')}
          onPress={() => setIsMenuVisible(true)}
        />
      }
    >
      {isLoadingData || !exercise ? (
        <View className="flex-1 items-center justify-center p-8">
          <Text style={{ color: theme.colors.text.secondary }}>
            {isLoadingData ? t('common.loading') : t('common.notFound')}
          </Text>
        </View>
      ) : (
        <KeyboardAwareScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          bottomOffset={16}
        >
          <View style={{ height: theme.size['384'], overflow: 'hidden', position: 'relative' }}>
            <Image
              source={backgroundImage}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: '100%',
                height: '100%',
                opacity: theme.colors.opacity.medium,
              }}
              resizeMode="cover"
            />
            <LinearGradient
              colors={theme.colors.gradients.overlayDark}
              locations={[0, 0.7, 1]}
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                padding: theme.spacing.padding.xl,
                zIndex: theme.zIndex.overlayLow,
              }}
            >
              <Button
                label={t('exercises.viewExercise.watchTechnique')}
                onPress={handleWatchTechnique}
                icon={Video}
                iconColor={theme.colors.accent.primary}
                variant="secondary"
                size="sm"
                width="auto"
                style={{ alignSelf: 'flex-start' }}
              />
              <Text
                className="mb-6 pr-1 text-4xl font-bold"
                style={[{ color: theme.colors.text.primary }, displayFont]}
              >
                {displayName}
              </Text>
              {isPlated(theme.skin) ? (
                <View className="mb-4 flex-row flex-wrap gap-3">
                  <PlatedChip
                    caption={t('exercises.viewExercise.primaryMuscle')}
                    label={primaryMuscle}
                    tone="primary"
                  />
                  <PlatedChip
                    caption={t('exercises.viewExercise.equipment')}
                    label={equipment}
                    tone="cyan"
                    index={1}
                  />
                  <PlatedChip
                    caption={t('exercises.viewExercise.mechanic')}
                    label={mechanic}
                    tone="yellow"
                    index={2}
                  />
                </View>
              ) : (
                <View className="mb-6 flex-row flex-wrap gap-3">
                  <View
                    style={{
                      backgroundColor: theme.colors.accent.primary,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      borderRadius: 9999,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      overflow: 'hidden',
                    }}
                  >
                    <Text
                      className="text-xs font-medium"
                      style={{ color: theme.colors.overlay.ink80 }}
                    >
                      {t('exercises.viewExercise.primaryMuscle')}
                    </Text>
                    <Text className="font-bold" style={{ color: theme.colors.text.primary }}>
                      {primaryMuscle}
                    </Text>
                  </View>
                  <View
                    className="flex-row items-center gap-2 rounded-full border px-4 py-2"
                    style={{
                      backgroundColor: theme.colors.background.notificationCard,
                      borderColor: theme.colors.background.hairline,
                    }}
                  >
                    <Text
                      className="text-xs font-medium"
                      style={{ color: theme.colors.overlay.ink80 }}
                    >
                      {t('exercises.viewExercise.equipment')}
                    </Text>
                    <Text className="font-bold" style={{ color: theme.colors.text.primary }}>
                      {equipment}
                    </Text>
                  </View>
                  <View
                    className="flex-row items-center gap-2 rounded-full border px-4 py-2"
                    style={{
                      backgroundColor: theme.colors.background.notificationCard,
                      borderColor: theme.colors.background.hairline,
                    }}
                  >
                    <Text
                      className="text-xs font-medium"
                      style={{ color: theme.colors.overlay.ink80 }}
                    >
                      {t('exercises.viewExercise.mechanic')}
                    </Text>
                    <Text className="font-bold" style={{ color: theme.colors.text.primary }}>
                      {mechanic}
                    </Text>
                  </View>
                </View>
              )}
            </LinearGradient>
          </View>

          <View className="px-4 py-6" style={{ flexDirection: 'row', gap: theme.spacing.gap.base }}>
            <GenericCard variant="flat" fill>
              <View className="p-6">
                <Text
                  className="mb-2 text-xs font-medium"
                  style={{ color: theme.colors.text.secondary }}
                >
                  {t('exercises.viewExercise.personalBest')}
                </Text>
                <View className="flex-row items-baseline gap-2">
                  <Text
                    className="pr-1 text-5xl font-bold"
                    style={[{ color: theme.colors.accent.primary }, displayFont]}
                  >
                    {personalBest != null
                      ? formatDisplayWeightKg(locale, units, personalBest.value)
                      : '—'}
                  </Text>
                  <Text className="text-xl" style={{ color: theme.colors.text.secondary }}>
                    {personalBest
                      ? t(`exercises.units.${personalBest.unit}`)
                      : t('exercises.units.kg')}
                  </Text>
                </View>
              </View>
            </GenericCard>
            <GenericCard variant="flat" fill>
              <View className="p-6">
                <Text
                  className="mb-2 text-xs font-medium"
                  style={{ color: theme.colors.text.secondary }}
                >
                  {t('exercises.viewExercise.avgFrequency')}
                </Text>
                <View className="flex-row items-baseline gap-2">
                  <Text
                    className="pr-1 text-5xl font-bold"
                    style={[{ color: theme.colors.status.indigoLight }, displayFont]}
                  >
                    {formatRoundedDecimal(avgFrequency.value, 1)}
                  </Text>
                  <Text className="text-xl" style={{ color: theme.colors.text.secondary }}>
                    {t(`exercises.frequency.${avgFrequency.unit}`, {
                      value: formatRoundedDecimal(avgFrequency.value, 1),
                    })}
                  </Text>
                </View>
              </View>
            </GenericCard>
          </View>

          <ExerciseAliasesSection exerciseId={exercise.id} />

          <ExerciseUserSettingsSection
            exerciseId={exercise.id}
            isBodyweight={exercise.equipmentType === 'bodyweight'}
            defaultRepCeiling={defaultRepCeilingFor(exercise.loadMultiplier)}
          />

          <ExerciseRestrictionSection exerciseId={exercise.id} />

          {!workoutLocked && strengthGrade ? (
            <View className="px-4 pb-2">
              <Text
                className="mb-4 text-lg font-semibold"
                style={{ color: theme.colors.text.primary }}
              >
                {t('strengthLevels.title')}
              </Text>
              <GenericCard variant="flat">
                <View className="gap-4 p-4">
                  <StrengthLevelSummary
                    exerciseId={exercise.id}
                    grade={strengthGrade.grade}
                    estimated1RmKg={strengthGrade.estimated1RmKg}
                  />
                  <StrengthHowItWorks />
                </View>
              </GenericCard>
            </View>
          ) : null}

          <View className="px-4 pb-2">
            <Text
              className="mb-4 text-lg font-semibold"
              style={{ color: theme.colors.text.primary }}
            >
              {t('exercises.viewExercise.oneRepMaxTrend')}
            </Text>
            <GenericCard variant="flat">
              <View className="p-4">
                {hasOneRepMaxTrend ? (
                  <View>
                    <LineChart
                      data={oneRepMaxTrend}
                      height={180}
                      xDomain={trendXDomain}
                      yDomain={trendYDomain}
                      xAxisLabels={trendXAxisLabels}
                      lineColor={theme.colors.accent.primary}
                      areaColor={theme.colors.accent.primary20}
                      marginTop={8}
                      marginBottom={8}
                      accessibilityLabel={t('exercises.viewExercise.oneRepMaxTrend')}
                      yAxisLabels={[
                        {
                          label: `${formatDisplayWeightKg(locale, units, latestOneRepMaxKg)} ${t(weightUnitKey)}`,
                          yDomainValue: latestOneRepMaxKg,
                        },
                      ]}
                    />
                    <Text className="mt-2 text-sm" style={{ color: theme.colors.text.secondary }}>
                      {oneRepMaxTrendSummary()}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
                    {t('exercises.viewExercise.oneRepMaxTrendEmpty')}
                  </Text>
                )}
              </View>
            </GenericCard>
          </View>

          <View className="px-4 py-4">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
                {t('exercises.viewExercise.workoutsUsingThis')}
              </Text>
              <View
                className="rounded-tag px-3 py-1.5"
                style={{ backgroundColor: theme.colors.accent.primary20 }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: theme.colors.accent.primary }}
                >
                  {workouts.length} {t('exercises.viewExercise.templates')}
                </Text>
              </View>
            </View>
            <ListGroup>
              {workouts.map((workout) => (
                <SettingsCard
                  key={workout.id}
                  icon={
                    <workout.icon size={theme.iconSize.md} color={theme.colors.text.secondary} />
                  }
                  title={workout.name}
                  subtitle={workout.subtitle}
                  onPress={() => handleWorkoutPress(workout.id)}
                />
              ))}
            </ListGroup>
          </View>
          <View style={{ height: theme.size['100'] }} />
        </KeyboardAwareScrollView>
      )}

      <NestedModalScope closer={nested}>
        <BottomPopUpMenu
          visible={isMenuVisible}
          onClose={() => setIsMenuVisible(false)}
          title={displayName}
          subtitle={t('exercises.viewExercise.exerciseOptions')}
          items={menuItems}
        />
      </NestedModalScope>
      <NestedModalScope closer={nested}>
        <ConfirmationModal
          visible={deleteConfirmVisible}
          onClose={() => setDeleteConfirmVisible(false)}
          onConfirm={handleConfirmDelete}
          title={t('exercises.viewExercise.delete')}
          message={t('exercises.manageExerciseData.deleteExerciseWarning')}
          confirmLabel={t('common.delete')}
          variant="destructive"
          isLoading={isDeleting}
          warning={dependencyWarning}
        />
      </NestedModalScope>
      <NestedModalScope closer={nested}>
        <GenericEditModal
          visible={editModalVisible}
          onClose={handleCloseEditModal}
          title={t('exercises.viewExercise.editExercise')}
          fields={editFields}
          initialValues={editInitialValues}
          onSave={handleSaveEdit}
          isLoading={isLoadingEdit}
          loadError={editError ?? undefined}
        />
      </NestedModalScope>
    </FullScreenModal>
  );
}
