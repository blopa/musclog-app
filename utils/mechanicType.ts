export const MECHANIC_TYPES = [
  'cardio',
  'compound',
  'isolation',
  'mobility',
  'other',
  'plyometric',
  'stretching',
  'unknown',
] as const;

export type MechanicType = (typeof MECHANIC_TYPES)[number];

const MECHANIC_TYPE_SET = new Set<string>(MECHANIC_TYPES);

export function normalizeMechanicType(value: null | string | undefined): MechanicType {
  const key = (value ?? '').trim().toLowerCase();
  return MECHANIC_TYPE_SET.has(key) ? (key as MechanicType) : 'unknown';
}
