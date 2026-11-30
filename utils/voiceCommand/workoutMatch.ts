import { normalizeExerciseText, stemToken, tokenizeExerciseText } from '@/utils/exerciseSearch';
import { numberWordValue, toAsciiDigits } from '@/utils/voiceCommand/spokenNumbers';
import { GENERIC_WORKOUT_WORDS } from '@/utils/voiceCommand/workoutWords';

export type MatchableWorkout = {
  templateId: string;
  name: string;
  plans: readonly { planId: string; planName: string }[];
};

export type WorkoutChoice = {
  templateId: string;
  name: string;
  planId?: string;
  planName?: string;
};

export function namesNoWorkout(transcript: string): boolean {
  return tokenizeExerciseText(transcript).every((word) => GENERIC_WORKOUT_WORDS.has(word));
}

export function toWorkoutChoice({ templateId, name, plans }: MatchableWorkout): WorkoutChoice {
  return plans.length === 1 ? { templateId, name, ...plans[0] } : { templateId, name };
}

type Match = { choice: WorkoutChoice; length: number };

function longest(matches: Match[]): Match[] {
  const length = Math.max(0, ...matches.map((match) => match.length));

  return matches.filter((match) => match.length === length);
}

function workoutTokens(text: string): string[] {
  return normalizeExerciseText(toAsciiDigits(text)).split(' ').filter(Boolean);
}

function matchesOf(workout: MatchableWorkout, said: readonly string[]): Match[] {
  const name = workoutTokens(workout.name).map(stemToken);
  const match = (words: string[], choice: WorkoutChoice): Match[] => {
    const named =
      words.every((word, index) => {
        if (word.length === 1 || /^\d+$/.test(word)) {
          return (
            index > 0 &&
            said.some((spoken, position) => {
              const sameWord =
                stemToken(spoken) === word ||
                (/^\d+$/.test(word) && numberWordValue(spoken) === Number(word));

              return sameWord && position > 0 && stemToken(said[position - 1]) === words[index - 1];
            })
          );
        }

        return said.some((spoken) => stemToken(spoken) === word);
      }) &&
      words.some(
        (word, index) => !GENERIC_WORKOUT_WORDS.has(word) || (index > 0 && word.length === 1)
      );

    return named ? [{ choice, length: new Set(words).size }] : [];
  };

  if (name.length === 0) {
    return [];
  }

  const { templateId } = workout;
  const throughPlans = workout.plans.flatMap((plan) =>
    match([...workoutTokens(plan.planName).map(stemToken), ...name], {
      templateId,
      name: workout.name,
      ...plan,
    })
  );

  return throughPlans.length > 0 ? longest(throughPlans) : match(name, toWorkoutChoice(workout));
}

export function matchWorkoutsBySpeech(
  workouts: readonly MatchableWorkout[],
  transcript: string
): WorkoutChoice[] {
  const said = workoutTokens(transcript);

  return longest(workouts.flatMap((workout) => matchesOf(workout, said))).map(
    (match) => match.choice
  );
}
