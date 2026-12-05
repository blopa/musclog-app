export type LazyValue<T> = {
  get: () => T;
  setForTests: (value: T | undefined) => void;
};

export function lazyValue<T>(read: () => T): LazyValue<T> {
  let cached: { value: T } | null = null;

  return {
    get: () => {
      cached ??= { value: read() };

      return cached.value;
    },
    setForTests: (value) => {
      cached = value === undefined ? null : { value };
    },
  };
}
