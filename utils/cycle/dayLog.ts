import type { BleedingLevel, CycleDayLogDto, DaySymptom, SymptomSeverity } from './types';

export const BLEEDING_LEVELS: BleedingLevel[] = [
  'none',
  'spotting',
  'light',
  'medium',
  'heavy',
  'very_heavy',
];

export function isBleeding(level: BleedingLevel | null | undefined): boolean {
  return level != null && level !== 'none';
}

export function isEmptyDayLog(
  log: Pick<CycleDayLogDto, 'bleeding' | 'symptoms' | 'noSymptoms' | 'pain' | 'energy' | 'note'> &
    Pick<Partial<CycleDayLogDto>, 'observations'>
): boolean {
  return (
    log.bleeding == null &&
    log.symptoms.length === 0 &&
    !log.noSymptoms &&
    log.pain == null &&
    log.energy == null &&
    log.note.trim() === '' &&
    Object.values(log.observations ?? {}).every(
      (value) =>
        value == null ||
        value === '' ||
        (typeof value === 'object' && Object.values(value).every((v) => v == null || v === ''))
    )
  );
}

export function toggleSymptom(symptoms: DaySymptom[], key: string): DaySymptom[] {
  return symptoms.some((s) => s.key === key)
    ? symptoms.filter((s) => s.key !== key)
    : [...symptoms, { key, severity: null }];
}

export function setSymptomSeverity(
  symptoms: DaySymptom[],
  key: string,
  severity: SymptomSeverity | null
): DaySymptom[] {
  return symptoms.map((s) =>
    s.key === key ? { key, severity: s.severity === severity ? null : severity } : s
  );
}

export function withNoSymptoms(
  log: Pick<CycleDayLogDto, 'symptoms' | 'noSymptoms'>,
  noSymptoms: boolean
): Pick<CycleDayLogDto, 'symptoms' | 'noSymptoms'> {
  return noSymptoms
    ? { symptoms: [], noSymptoms: true }
    : { symptoms: log.symptoms, noSymptoms: false };
}

export const MAX_QUICK_LOG = 6;

export function parseQuickLog(raw: string | null | undefined): string[] {
  if (!raw) {
    return [];
  }

  return [
    ...new Set(
      raw
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    ),
  ].slice(0, MAX_QUICK_LOG);
}

export function serializeQuickLog(keys: string[]): string {
  return [...new Set(keys)].slice(0, MAX_QUICK_LOG).join(',');
}

export function togglePinned(keys: string[], key: string): string[] {
  if (keys.includes(key)) {
    return keys.filter((k) => k !== key);
  }

  return keys.length >= MAX_QUICK_LOG ? keys : [...keys, key];
}

export const PIN_SUGGESTION_MIN_DAYS = 3;
export const PIN_SUGGESTION_MIN_CYCLES = 2;

export function suggestPin(
  dayLogs: Pick<CycleDayLogDto, 'date' | 'symptoms'>[],
  cycleStarts: number[],
  pinned: string[],
  alreadySuggested: string[]
): string | null {
  const stats = new Map<string, { days: number; cycles: Set<number> }>();
  for (const log of dayLogs) {
    const cycleStart = [...cycleStarts].reverse().find((s) => s <= log.date) ?? -1;
    for (const { key } of log.symptoms) {
      const entry = stats.get(key) ?? { days: 0, cycles: new Set<number>() };
      entry.days += 1;
      entry.cycles.add(cycleStart);
      stats.set(key, entry);
    }
  }

  const candidates = [...stats.entries()]
    .filter(
      ([key, v]) =>
        v.days >= PIN_SUGGESTION_MIN_DAYS &&
        v.cycles.size >= PIN_SUGGESTION_MIN_CYCLES &&
        !pinned.includes(key) &&
        !alreadySuggested.includes(key)
    )
    .sort((a, b) => b[1].days - a[1].days);

  return candidates[0]?.[0] ?? null;
}

export function blankDayLog(date: number): Omit<CycleDayLogDto, 'id' | 'timezone'> {
  return {
    date,
    bleeding: null,
    symptoms: [],
    noSymptoms: false,
    pain: null,
    energy: null,
    note: '',
  };
}

export function patchDayLog(
  existing:
    | Pick<
        CycleDayLogDto,
        | 'date'
        | 'bleeding'
        | 'symptoms'
        | 'noSymptoms'
        | 'pain'
        | 'energy'
        | 'note'
        | 'observations'
      >
    | undefined,
  date: number,
  patch: Partial<Omit<CycleDayLogDto, 'id' | 'timezone' | 'date'>>
): Omit<CycleDayLogDto, 'id' | 'timezone'> {
  const base = existing
    ? {
        date,
        bleeding: existing.bleeding,
        symptoms: existing.symptoms,
        noSymptoms: existing.noSymptoms,
        pain: existing.pain,
        energy: existing.energy,
        note: existing.note,
        observations: existing.observations,
      }
    : blankDayLog(date);

  return { ...base, ...patch };
}
