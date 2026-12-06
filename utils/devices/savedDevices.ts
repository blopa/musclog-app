type LastUsed = { lastConnectedAt?: number | null; createdAt: number };

export function sortByLastUsed<T extends LastUsed>(devices: readonly T[]): T[] {
  return [...devices].sort(
    (a, b) =>
      (b.lastConnectedAt ?? -1) - (a.lastConnectedAt ?? -1) || b.createdAt - a.createdAt
  );
}
