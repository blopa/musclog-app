import { createGeneration } from '@/utils/generation';

export function createWidgetRefreshQueue<T>(
  read: () => Promise<T>,
  publish: (value: T) => void,
  report: (error: unknown) => void
) {
  const epoch = createGeneration();
  let revision = 0;
  let loopEpoch: number | null = null;
  let disposed = false;

  const refresh = async () => {
    revision += 1;
    const token = epoch.current();
    if (disposed || loopEpoch === token) {
      return;
    }

    loopEpoch = token;
    try {
      while (!disposed && epoch.isCurrent(token)) {
        const current = revision;
        try {
          const value = await read();
          if (!disposed && epoch.isCurrent(token) && current === revision) {
            publish(value);
          }
        } catch (error) {
          report(error);
        }

        if (current === revision) {
          break;
        }
      }
    } finally {
      if (loopEpoch === token) {
        loopEpoch = null;
      }
    }
  };

  return {
    refresh,
    reset: () => {
      epoch.invalidate();
      revision += 1;
    },
    dispose: () => {
      disposed = true;
      epoch.invalidate();
      revision += 1;
    },
  };
}
