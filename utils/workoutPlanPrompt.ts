import type { GymSnapshot } from './gym';
import { prompts, promptText } from './promptText';

interface PromptExercise {
  id: string;
  name?: string | null;
}

export function buildWorkoutPlanExerciseSection({
  exercises,
  dislikedNames = [],
  gym,
}: {
  exercises: readonly PromptExercise[];
  dislikedNames?: readonly string[];
  gym?: (Pick<GymSnapshot, 'equipment'> & { name?: string }) | null;
}): string[] {
  const list = JSON.stringify(
    exercises.map((exercise) => ({ id: exercise.id, name: exercise.name ?? '' })),
    null,
    2
  );

  const { exerciseSection } = prompts.workouts;

  return [
    exerciseSection.useList,
    ...(gym && gym.equipment.length > 0
      ? [
          promptText(exerciseSection.gym, {
            gym: gym.name ? `"${gym.name}"` : exerciseSection.unnamedGym,
            equipment: gym.equipment.join(', '),
          }),
        ]
      : []),
    ...(dislikedNames.length > 0
      ? [promptText(exerciseSection.disliked, { dislikedNames: dislikedNames.join(', ') })]
      : []),
    exerciseSection.listHeading,
    '```json',
    list,
    '```',
  ];
}
