import structuralExercises from '@/data/exercisesData.json';
import englishExerciseCopy from '@/data/exercisesEnUS.json';
import { MUSCLE_SEED_DATA } from '@/data/muscleSeed';
import type { EquipmentType, MuscleGroup } from '@/database/models/Exercise';
import englishExerciseLabels from '@/lang/locales/en-us/exercises.json';

export interface WorkoutBuilderCatalogueItem {
  slug: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: EquipmentType;
  searchText: string;
}

const normalizeSearchText = (value: string) => value.replace(/[_-]+/g, ' ').toLowerCase();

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
      muscleGroup: entry.muscleGroup as MuscleGroup,
      equipment: entry.equipmentType as EquipmentType,
      searchText: normalizeSearchText(
        [copy.name, entry.equipmentType, entry.muscleGroup].join(' ')
      ),
      mechanic: entry.mechanicType,
      loadMultiplier: entry.loadMultiplier,
      index: entry.exerciseIndex,
      targetMuscles: entry.targetMuscles,
      secondaryMuscles: entry.secondaryMuscles ?? [],
    },
  ];
});

const bySlug = new Map(entries.map((entry) => [entry.slug, entry]));

const pickerCatalogue: readonly WorkoutBuilderCatalogueItem[] = [...entries].sort((left, right) =>
  left.name.localeCompare(right.name, 'en')
);

const muscleGroupByName = new Map(
  MUSCLE_SEED_DATA.map(({ name, muscleGroup }) => [name, muscleGroup])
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
