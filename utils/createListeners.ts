export function createListeners(): {
  subscribe(listener: () => void): () => void;
  notify(): void;
  clear(): void;
} {
  const listeners = new Set<() => void>();

  return {
    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    notify() {
      listeners.forEach((listener) => listener());
    },
    clear() {
      listeners.clear();
    },
  };
}
