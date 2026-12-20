import structuralExercises from '@/data/exercisesData.json';
import englishExerciseCopy from '@/data/exercisesEnUS.json';
import englishExerciseLabels from '@/lang/locales/en-us/exercises.json';

import type { WorkoutBuilderCatalogueItem } from './contract';

// Import only the shipping structural data and the English copy. The marketing route must not
// initialize the app's database (or the full app translation loader) to search the catalogue.
const copyBySlug = new Map(englishExerciseCopy.map((entry) => [entry.exerciseSlug, entry]));

const entries = structuralExercises.flatMap((entry) => {
  const slug = entry.__freeExerciseDbId;
  const copy = copyBySlug.get(slug);
  if (!copy) {
    return [];
  }

  return [
    {
      slug,
      name: copy.name,
      description: copy.description,
      muscleGroup: entry.muscleGroup,
      equipment: entry.equipmentType,
      mechanic: entry.mechanicType,
      loadMultiplier: entry.loadMultiplier,
      index: entry.exerciseIndex,
      targetMuscles: entry.targetMuscles,
      secondaryMuscles: entry.secondaryMuscles ?? [],
    },
  ];
});

const bySlug = new Map(entries.map((entry) => [entry.slug, entry]));

const pickerCatalogue: readonly WorkoutBuilderCatalogueItem[] = entries
  .map(({ slug, name, muscleGroup, equipment }) => ({
    slug,
    name,
    muscleGroups: [muscleGroup],
    equipment,
  }))
  .sort((left, right) => left.name.localeCompare(right.name, 'en'));

const muscleNamesByGroup: Record<string, readonly string[]> = {
  chest: ['pectoralis_major', 'serratus_anterior'],
  back: [
    'lats',
    'rhomboids',
    'traps',
    'upper_traps',
    'lower_traps',
    'erector_spinae',
    'teres_major',
    'quadratus_lumborum',
  ],
  shoulders: ['anterior_deltoid', 'lateral_deltoid', 'posterior_deltoid', 'shoulders'],
  arms: ['biceps', 'brachialis', 'triceps', 'forearms'],
  core: ['rectus_abdominis', 'transverse_abdominis', 'external_obliques', 'internal_obliques'],
  legs: [
    'quadriceps',
    'hamstrings',
    'glutes',
    'gluteus_medius',
    'gluteus_minimus',
    'calves',
    'adductors',
    'abductors',
    'hip_flexors',
  ],
};

const muscleGroupByName = new Map(
  Object.entries(muscleNamesByGroup).flatMap(([group, names]) =>
    names.map((name): [string, string] => [name, group])
  )
);

const muscleLabels: Record<string, unknown> = englishExerciseLabels.exercises.muscleGroups;

export function getWorkoutBuilderCatalogue(): readonly WorkoutBuilderCatalogueItem[] {
  return pickerCatalogue;
}

export function getWorkoutBuilderExercise(slug: string) {
  return bySlug.get(slug);
}

export function getWorkoutBuilderMuscle(name: string) {
  const group = muscleGroupByName.get(name);
  if (!group) {
    throw new Error(`The exercise catalogue is missing a muscle definition for ${name}.`);
  }

  const label = muscleLabels[name];
  return { group, displayName: typeof label === 'string' ? label : name };
}
