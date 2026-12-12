import CreateExerciseModal from '@/components/modals/CreateExerciseModal';
import type Exercise from '@/database/models/Exercise';

import type { ExercisePicker } from './useExercisePicker';

type ExercisePickerCreateProps = {
  picker: ExercisePicker;
  onCreated: (exercise: Exercise) => void;
};

export function ExercisePickerCreate({ picker, onCreated }: ExercisePickerCreateProps) {
  if (picker.newName === null) {
    return null;
  }

  return (
    <CreateExerciseModal
      visible
      initialName={picker.newName}
      onClose={() => picker.setNewName(null)}
      onCreated={(exercise) => {
        picker.setCreated(exercise);
        onCreated(exercise);
      }}
    />
  );
}
