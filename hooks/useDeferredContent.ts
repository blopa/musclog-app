import { useEffect, useState } from 'react';

export function useDeferredContent(): boolean {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const id = requestIdleCallback(() => {
      setIsReady(true);
    });
    return () => cancelIdleCallback(id);
  }, []);

  return isReady;
}
