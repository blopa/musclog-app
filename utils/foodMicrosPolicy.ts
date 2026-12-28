import type { MicrosData } from '@/database/models/Food';

export const EXTERNAL_MICRO_SOURCES = ['ai', 'openfood', 'usda', 'musclog'] as const;

export const OWN_RULE_MICRO_SOURCES = ['cnf', 'foundation'] as const;

const UNSTATED_WHEN_ZERO_MICRO_KEYS = ['sugar', 'saturatedFat', 'sodium'] as const;

const EXTERNAL_MICRO_SOURCE_SET = new Set<string>(EXTERNAL_MICRO_SOURCES);
const OWN_RULE_MICRO_SOURCE_SET = new Set<string>(OWN_RULE_MICRO_SOURCES);

export function isExternalMicroSource(
  source: string | null | undefined,
  isAiGenerated?: boolean
): boolean {
  const normalized = source ?? '';
  if (OWN_RULE_MICRO_SOURCE_SET.has(normalized)) {
    return false;
  }

  return EXTERNAL_MICRO_SOURCE_SET.has(normalized) || isAiGenerated === true;
}

export function dropUnstatedZeros(
  micros: MicrosData,
  statedByFood?: MicrosData | null
): MicrosData {
  const unstated = UNSTATED_WHEN_ZERO_MICRO_KEYS.filter(
    (key) => micros[key] === 0 && statedByFood?.[key] !== 0
  );
  if (unstated.length === 0) {
    return micros;
  }

  const stated = { ...micros };
  for (const key of unstated) {
    delete stated[key];
  }

  return stated;
}
