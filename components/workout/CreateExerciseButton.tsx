import { ListAddButton } from 'platework/src/components/ListAddButton';
import { useTranslation } from 'react-i18next';

import type Exercise from '@/database/models/Exercise';

export function CreateExerciseButton({
  query,
  exercises,
  onPress,
}: {
  query: string;
  exercises: Pick<Exercise, 'name'>[];
  onPress: (name: string) => void;
}) {
  const { t } = useTranslation();
  const name = query.trim();
  if (!name || exercises.some((exercise) => exercise.name?.toLowerCase() === name.toLowerCase())) {
    return null;
  }

  return (
    <ListAddButton
      label={t('workouts.addExercise.createNamed', { name })}
      onPress={() => onPress(name)}
    />
  );
}
