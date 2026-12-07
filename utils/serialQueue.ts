export function createSerialQueue() {
  let tail: Promise<unknown> = Promise.resolve();

  return {
    run<T>(operation: () => Promise<T>): Promise<T> {
      const turn = tail.then(operation, operation);
      tail = turn.then(
        () => undefined,
        () => undefined
      );

      return turn;
    },
    reset() {
      tail = Promise.resolve();
    },
  };
}

export function createKeyedSerialQueue() {
  const tails = new Map<string, Promise<unknown>>();

  return {
    async run<T>(keys: readonly string[], operation: () => Promise<T>): Promise<T> {
      const previous = keys.map((key) => tails.get(key) ?? Promise.resolve());
      const turn = Promise.allSettled(previous).then(operation);
      for (const key of keys) {
        tails.set(key, turn);
      }

      try {
        return await turn;
      } finally {
        for (const key of keys) {
          if (tails.get(key) === turn) {
            tails.delete(key);
          }
        }
      }
    },
  };
}
