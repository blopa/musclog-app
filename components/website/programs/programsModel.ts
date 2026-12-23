import { PROGRAM_SLUGS, PROGRAM_SLUGS_BY_TEMPLATE_TITLE } from '@/components/website/programRoutes';
import { getExerciseCatalogue } from '@/data/exerciseCatalogue';
import {
  getWorkoutTemplates,
  type RawWorkoutTemplateDefinition,
  type WorkoutTemplateDifficulty,
} from '@/data/workoutTemplates';
import workoutTemplatesData from '@/data/workoutTemplatesData.json';
import { PLAN_MAJOR, PLAN_SCHEMA_ID, type PlanDocument } from '@/utils/aiWorkoutPlan/contract';
import { buildOpenHttpsUrl } from '@/utils/openLink';

export interface ProgramExercise {
  exerciseSlug: string;
  name: string;
  sets: number;
  reps: number;
  minReps?: number;
  restSeconds?: number;
  notes?: string;
  supersetGroup?: string;
}

export interface ProgramDay {
  position: number;
  name: string | null;
  exercises: ProgramExercise[];
}

export interface Program {
  slug: string;
  title: string;
  description: string | null;
  difficulty: WorkoutTemplateDifficulty;
  durationMinutes: number | null;
  days: ProgramDay[];
}

const definitions = workoutTemplatesData as RawWorkoutTemplateDefinition[];

export function listPrograms(locale: string | undefined): Program[] {
  const copies = getWorkoutTemplates(locale);
  const names = new Map(
    getExerciseCatalogue(locale).map((entry) => [entry.exerciseSlug, entry.name])
  );
  const programs = new Map<string, Program>();

  definitions.forEach((definition, index) => {
    const slug = (PROGRAM_SLUGS_BY_TEMPLATE_TITLE as Record<string, string | undefined>)[
      definition.__title ?? ''
    ];
    if (!slug) {
      return;
    }

    const copy = copies[index];
    const exercises = Array.isArray(definition.exercises) ? definition.exercises : [];
    const dayNumbers = [...new Set(exercises.map((exercise) => exercise.day ?? 1))].sort(
      (a, b) => a - b
    );

    programs.set(slug, {
      slug,
      title: copy.title,
      description: copy.description ?? null,
      difficulty: definition.difficulty ?? 'beginner',
      durationMinutes: typeof definition.duration === 'number' ? definition.duration : null,
      days: dayNumbers.map((dayNumber, dayIndex) => ({
        position: dayIndex + 1,
        name: copy.dayNames?.[String(dayNumber)] ?? null,
        exercises: exercises
          .filter((exercise) => (exercise.day ?? 1) === dayNumber)
          .map((exercise) => ({
            exerciseSlug: exercise.exerciseSlug ?? '',
            name: names.get(exercise.exerciseSlug ?? '') ?? exercise.exerciseSlug ?? '',
            sets: exercise.sets ?? 3,
            reps: exercise.reps ?? 10,
            ...(exercise.minReps === undefined ? {} : { minReps: exercise.minReps }),
            ...(exercise.restTimeAfter === undefined
              ? {}
              : { restSeconds: exercise.restTimeAfter }),
            ...(exercise.notes ? { notes: exercise.notes } : {}),
            ...(exercise.supersetGroup ? { supersetGroup: exercise.supersetGroup } : {}),
          })),
      })),
    });
  });

  return PROGRAM_SLUGS.flatMap((slug) => {
    const program = programs.get(slug);
    return program ? [program] : [];
  });
}

export function getProgram(slug: string, locale: string | undefined): Program | null {
  return listPrograms(locale).find((program) => program.slug === slug) ?? null;
}

export const workoutCount = (program: Program): number => program.days.length;

export function programToPlanDocument(
  program: Program,
  dayLabel: (position: number) => string
): PlanDocument {
  return {
    schema: PLAN_SCHEMA_ID,
    version: PLAN_MAJOR,
    source: 'musclog',
    title: program.title,
    ...(program.description ? { description: program.description } : {}),
    difficulty: program.difficulty,
    workouts: program.days.map((day) => ({
      name: day.name ?? dayLabel(day.position),
      exercises: day.exercises.map((exercise) => ({
        exerciseSlug: exercise.exerciseSlug,
        sets: exercise.sets,
        reps: exercise.reps,
        ...(exercise.minReps === undefined ? {} : { minReps: exercise.minReps }),
        ...(exercise.restSeconds === undefined ? {} : { restSeconds: exercise.restSeconds }),
        ...(exercise.notes ? { notes: exercise.notes } : {}),
        ...(exercise.supersetGroup ? { supersetGroup: exercise.supersetGroup } : {}),
      })),
    })),
  };
}

export function programOpenUrl(program: Program, dayLabel: (position: number) => string): string {
  return buildOpenHttpsUrl({
    kind: 'workout',
    payload: JSON.stringify(programToPlanDocument(program, dayLabel)),
  });
}
