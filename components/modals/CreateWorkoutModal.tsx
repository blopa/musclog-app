import { ChevronRight, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { LoadableContent } from '@/components/LoadableContent';
import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { FormFooter } from '@/components/theme/FormFooter';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { OptionsMultiSelector } from '@/components/theme/OptionsMultiSelector/OptionsMultiSelector';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import { WeekdayPicker } from '@/components/theme/WeekdayPicker';
import {
  ProgressionRuleSheet,
  progressionRuleSummary,
} from '@/components/workout/ProgressionRuleEditor';
import { usePlanAssignment } from '@/components/workout/usePlanAssignment';
import type { WorkoutType } from '@/constants/workoutTypes';
import { WORKOUT_TYPES } from '@/constants/workoutTypes';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useOpenSession } from '@/hooks/useOpenSession';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { useWorkoutForm } from '@/hooks/useWorkoutForm';
import { workoutDraftSchema } from '@/utils/drafts/schemas';
import { getWeekdayLabels } from '@/utils/workout';
import { getWorkoutIcon, WORKOUT_ICON_OPTIONS } from '@/utils/workoutIconUtils';
import { parseWorkoutInsightsType } from '@/utils/workoutInsightsType';

import { AddExerciseModal } from './AddExerciseModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type CreateWorkoutModalProps = {
  visible: boolean;
  onClose: () => void;
  templateId?: string;
  initialTitle?: string;
};

export default function CreateWorkoutModal(props: CreateWorkoutModalProps) {
  const session = useOpenSession(props.visible);

  return <CreateWorkoutForm key={session} {...props} />;
}

