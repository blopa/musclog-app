import { differenceInMinutes } from 'date-fns';
import { FormFooter } from 'platework/src/components/FormFooter';
import { OptionsMultiSelector } from 'platework/src/components/OptionsMultiSelector/OptionsMultiSelector';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import Exercise from '@/database/models/Exercise';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import { useTheme } from '@/hooks/useTheme';
import { formatWorkoutDuration } from '@/utils/workout';
import { getWorkoutIcon } from '@/utils/workoutHistory';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

const DATE_TIME_FIELD_CLASS = 'grow basis-[240px]';

function SectionDivider() {
  return <View className="h-px bg-border-default" />;
}

type EditWorkoutMetadataModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (data: {
    startedAt: number;
    completedAt: number;
    reorderedExercises?: { id: string; groupId?: string }[];
  }) => Promise<void> | void;
  initialStartedAt: number;
  initialCompletedAt: number;
  workoutLogId?: string;
  logExercises?: WorkoutLogExercise[];
  exercises?: Exercise[];
};

export default function EditWorkoutMetadataModal({
  visible,
  onClose,
  onSave,
  initialStartedAt,
  initialCompletedAt,
  workoutLogId,
  logExercises,
  exercises,
}: EditWorkoutMetadataModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const [startedAt, setStartedAt] = useKeyedState<Date>(
    () => new Date(initialStartedAt),
    [visible, initialStartedAt]
  );
  const [completedAt, setCompletedAt] = useKeyedState<Date>(
    () => new Date(initialCompletedAt),
    [visible, initialCompletedAt]
  );
  const [isSaving, setIsSaving] = useState(false);

  const hasExercises = workoutLogId && logExercises && logExercises.length > 0 && exercises;
  const loggedExerciseOptions = useMemo<SelectorOption<string>[]>(() => {
    if (!visible || !hasExercises) {
      return [];
    }

    const exerciseMap = new Map<string, Exercise>();
    exercises!.forEach((ex) => exerciseMap.set(ex.id, ex));

    return logExercises!.map((le) => {
      const exercise = exerciseMap.get(le.exerciseId);
      const iconData = getWorkoutIcon(theme, exercise?.name ?? '');

      return {
        id: le.id,
        label: exercise?.name ?? '',
        description: '',
        icon: iconData.icon,
        iconColor: iconData.iconBgColor,
        iconBgColor: iconData.iconBgOpacity,
        groupId: le.groupId,
      };
    });
  }, [visible, logExercises, exercises, theme, hasExercises]);

  const [exerciseOptions, setExerciseOptions] = useKeyedState<SelectorOption<string>[]>(
    () => loggedExerciseOptions,
    [loggedExerciseOptions]
  );

  const [pickerConfig, setPickerConfig] = useKeyedState<{
    type: 'date' | 'time';
    target: 'started' | 'completed';
    visible: boolean;
  }>(
    (previous) => {
      if (previous === undefined) {
        return { type: 'date', target: 'started', visible: false };
      }

      if (visible) {
        return previous.value;
      }

      return { ...previous.value, visible: false };
    },
    [visible]
  );

  const isInvalidRange = completedAt.getTime() < startedAt.getTime();
  const totalMinutes = Math.max(0, differenceInMinutes(completedAt, startedAt));
  const durationDisplay = formatWorkoutDuration(totalMinutes);

  const handleDateSelect = (date: Date) => {
    const isStarted = pickerConfig.target === 'started';
    const current = isStarted ? startedAt : completedAt;

    const newDate = new Date(current);
    newDate.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());

    if (isStarted) {
      setStartedAt(newDate);
    } else {
      setCompletedAt(newDate);
    }

    setPickerConfig((prev) => ({ ...prev, visible: false }));
  };

  const handleTimeSelect = (time: Date) => {
    const isStarted = pickerConfig.target === 'started';
    const current = isStarted ? startedAt : completedAt;

    const newTime = new Date(current);
    newTime.setHours(time.getHours(), time.getMinutes());

    if (isStarted) {
      setStartedAt(newTime);
    } else {
      setCompletedAt(newTime);
    }

    setPickerConfig((prev) => ({ ...prev, visible: false }));
  };

  const handleSave = async () => {
    if (isInvalidRange) {
      return;
    }

    setIsSaving(true);
    try {
      const reorderedExercises =
        hasExercises && exerciseOptions.length > 0
          ? exerciseOptions.map((opt) => ({
              id: opt.id as string,
              groupId: opt.groupId ?? '',
            }))
          : undefined;

      await onSave({
        startedAt: startedAt.getTime(),
        completedAt: completedAt.getTime(),
        reorderedExercises,
      });
      onClose();
    } catch (error) {
      console.error('Failed to save workout metadata:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const footer = (
    <FormFooter
      label={t('workoutDetail.saveDetails')}
      onPress={handleSave}
      loading={isSaving}
      disabled={isSaving || isInvalidRange}
    />
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('workoutDetail.editTimeTitle')}
      footer={footer}
    >
      <ScrollView className="flex-1">
        <View className="gap-6 p-4">
          <SkinBox
            className="items-center justify-center rounded-card p-6"
            style={{ backgroundColor: theme.colors.background.tint }}
          >
            <Text className="text-xs font-semibold text-text-tertiary">
              {t('workoutDetail.totalTime')}
            </Text>
            <View className="mt-1 flex-row items-baseline gap-1">
              <Text className="text-4xl font-bold text-text-primary">{durationDisplay.value}</Text>
              {durationDisplay.suffix ? (
                <Text className="text-lg font-semibold text-text-secondary">
                  {durationDisplay.suffix}
                </Text>
              ) : null}
            </View>
          </SkinBox>

          <View className="gap-6">
            <View className="flex-row flex-wrap gap-4">
              <DatePickerInput
                className={DATE_TIME_FIELD_CLASS}
                label={t('workoutDetail.startDate')}
                selectedDate={startedAt}
                onPress={() => setPickerConfig({ type: 'date', target: 'started', visible: true })}
                variant="default"
              />
              <TimePickerInput
                className={DATE_TIME_FIELD_CLASS}
                label={t('workoutDetail.startTime')}
                selectedTime={startedAt}
                onPress={() => setPickerConfig({ type: 'time', target: 'started', visible: true })}
                variant="default"
              />
            </View>

            <View className="flex-row flex-wrap gap-4">
              <DatePickerInput
                className={DATE_TIME_FIELD_CLASS}
                label={t('workoutDetail.endDate')}
                selectedDate={completedAt}
                onPress={() =>
                  setPickerConfig({ type: 'date', target: 'completed', visible: true })
                }
                variant="default"
              />
              <TimePickerInput
                className={DATE_TIME_FIELD_CLASS}
                label={t('workoutDetail.endTime')}
                selectedTime={completedAt}
                onPress={() =>
                  setPickerConfig({ type: 'time', target: 'completed', visible: true })
                }
                variant="default"
              />
            </View>
          </View>

          {hasExercises && exerciseOptions.length > 0 ? (
            <>
              <SectionDivider />
              <View>
                <Text className="mb-4 text-xs font-semibold text-text-tertiary">
                  {t('workoutDetail.reorderTitle')}
                </Text>
                <OptionsMultiSelector
                  title={t('workoutDetail.exercisesCount', { count: exerciseOptions.length })}
                  options={exerciseOptions}
                  onChange={() => {}}
                  onOrderChange={setExerciseOptions}
                  isEditable={true}
                  hasGroups={true}
                  hideCheckboxes={true}
                  disablePressAnimation={true}
                />
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      <DatePickerModal
        visible={pickerConfig.visible ? pickerConfig.type === 'date' : false}
        onClose={() => setPickerConfig((prev) => ({ ...prev, visible: false }))}
        selectedDate={pickerConfig.target === 'started' ? startedAt : completedAt}
        onDateSelect={handleDateSelect}
      />

      <TimePickerModal
        visible={pickerConfig.visible ? pickerConfig.type === 'time' : false}
        onClose={() => setPickerConfig((prev) => ({ ...prev, visible: false }))}
        selectedTime={pickerConfig.target === 'started' ? startedAt : completedAt}
        onTimeSelect={handleTimeSelect}
        title={
          pickerConfig.target === 'started'
            ? t('workoutDetail.startTime')
            : t('workoutDetail.endTime')
        }
      />
    </FullScreenModal>
  );
}
