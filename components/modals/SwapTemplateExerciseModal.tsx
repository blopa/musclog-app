import { FormFooter } from 'platework/src/components/FormFooter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { exercisePickerModalProps } from './exercisePicker/exercisePickerModalProps';
import { useExercisePicker } from './exercisePicker/useExercisePicker';
import { FullScreenModal } from './FullScreenModal';

type Props = {
  visible: boolean;
  onClose: () => void;
  currentExerciseId: string;
  onSwap: (exerciseId: string) => void;
};

export function SwapTemplateExerciseModal({ visible, onClose, currentExerciseId, onSwap }: Props) {
  const { t } = useTranslation();
  const picker = useExercisePicker({ visible });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleSwap = () => {
    if (!selectedId) {
      return;
    }

    onSwap(selectedId);
    onClose();
  };

  return (
    <FullScreenModal
      footer={
        <FormFooter
          disabled={!selectedId || selectedId === currentExerciseId}
          label={t('createWorkout.editExercise.swap')}
          onPress={handleSwap}
        />
      }
      onClose={onClose}
      title={t('createWorkout.editExercise.swap')}
      visible={visible}
      {...exercisePickerModalProps({
        picker,
        onSelect: setSelectedId,
        selectedId: selectedId ?? currentExerciseId,
        tabsHeading: t('workouts.addExercise.targetMuscle'),
        intro: (
          <Text className="text-sm text-text-secondary">
            {t('createWorkout.editExercise.swapHint')}
          </Text>
        ),
        onCreated: (exercise) => setSelectedId(exercise.id),
      })}
    />
  );
}
