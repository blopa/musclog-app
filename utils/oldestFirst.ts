export function oldestFirst<Item>(
  newestFirst: readonly Item[],
  timeOf: (item: Item) => number
): Item[] {
  return [...newestFirst].reverse().sort((a, b) => timeOf(a) - timeOf(b));
}
