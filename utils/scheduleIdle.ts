export function scheduleIdle(callback: () => void): () => void {
  if (
    typeof globalThis.requestIdleCallback === 'function' &&
    typeof globalThis.cancelIdleCallback === 'function'
  ) {
    const id = globalThis.requestIdleCallback(callback);
    return () => globalThis.cancelIdleCallback(id);
  }

  const timer = setTimeout(callback, 0);
  return () => clearTimeout(timer);
}
