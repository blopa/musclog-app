import { useEffect, useState } from 'react';

export function useDeferredContent(): boolean {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (typeof globalThis.requestIdleCallback === 'function') {
      const id = globalThis.requestIdleCallback(() => {
        setIsReady(true);
      });
      return () => {
        if (typeof globalThis.cancelIdleCallback === 'function') {
          globalThis.cancelIdleCallback(id);
        }
      };
    }

    const id = setTimeout(() => {
      setIsReady(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  return isReady;
}
