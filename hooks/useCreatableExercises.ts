import { useMemo } from 'react';

import type Exercise from '@/database/models/Exercise';
import { useSubModalState } from '@/hooks/useSubModalVisibility';

type CreatedExercise = { exercise: Exercise; query: string };

export function useCreatableExercises(
  listed: Exercise[],
  pickerVisible: boolean,
  searchQuery: string
) {
  const [newName, setNewName] = useSubModalState<string | null>(pickerVisible, null);
  const [created, setCreatedState] = useSubModalState<CreatedExercise | null>(pickerVisible, null);
  const exercises = useMemo(
    () =>
      created &&
      created.query === searchQuery &&
      !listed.some((exercise) => exercise.id === created.exercise.id)
        ? [created.exercise, ...listed]
        : listed,
    [created, listed, searchQuery]
  );
  const setCreated = (exercise: Exercise) => setCreatedState({ exercise, query: searchQuery });

  return { exercises, newName, setNewName, setCreated };
}
