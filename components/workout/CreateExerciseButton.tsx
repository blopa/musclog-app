import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/theme/Button';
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
    <Button
      variant="dashed"
      size="sm"
      width="full"
      icon={Plus}
      label={t('workouts.addExercise.createNamed', { name })}
      onPress={() => onPress(name)}
    />
  );
}
