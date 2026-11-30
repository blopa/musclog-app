import exercisesData from '@/data/exercisesData.json';
import type { EquipmentType, MechanicType, MuscleGroup } from '@/database/models/Exercise';
import i18n, { EN_US, EXERCISES_JSON } from '@/lang/lang';
import { type BundledText, type StoredBundledText, swapBundledText } from '@/utils/bundledText';

export interface ExerciseCatalogueCopy {
  exerciseSlug: string;
  name: string;
  description: string;
}

export interface ExerciseCatalogueEntry {
  exerciseIndex: number;
  exerciseSlug: string;
  name: string;
  description: string;
  muscleGroup: MuscleGroup;
  equipmentType: EquipmentType;
  mechanicType: MechanicType;
  targetMuscles: string[];
  secondaryMuscles?: string[];
  loadMultiplier: number;
}

interface StructuralExerciseEntry {
  exerciseIndex: number;
  muscleGroup: MuscleGroup;
  equipmentType: EquipmentType;
  mechanicType: MechanicType;
  targetMuscles: string[];
  secondaryMuscles?: string[];
  loadMultiplier: number;
  __freeExerciseDbId: string;
}

export type ExerciseCopyLocale = keyof typeof EXERCISES_JSON;

const structuralCatalogue = exercisesData as StructuralExerciseEntry[];

function copyMap(locale: ExerciseCopyLocale): Map<string, ExerciseCatalogueCopy> {
  return new Map(
    (EXERCISES_JSON[locale] as ExerciseCatalogueCopy[]).map((copy) => [copy.exerciseSlug, copy])
  );
}

export function resolveExerciseCopyLocale(locale: string | undefined): ExerciseCopyLocale {
  if (locale && locale in EXERCISES_JSON) {
    return locale as ExerciseCopyLocale;
  }

  return EN_US;
}

export function getExerciseCatalogue(
  requestedLocale: string | undefined = i18n.resolvedLanguage ?? i18n.language
): ExerciseCatalogueEntry[] {
  const locale = resolveExerciseCopyLocale(requestedLocale);
  const localizedCopies = copyMap(locale);
  const englishCopies = locale === EN_US ? localizedCopies : copyMap(EN_US);

  return structuralCatalogue.map((data) => {
    const copy =
      localizedCopies.get(data.__freeExerciseDbId) ?? englishCopies.get(data.__freeExerciseDbId);
    if (!copy) {
      throw new Error(`Exercise copy is missing for slug "${data.__freeExerciseDbId}"`);
    }

    return {
      exerciseIndex: data.exerciseIndex,
      exerciseSlug: data.__freeExerciseDbId,
      name: copy.name,
      description: copy.description,
      muscleGroup: data.muscleGroup,
      equipmentType: data.equipmentType,
      mechanicType: data.mechanicType,
      targetMuscles: data.targetMuscles,
      ...(data.secondaryMuscles ? { secondaryMuscles: data.secondaryMuscles } : {}),
      loadMultiplier: data.loadMultiplier,
    };
  });
}

export function getEnglishExerciseNamesBySlug(): Map<string, string> {
  return new Map(
    (EXERCISES_JSON[EN_US] as ExerciseCatalogueCopy[]).map(({ exerciseSlug, name }) => [
      exerciseSlug,
      name,
    ])
  );
}

const cachedCopies = new Map<ExerciseCopyLocale, Map<string, ExerciseCatalogueCopy>>();

function cachedCopyMap(locale: ExerciseCopyLocale): Map<string, ExerciseCatalogueCopy> {
  let copies = cachedCopies.get(locale);
  if (!copies) {
    copies = copyMap(locale);
    cachedCopies.set(locale, copies);
  }

  return copies;
}

export function getExerciseText(
  exerciseSlug: string,
  stored: StoredBundledText,
  locale: string | undefined
): BundledText {
  const english = cachedCopyMap(EN_US).get(exerciseSlug);
  if (!english) {
    return { name: stored.name, description: stored.description };
  }

  const target = cachedCopyMap(resolveExerciseCopyLocale(locale)).get(exerciseSlug) ?? english;
  const copies = (Object.keys(EXERCISES_JSON) as ExerciseCopyLocale[]).map((language) =>
    cachedCopyMap(language).get(exerciseSlug)
  );

  return swapBundledText(stored, target, copies);
}

let allLocaleNamesBySlug: Map<string, string[]> | null = null;

export function getAllLocaleExerciseNamesBySlug(): Map<string, string[]> {
  if (!allLocaleNamesBySlug) {
    const namesBySlug = new Map<string, Set<string>>();
    for (const copies of Object.values(EXERCISES_JSON) as ExerciseCatalogueCopy[][]) {
      for (const { exerciseSlug, name } of copies) {
        const names = namesBySlug.get(exerciseSlug) ?? new Set<string>();
        names.add(name);
        namesBySlug.set(exerciseSlug, names);
      }
    }

    allLocaleNamesBySlug = new Map([...namesBySlug].map(([slug, names]) => [slug, [...names]]));
  }

  return allLocaleNamesBySlug;
}
