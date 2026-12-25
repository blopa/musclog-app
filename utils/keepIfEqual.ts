export function keepIfEqual<T extends object>(previous: T | null, next: T): T {
  if (previous === null) {
    return next;
  }

  const keys = Object.keys(next) as (keyof T)[];
  const unchanged =
    keys.length === Object.keys(previous).length &&
    keys.every((key) => key in previous && Object.is(previous[key], next[key]));

  return unchanged ? previous : next;
}
