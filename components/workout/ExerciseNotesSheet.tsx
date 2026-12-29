import { Button } from 'platework/src/components/Button';
import { TextInput } from 'platework/src/components/TextInput';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useTheme } from '@/hooks/useTheme';
import { MAX_NOTE_LENGTH } from '@/utils/noteText';

export type ExerciseNotesSaveData = {
  sessionNote: string;
  exerciseNote: string;
  alsoSaveToTemplate: boolean;
};

type ExerciseNotesSheetProps = {
  visible: boolean;
  onClose: () => void;
  exerciseName: string;
  initialSessionNote: string;
  initialExerciseNote: string;
  canSaveToTemplate: boolean;
  onSave: (data: ExerciseNotesSaveData) => Promise<void>;
};

export function ExerciseNotesSheet({
  visible,
  onClose,
  exerciseName,
  initialSessionNote,
  initialExerciseNote,
  canSaveToTemplate,
  onSave,
}: ExerciseNotesSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [sessionNote, setSessionNote] = useState(initialSessionNote);
  const [exerciseNote, setExerciseNote] = useState(initialExerciseNote);
  const [alsoSaveToTemplate, setAlsoSaveToTemplate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onSave({ sessionNote, exerciseNote, alsoSaveToTemplate });
      onClose();
    } catch {
      setError(t('workoutSession.notes.failed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('workoutSession.notes.title')}
      subtitle={exerciseName}
      footer={
        <Button
          label={t('workoutSession.notes.save')}
          onPress={handleSave}
          variant="accent"
          size="md"
          width="full"
          loading={isSaving}
          disabled={isSaving}
        />
      }
    >
      <View className="gap-5 pb-4" testID="exercise-notes-sheet">
        <View className="gap-2">
          <TextInput
            label={t('workoutSession.notes.thisWorkout')}
            value={sessionNote}
            onChangeText={(text) => setSessionNote(text.slice(0, MAX_NOTE_LENGTH))}
            placeholder={t('workoutSession.notes.thisWorkoutPlaceholder')}
            multiline
            numberOfLines={3}
            selectTextOnFocus={false}
          />
          {canSaveToTemplate ? (
            <ToggleInput
              items={[
                {
                  key: 'template',
                  label: t('workoutSession.notes.alsoTemplate'),
                  subtitle: t('workoutSession.notes.alsoTemplateHint'),
                  value: alsoSaveToTemplate,
                  onValueChange: setAlsoSaveToTemplate,
                },
              ]}
            />
          ) : null}
        </View>

        <View className="gap-2">
          <TextInput
            label={t('workoutSession.notes.always')}
            value={exerciseNote}
            onChangeText={(text) => setExerciseNote(text.slice(0, MAX_NOTE_LENGTH))}
            placeholder={t('workoutSession.notes.alwaysPlaceholder')}
            multiline
            numberOfLines={3}
            selectTextOnFocus={false}
          />
          <Text className="text-xs" style={{ color: theme.colors.text.tertiary }}>
            {t('workoutSession.notes.alwaysHint')}
          </Text>
        </View>

        {error ? (
          <Text className="text-sm" style={{ color: theme.colors.status.error }}>
            {error}
          </Text>
        ) : null}
      </View>
    </BottomPopUp>
  );
}
