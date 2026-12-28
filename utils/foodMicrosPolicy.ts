export const EXTERNAL_MICRO_SOURCES = ['ai', 'openfood', 'usda', 'musclog'] as const;

export const OWN_RULE_MICRO_SOURCES = ['cnf', 'foundation'] as const;

export const UNSTATED_WHEN_ZERO_MICRO_KEYS = ['sugar', 'saturatedFat', 'sodium'] as const;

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
