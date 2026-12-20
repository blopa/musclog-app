import type { MuscleGroup } from '@/database/models/Exercise';

const MUSCLE_SEED_ENTRIES: readonly (readonly [string, MuscleGroup])[] = [
  ['pectoralis_major', 'chest'],
  ['serratus_anterior', 'chest'],
  ['lats', 'back'],
  ['rhomboids', 'back'],
  ['traps', 'back'],
  ['upper_traps', 'back'],
  ['lower_traps', 'back'],
  ['erector_spinae', 'back'],
  ['teres_major', 'back'],
  ['quadratus_lumborum', 'back'],
  ['anterior_deltoid', 'shoulders'],
  ['lateral_deltoid', 'shoulders'],
  ['posterior_deltoid', 'shoulders'],
  ['shoulders', 'shoulders'],
  ['biceps', 'arms'],
  ['brachialis', 'arms'],
  ['triceps', 'arms'],
  ['forearms', 'arms'],
  ['rectus_abdominis', 'core'],
  ['transverse_abdominis', 'core'],
  ['external_obliques', 'core'],
  ['internal_obliques', 'core'],
  ['quadriceps', 'legs'],
  ['hamstrings', 'legs'],
  ['glutes', 'legs'],
  ['gluteus_medius', 'legs'],
  ['gluteus_minimus', 'legs'],
  ['calves', 'legs'],
  ['adductors', 'legs'],
  ['abductors', 'legs'],
  ['hip_flexors', 'legs'],
];

export const MUSCLE_SEED_DATA: {
  name: string;
  muscleGroup: MuscleGroup;
  displayNameKey: string;
}[] = MUSCLE_SEED_ENTRIES.map(([name, muscleGroup]) => ({
  name,
  muscleGroup,
  displayNameKey: `exercises.muscleGroups.${name}`,
}));
