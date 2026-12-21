export function countDistinctDaysInRange(
  dayIsos: Iterable<string>,
  firstIso: string,
  lastIso: string
): number {
  const days = new Set<string>();
  for (const iso of dayIsos) {
    if (iso >= firstIso && iso <= lastIso) {
      days.add(iso);
    }
  }

  return days.size;
}
