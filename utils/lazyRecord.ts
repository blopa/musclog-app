type Loaders = Record<string, () => unknown>;

export type LazyRecord<T extends Loaders> = { readonly [Key in keyof T]: ReturnType<T[Key]> };

export function lazyRecord<T extends Loaders>(loaders: T): LazyRecord<T> {
  const record = {} as Record<string, unknown>;

  for (const [key, load] of Object.entries(loaders)) {
    let loaded: unknown;
    Object.defineProperty(record, key, {
      enumerable: true,
      get: () => (loaded ??= load()),
    });
  }

  return record as LazyRecord<T>;
}
