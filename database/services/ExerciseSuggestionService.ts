import type Exercise from '@/database/models/Exercise';
import { ExerciseRestrictionService } from '@/database/services/ExerciseRestrictionService';
import { ExerciseService } from '@/database/services/ExerciseService';
import { GymService } from '@/database/services/GymService';
import {
  isDisliked,
  isExerciseSuggestible,
  type SubstitutionContext,
} from '@/utils/exerciseSubstitution';

export interface SuggestibleExercises {
  exercises: Exercise[];
  disliked: Exercise[];
  context: SubstitutionContext;
}

export class ExerciseSuggestionService {
  static async getContext(): Promise<SubstitutionContext> {
    const [restrictions, gym] = await Promise.all([
      ExerciseRestrictionService.listActive(),
      GymService.getActiveGym(),
    ]);
    return { restrictions, gym };
  }

  static async getSuggestibleExercises(
    all?: readonly Exercise[],
    context?: SubstitutionContext
  ): Promise<SuggestibleExercises> {
    const [exercises, ctx] = await Promise.all([
      all ? Promise.resolve(all) : ExerciseService.getAllExercises(),
      context ? Promise.resolve(context) : ExerciseSuggestionService.getContext(),
    ]);

    const suggestible = exercises.filter((exercise) => isExerciseSuggestible(exercise, ctx));
    return {
      exercises: suggestible,
      disliked: suggestible.filter((exercise) =>
        isDisliked(exercise.id, ctx.restrictions, ctx.now)
      ),
      context: ctx,
    };
  }
}
