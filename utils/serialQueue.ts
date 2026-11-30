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
