export type ReadCache<T> = {
  get(): Promise<T>;
  clear(): void;
};

export function cachedRead<T>(load: () => Promise<T>): ReadCache<T> {
  let pending: Promise<T> | null = null;

  return {
    get() {
      if (!pending) {
        const attempt: Promise<T> = load().catch((error: unknown) => {
          if (pending === attempt) {
            pending = null;
          }

          throw error;
        });
        pending = attempt;
      }

      return pending;
    },
    clear() {
      pending = null;
    },
  };
}
