import { ChevronDown, Dumbbell, Flame, PlusCircle, Repeat2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Switch, Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';
import { Button } from '@/components/theme/Button';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { TextInput } from '@/components/theme/TextInput';
import {
  ProgressionRuleRow,
  ProgressionRuleSheet,
} from '@/components/workout/ProgressionRuleEditor';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { type AddExerciseData } from '@/hooks/useWorkoutForm';
import { getDecimalSeparator, parseLocalizedDecimalString } from '@/utils/localizedDecimalInput';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import { displayToKg } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import { ExercisePickerBrowse } from './exercisePicker/ExercisePickerBrowse';
import { ExercisePickerCreate } from './exercisePicker/ExercisePickerCreate';
import { useExercisePicker } from './exercisePicker/useExercisePicker';
import { FullScreenModal } from './FullScreenModal';

type ExerciseId = string;
type SetType = 'normal' | 'warmup' | 'failure' | 'drop_set' | 'myo_rep';

const SET_TYPE_VALUES: SetType[] = ['normal', 'warmup', 'failure', 'drop_set', 'myo_rep'];

type AddExerciseModalProps = {
  visible: boolean;
  onClose: () => void;
  onAddExercise?: (data: AddExerciseData) => void;
};

export function AddExerciseModal({ visible, onClose, onAddExercise }: AddExerciseModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const { unitsFor } = useExerciseUserSettings();
  const decimalSeparator = useMemo(
    () => getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    [i18n.resolvedLanguage, i18n.language]
  );
  const parseWeightString = useCallback(
    (s: string) => parseLocalizedDecimalString(s, decimalSeparator, 1),
    [decimalSeparator]
  );
  const weightUnitKey = getWeightUnitI18nKey(units);
  const [isBodyweight, setIsBodyweight] = useState(false);
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [weight, setWeight] = useState('60');
  const [restTime, setRestTime] = useState('60');
  const [setType, setSetType] = useKeyedState<SetType>(
    (previous) => (previous === undefined || visible ? 'normal' : previous.value),
    [visible]
  );
  const [isSetTypePickerVisible, setIsSetTypePickerVisible] = useKeyedState<boolean>(
    (previous) => (previous === undefined || visible ? false : previous.value),
    [visible]
  );
  const [notes, setNotes] = useKeyedState<string>(
    (previous) => (previous === undefined || visible ? '' : previous.value),
    [visible]
  );
  const [progression, setProgression] = useKeyedState<ProgressionRule | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible]
  );
  const [isRuleSheetVisible, setIsRuleSheetVisible] = useState(false);

  const picker = useExercisePicker({ visible });

  const [selectedExerciseId, setSelectedExerciseId] = useKeyedState<ExerciseId | null>(
    (previous) => {
      if (previous === undefined) {
        return null;
      }

      if (visible && !previous.deps[0]) {
        return null;
      }

      const currentGroupExercises = picker.grouped[picker.activeMuscle];
      const current = previous.value;
      if (currentGroupExercises.length > 0 && current) {
        return currentGroupExercises.some((ex) => ex.id === current) ? current : null;
      }

      if (currentGroupExercises.length === 0) {
        return null;
      }

      return current;
    },
    [visible, picker.activeMuscle, picker.grouped]
  );

  const handleSelectExercise = useCallback(
    (id: ExerciseId) => {
      setSelectedExerciseId(id);
    },
    [setSelectedExerciseId]
  );

  const handleChangeExercise = useCallback(() => {
    setSelectedExerciseId(null);
  }, [setSelectedExerciseId]);

  const selectedExercise = useMemo(() => {
    if (!selectedExerciseId) {
      return null;
    }

    const allExercises = Object.values(picker.grouped).flat();
    return allExercises.find((ex) => ex.id === selectedExerciseId) || null;
  }, [selectedExerciseId, picker.grouped]);

  const setTypeOptions = useMemo(
    () =>
      SET_TYPE_VALUES.map((value) => {
        // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
        switch (value) {
          case 'warmup':
            return {
              value,
              label: t('workouts.addExercise.setType.warmup'),
              icon: Flame,
              iconColor: theme.colors.status.purple,
              iconBgColor: theme.colors.status.purple20,
            };
          // TODO: implement these
          // case 'failure':
          //   return {
          //     value,
          //     label: t('workouts.addExercise.setType.failure'),
          //     icon: TriangleAlert,
          //     iconColor: theme.colors.rose.brand,
          //     iconBgColor: theme.colors.rose.brand10,
          //   };
          // case 'myo_rep':
          //   return {
          //     value,
          //     label: t('workouts.addExercise.setType.myo_rep'),
          //     icon: Repeat2,
          //     iconColor: theme.colors.text.primary,
          //     iconBgColor: theme.colors.text.primary20,
          //   };
          case 'drop_set':
            return {
              value,
              label: t('workouts.addExercise.setType.drop_set'),
              icon: Repeat2,
              iconColor: theme.colors.accent.primary,
              iconBgColor: theme.colors.accent.primary10,
            };
          case 'normal':
          default:
            return {
              value,
              label: t('workouts.addExercise.setType.normal'),
              icon: Dumbbell,
              iconColor: theme.colors.accent.primary,
              iconBgColor: theme.colors.accent.primary10,
            };
        }
      }),
    [
      t,
      theme.colors.accent.primary,
      theme.colors.accent.primary10,
      theme.colors.status.purple,
      theme.colors.status.purple20,
    ]
  );

  const setTypeMenuItems = useMemo<BottomPopUpMenuItem[]>(
    () =>
      setTypeOptions.map((option) => ({
        icon: option.icon,
        title: option.label,
        onPress: () => setSetType(option.value),
      })),
    [setSetType, setTypeOptions]
  );

  const selectedSetTypeLabel =
    setTypeOptions.find((option) => option.value === setType)?.label ??
    t('workouts.addExercise.setType.label');

  const handleAdd = () => {
    if (!selectedExerciseId) {
      return;
    }

    onAddExercise?.({
      exerciseId: selectedExerciseId,
      sets: parseInt(sets, 10),
      reps: parseInt(reps, 10),
      weight: parseWeightString(weight),
      isBodyweight,
      restTimeAfter: parseInt(restTime, 10) || 60,
      setType,
      notes: notes.trim() || undefined,
      progression,
    });
    onClose();
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('workouts.addExercise.title')}
      scrollable={true}
      footer={
        <Button
          label={t('workouts.addExercise.addToWorkout')}
          variant="gradientCta"
          size="md"
          width="full"
          icon={PlusCircle}
          onPress={handleAdd}
          disabled={!selectedExerciseId || picker.isLoading}
        />
      }
    >
      <View className="flex-1 px-4 py-6">
        {selectedExercise ? (
          <View className="mb-6">
            <SelectedExerciseCard
              exerciseName={selectedExercise.label}
              exerciseCategory={selectedExercise.category}
              exerciseType={
                selectedExercise.type.charAt(0).toUpperCase() + selectedExercise.type.slice(1)
              }
              onChange={handleChangeExercise}
            />
          </View>
        ) : (
          <ExercisePickerBrowse
            picker={picker}
            selectedId={selectedExerciseId ?? undefined}
            onSelect={handleSelectExercise}
            tabsHeading={t('workouts.addExercise.targetMuscle')}
          />
        )}

        <View
          className="rounded-card border bg-bg-card p-5"
          style={{ borderColor: theme.colors.background.ink5 }}
        >
          <View className="mb-6 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <Text
              className="min-w-0 shrink"
              style={{
                fontSize: theme.typography.fontSize.lg,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.primary,
              }}
            >
              {t('workouts.addExercise.createSet')}
            </Text>
            <View className="shrink-0 flex-row items-center gap-2">
              <Text
                style={{
                  fontSize: theme.typography.fontSize.xs,
                  fontWeight: theme.typography.fontWeight.medium,
                  color: theme.colors.text.secondary,
                }}
              >
                {t('workouts.addExercise.bodyweight')}
              </Text>
              <Switch
                value={isBodyweight}
                onValueChange={setIsBodyweight}
                trackColor={{
                  false: theme.colors.background.hairline,
                  true: theme.colors.accent.primary,
                }}
                thumbColor={theme.colors.text.primary}
              />
            </View>
          </View>

          <View className="gap-6">
            <View className="mb-4">
              <StepperInlineInput
                label={t('workouts.addExercise.sets')}
                value={parseInt(sets, 10) || 0}
                unit=""
                maxFractionDigits={0}
                onIncrement={() => setSets((prev) => (parseInt(prev, 10) + 1).toString())}
                onDecrement={() =>
                  setSets((prev) => Math.max(1, parseInt(prev, 10) - 1).toString())
                }
                onChangeValue={(num) => setSets(Math.max(1, Math.round(num)).toString())}
              />
            </View>
            <View className="mb-4">
              <StepperInlineInput
                label={t('workouts.addExercise.reps')}
                value={parseInt(reps, 10) || 0}
                unit=""
                maxFractionDigits={0}
                onIncrement={() => setReps((prev) => (parseInt(prev, 10) + 1).toString())}
                onDecrement={() =>
                  setReps((prev) => Math.max(1, parseInt(prev, 10) - 1).toString())
                }
                onChangeValue={(num) => setReps(Math.max(1, Math.round(num)).toString())}
              />
            </View>

            <View className="mb-4">
              <StepperInlineInput
                label={t('workouts.addExercise.weight')}
                value={parseWeightString(weight)}
                unit={t(weightUnitKey)}
                maxFractionDigits={1}
                onIncrement={() =>
                  setWeight((prev) => String(Math.round((parseWeightString(prev) + 2.5) * 10) / 10))
                }
                onDecrement={() =>
                  setWeight((prev) => String(Math.round((parseWeightString(prev) - 2.5) * 10) / 10))
                }
                onChangeValue={(num) => setWeight(String(Math.round(num * 10) / 10))}
              />
            </View>
            <View
              style={{
                height: theme.spacing.gap['1'],
                backgroundColor: theme.colors.background.ink5,
                marginVertical: theme.spacing.gap.sm,
              }}
            />
            <View className="mb-4">
              <StepperInlineInput
                label={t('workouts.addExercise.restTime')}
                value={parseInt(restTime, 10) || 0}
                unit={t('workouts.addExercise.seconds')}
                maxFractionDigits={0}
                onIncrement={() => setRestTime((prev) => (parseInt(prev, 10) + 5).toString())}
                onDecrement={() =>
                  setRestTime((prev) => Math.max(0, parseInt(prev, 10) - 5).toString())
                }
                onChangeValue={(num) => setRestTime(Math.max(0, Math.round(num)).toString())}
              />
            </View>
            <View
              style={{
                height: theme.spacing.gap['1'],
                backgroundColor: theme.colors.background.ink5,
                marginVertical: theme.spacing.gap.sm,
              }}
            />
            <View className="mb-4">
              <Text
                style={{
                  fontSize: theme.typography.fontSize.base,
                  fontWeight: theme.typography.fontWeight.medium,
                  color: theme.colors.text.primary,
                  marginBottom: theme.spacing.padding.sm,
                }}
              >
                {t('workouts.addExercise.setType.label')}
              </Text>
              <Pressable
                onPress={() => setIsSetTypePickerVisible(true)}
                className="overflow-hidden rounded-control border border-border-default bg-bg-tint active:opacity-70"
              >
                <View className="flex-row items-center justify-between px-4 py-3">
                  <Text
                    className="min-w-0 flex-1 text-base font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    {selectedSetTypeLabel}
                  </Text>
                  <View className="shrink-0 justify-center pl-2">
                    <ChevronDown size={theme.iconSize.md} color={theme.colors.text.secondary} />
                  </View>
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        <BottomPopUpMenu
          visible={isSetTypePickerVisible}
          onClose={() => setIsSetTypePickerVisible(false)}
          title={t('workouts.addExercise.setType.label')}
          items={setTypeMenuItems}
        />

        <View className="mt-6">
          <ProgressionRuleRow value={progression} onPress={() => setIsRuleSheetVisible(true)} />
        </View>
        {isRuleSheetVisible ? (
          <ProgressionRuleSheet
            exerciseName={selectedExercise?.label}
            value={progression}
            onChange={setProgression}
            units={unitsFor(selectedExerciseId ?? undefined)}
            plannedWeightKg={displayToKg(parseWeightString(weight), units)}
            onClose={() => setIsRuleSheetVisible(false)}
          />
        ) : null}

        <View className="mt-6">
          <TextInput
            label={t('workouts.addExercise.notes')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('workouts.addExercise.notesPlaceholder')}
            multiline
            numberOfLines={3}
          />
        </View>
      </View>

      <ExercisePickerCreate
        picker={picker}
        onCreated={(exercise) => setSelectedExerciseId(exercise.id)}
      />
    </FullScreenModal>
  );
}