function CreateWorkoutForm({
  visible,
  onClose,
  templateId,
  initialTitle,
}: CreateWorkoutModalProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { unitsFor } = useExerciseUserSettings();
  const { t } = useTranslation();
  const { isAiConfigured } = useSettings();

  const [addExerciseVisible, setAddExerciseVisible] = useSubModalVisibility(visible);
  const [ruleExerciseId, setRuleExerciseId] = useState<string | null>(null);
  const { formatInteger } = useFormatAppNumber();

  const handleSaved = () => {
    draft.complete();
    onClose();
  };

  const {
    restoreForm,
    resetForm,
    workoutTitle,
    description,
    workoutInsights,
    workoutType,
    icon,
    selectedDays,
    selectedPlanIds,
    focusedField,
    isLoading,
    isSaving,
    selectedExercises,
    exercises,
    exerciseMetadata,
    setExerciseMetadata,
    isEditMode,
    setWorkoutTitle,
    titleError,
    setDescription,
    setWorkoutInsights,
    setWorkoutType,
    setIcon,
    setSelectedPlanIds,
    setFocusedField,
    setSelectedExercises,
    toggleDay,
    handleAddExerciseWithMetadata,
    handleSave,
    handleExerciseOrderChange,
    handleDeleteExercises,
    showConfetti,
  } = useWorkoutForm({ templateId, onSaveSuccess: handleSaved, initialTitle });
  const formSnapshot = {
    workoutTitle,
    description,
    workoutInsights,
    workoutType,
    icon,
    selectedDays,
    selectedPlanIds,
    exerciseIds: exercises.map((exercise) => exercise.id),
    exerciseMetadata: [...exerciseMetadata.entries()],
  };
  const isDirty = useFormBaseline(formSnapshot, {
    ready: !isLoading,
    resetKeys: [templateId, visible],
  });
  const draftEnabled = !templateId;
  const draft = useFormDraft({
    kind: 'workout',
    schema: workoutDraftSchema,
    visible,
    enabled: draftEnabled,
    restore: !initialTitle,
    ready: !isLoading,
    isDirty,
    data: {
      title: workoutTitle,
      description,
      insights: workoutInsights,
      type: workoutType,
      icon,
      days: selectedDays,
      planIds: selectedPlanIds,
      exercises: exercises.flatMap(({ id }) => {
        const metadata = exerciseMetadata.get(id);

        return metadata ? [{ id, ...metadata }] : [];
      }),
    },
    onRestore: restoreForm,
  });
  const guard = useDiscardGuard({
    visible,
    isDirty: isDirty && !draftEnabled,
    onDiscard: onClose,
  });

  const handleStartOver = () => {
    draft.startOver();
    setRuleExerciseId(null);
    resetForm();
  };

  const ruleExercise = ruleExerciseId
    ? exercises.find((exercise) => exercise.id === ruleExerciseId)
    : undefined;

  const planAssignment = usePlanAssignment({
    onChange: setSelectedPlanIds,
    onConfirm: () => {},
    selectedPlanIds,
    templateId,
  });

  const workoutInsightOptions = [
    { label: t('createWorkout.workoutInsight.none'), value: 'none' },
    { label: t('createWorkout.workoutInsight.algorithm'), value: 'algorithm' },
    ...(isAiConfigured
      ? [
          {
            label: t('createWorkout.workoutInsight.ai'),
            value: 'ai',
            icon: (_selected: boolean, color: string) => (
              <Sparkles size={theme.iconSize.xs} color={color} />
            ),
          },
        ]
      : []),
  ];

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={isEditMode ? t('createWorkout.editTitle') : t('createWorkout.title')}
      scrollable={false}
      showConfetti={showConfetti}
      footer={
        <FormFooter
          label={t('createWorkout.save')}
          onPress={handleSave}
          disabled={isSaving}
          loading={isSaving}
        />
      }
    >
      <View style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <View
          style={{
            position: 'absolute',
            top: -theme.size['100'],
            right: -theme.size['100'],
            width: theme.size['300'],
            height: theme.size['300'],
            borderRadius: theme.borderRadius['150'],
            backgroundColor: theme.colors.accent.primary20,
            opacity: theme.colors.opacity.subtle,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: -theme.size['100'],
            left: -theme.size['100'],
            width: theme.size['250'],
            height: theme.size['250'],
            borderRadius: theme.borderRadius['125'],
            backgroundColor: theme.colors.status.indigo10,
            opacity: theme.colors.opacity.subtle,
          }}
        />
      </View>
      <View style={{ height: theme.size.md }} />
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.padding.base,
          paddingBottom: theme.size['120'],
        }}
        bottomOffset={16}
      >
        {draft.restored ? (
          <View style={{ marginBottom: theme.spacing.gap.base }}>
            <DraftRestoredNotice onStartOver={handleStartOver} />
          </View>
        ) : null}
        <View style={{ marginBottom: theme.spacing.gap.xl }}>
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
              marginBottom: theme.spacing.padding.md,
              marginLeft: theme.spacing.margin.xs,
            }}
          >
            {t('createWorkout.essentials')}
          </Text>

          <View style={{ gap: theme.spacing.gap.base }}>
            <TextInput
              label={t('createWorkout.workoutTitle')}
              value={workoutTitle}
              onChangeText={setWorkoutTitle}
              error={titleError}
              placeholder={t('createWorkout.workoutTitlePlaceholder')}
              onFocus={() => setFocusedField('title')}
              onBlur={() => setFocusedField(null)}
            />

            <TextInput
              label={t('createWorkout.description')}
              value={description}
              onChangeText={setDescription}
              placeholder={t('createWorkout.descriptionPlaceholder')}
              onFocus={() => setFocusedField('description')}
              onBlur={() => setFocusedField(null)}
              multiline
              numberOfLines={3}
            />
          </View>
        </View>

        <View style={{ marginBottom: theme.spacing.gap.xl }}>
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
              marginBottom: theme.spacing.padding.md,
              marginLeft: theme.spacing.margin.xs,
            }}
          >
            {t('createWorkout.exercises')}
          </Text>

          <SkinBox
            style={{
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.lg,
              padding: theme.spacing.padding.base,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.border.light,
            }}
          >
            <LoadableContent
              isLoading={isLoading}
              loading={
                <View className="items-center justify-center py-8">
                  <ActivityIndicator size="large" color={theme.colors.accent.primary} />
                </View>
              }
              content={exercises.length > 0 ? exercises : null}
              empty={
                <View className="items-center justify-center py-8">
                  <Text className="mb-4 text-center text-text-secondary">
                    {t('createWorkout.noExercisesPlaceholder')}
                  </Text>
                  <ListAddButton
                    label={t('workouts.addExercise.title')}
                    onPress={() => setAddExerciseVisible(true)}
                  />
                </View>
              }
            >
              {(list) => (
                <>
                  <OptionsMultiSelector
                    title={t('createWorkout.exercisesInWorkout')}
                    options={list.map((exercise) => ({
                      ...exercise,
                      description: t('common.joinDot', {
                        first: exercise.description.replace(/\s*@\s*$/, ''),
                        second: progressionRuleSummary(
                          t,
                          exerciseMetadata.get(exercise.id)?.progression,
                          (n) => formatInteger(n, { useGrouping: false })
                        ),
                      }),
                    }))}
                    selectedIds={selectedExercises}
                    onChange={((ids: any) => setSelectedExercises(ids)) as any}
                    onOrderChange={handleExerciseOrderChange as any}
                    onDelete={handleDeleteExercises as any}
                    onOptionPress={(id) => setRuleExerciseId(String(id))}
                    isEditable={true}
                  />
                  <Text className="mt-2 text-xs text-text-tertiary">
                    {t('createWorkout.ruleTapHint')}
                  </Text>
                  <View style={{ marginTop: theme.spacing.margin.md }}>
                    <ListAddButton
                      label={t('workouts.addExercise.title')}
                      onPress={() => setAddExerciseVisible(true)}
                    />
                  </View>
                </>
              )}
            </LoadableContent>
          </SkinBox>
        </View>

        <View style={{ marginBottom: theme.spacing.gap.xl }}>
          <SkinBox
            style={{
              marginTop: theme.spacing.gap.base,
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.lg,
              padding: theme.spacing.padding.md,
              borderWidth: theme.borderWidth.thin,
              borderColor:
                focusedField === 'workoutType'
                  ? theme.colors.accent.primary
                  : theme.colors.border.light,
            }}
          >
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.medium,
                color: theme.colors.text.secondary,
                marginBottom: theme.spacing.padding.sm,
              }}
            >
              {t('createWorkout.workoutType')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.gap.sm }}>
              {WORKOUT_TYPES.filter((t) => t !== 'free').map((type) => {
                const isSelected = workoutType === type;
                return (
                  <SkinPressable
                    tone={isSelected ? 'primary' : 'neutral'}
                    key={type}
                    onPress={() => setWorkoutType(type as WorkoutType)}
                    style={{
                      paddingVertical: theme.spacing.padding.sm,
                      paddingHorizontal: theme.spacing.padding.md,
                      borderRadius: theme.borderRadius.lg,
                      backgroundColor: isSelected
                        ? theme.colors.accent.primary
                        : theme.colors.background.ink5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium,
                        color: isSelected
                          ? (primaryInk ?? theme.colors.text.onAccent)
                          : theme.colors.text.secondary,
                      }}
                    >
                      {t(`createWorkout.types.${type}`)}
                    </Text>
                  </SkinPressable>
                );
              })}
            </View>
          </SkinBox>

          <SkinBox
            style={{
              marginTop: theme.spacing.gap.base,
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.lg,
              padding: theme.spacing.padding.md,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.border.light,
            }}
          >
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.medium,
                color: theme.colors.text.secondary,
                marginBottom: theme.spacing.padding.sm,
              }}
            >
              {t('createWorkout.workoutIcon')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: theme.spacing.gap.sm }}
            >
              <SkinPressable
                tone={icon === undefined ? 'primary' : 'neutral'}
                onPress={() => setIcon(undefined)}
                style={{
                  width: 48,
                  height: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.borderRadius.lg,
                  backgroundColor:
                    icon === undefined ? theme.colors.accent.primary : theme.colors.background.ink5,
                }}
              >
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.medium,
                    color:
                      icon === undefined
                        ? (primaryInk ?? theme.colors.text.onAccent)
                        : theme.colors.text.tertiary,
                  }}
                >
                  {t('common.none')}
                </Text>
              </SkinPressable>
              {WORKOUT_ICON_OPTIONS.map((option) => {
                const IconComponent = getWorkoutIcon(option.value);
                const isSelected = icon === option.value;
                return (
                  <SkinPressable
                    key={option.value}
                    onPress={() => setIcon(option.value)}
                    style={{
                      width: 48,
                      height: 48,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: theme.borderRadius.lg,
                      backgroundColor: isSelected
                        ? theme.colors.accent.primary
                        : theme.colors.background.ink5,
                    }}
                  >
                    <IconComponent
                      size={theme.iconSize.md}
                      color={isSelected ? theme.colors.text.onAccent : theme.colors.text.secondary}
                    />
                  </SkinPressable>
                );
              })}
            </ScrollView>
          </SkinBox>
        </View>

        <View style={{ marginBottom: theme.spacing.gap.xl }}>
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
              marginBottom: theme.spacing.padding.md,
              marginLeft: theme.spacing.margin.xs,
            }}
          >
            {t('createWorkout.intelligence')}
          </Text>

          <SkinBox
            style={{
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.lg,
              padding: theme.spacing.padding.base,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.border.light,
            }}
          >
            <Text
              style={{
                fontSize: theme.typography.fontSize.sm,
                fontWeight: theme.typography.fontWeight.medium,
                color: theme.colors.text.primary,
                marginBottom: theme.spacing.padding.base,
              }}
            >
              {t('createWorkout.workoutInsight.title')}
            </Text>

            <SegmentedControl
              options={workoutInsightOptions}
              value={workoutInsights}
              onValueChange={(v) => setWorkoutInsights(parseWorkoutInsightsType(v))}
            />

            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.text.secondary,
                marginTop: theme.spacing.padding.md,
                lineHeight: theme.typography.fontSize.lg,
              }}
            >
              {t('createWorkout.workoutInsight.description')}
            </Text>
          </SkinBox>
        </View>

        <View>
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
              marginBottom: theme.spacing.padding.md,
              marginLeft: theme.spacing.margin.xs,
            }}
          >
            {t('createWorkout.routine')}
          </Text>

          <SkinBox
            style={{
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.lg,
              padding: theme.spacing.padding.base,
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.border.light,
            }}
          >
            <SkinPressable
              nested
              onPress={() => planAssignment.openPicker()}
              className="mb-4 flex-row items-center justify-between rounded-card border border-border-light bg-bg-primary p-4"
            >
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-medium text-text-primary">
                  {t('createWorkout.plan.label')}
                </Text>
                <Text className="mt-1 text-xs text-text-secondary" numberOfLines={2}>
                  {selectedPlanIds.length > 0
                    ? planAssignment.plans
                        .filter((plan) => selectedPlanIds.includes(plan.id))
                        .map((plan) => plan.name)
                        .join(', ')
                    : t('createWorkout.plan.none')}
                </Text>
              </View>
              <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
            </SkinPressable>

            {selectedPlanIds.length === 0 ? (
              <>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: theme.spacing.padding.base,
                  }}
                >
                  <Text
                    style={{
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: theme.typography.fontWeight.medium,
                      color: theme.colors.text.primary,
                    }}
                  >
                    {t('createWorkout.standaloneSchedule.label')}
                  </Text>
                  <Text
                    style={{
                      fontSize: theme.typography.fontSize.xs,
                      fontWeight: theme.typography.fontWeight.medium,
                      color: theme.colors.accent.primary,
                    }}
                  >
                    {t('createWorkout.weekly')}
                  </Text>
                </View>

                <WeekdayPicker
                  days={getWeekdayLabels()}
                  selectedDays={selectedDays}
                  onToggleDay={toggleDay}
                />
                <Text className="mt-3 text-xs text-text-secondary">
                  {t('createWorkout.standaloneSchedule.description')}
                </Text>
              </>
            ) : (
              <Text className="text-xs text-text-secondary">
                {t('createWorkout.plan.scheduleHint')}
              </Text>
            )}
          </SkinBox>
        </View>
      </KeyboardAwareScrollView>
      {addExerciseVisible ? (
        <AddExerciseModal
          visible={addExerciseVisible}
          onClose={() => setAddExerciseVisible(false)}
          onAddExercise={handleAddExerciseWithMetadata}
        />
      ) : null}
      {planAssignment.modals}
      {ruleExercise ? (
        <ProgressionRuleSheet
          exerciseName={ruleExercise.label}
          units={unitsFor(ruleExercise.id)}
          plannedWeightKg={exerciseMetadata.get(ruleExercise.id)?.weight}
          value={exerciseMetadata.get(ruleExercise.id)?.progression}
          onChange={(progression) =>
            setExerciseMetadata((previous) => {
              const next = new Map(previous);
              const existing = next.get(ruleExercise.id);
              if (existing) {
                next.set(ruleExercise.id, { ...existing, progression });
              }

              return next;
            })
          }
          onClose={() => setRuleExerciseId(null)}
        />
      ) : null}
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
