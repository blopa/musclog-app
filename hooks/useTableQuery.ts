import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { database } from '@/database/database-instance';
import { handleError } from '@/utils/handleError';

type TableQueryOptions<T> = {
  tables: readonly string[];
  load: () => Promise<T>;
  empty: T;
  scope: string;
  key?: string;
  enabled?: boolean;
  debounceMs?: number;
  holdReloads?: boolean;
};

export function useTableQuery<T>({
  tables,
  load,
  empty,
  scope,
  key = '',
  enabled = true,
  debounceMs = 0,
  holdReloads = false,
}: TableQueryOptions<T>): { data: T; isLoading: boolean } {
  const [data, setData] = useState<T>(empty);
  const [isLoading, setIsLoading] = useState(true);
  const requestRef = useRef(0);
  const heldReloadRef = useRef<(() => void) | null>(null);
  const isHeld = useEffectEvent(() => holdReloads);
  const tablesKey = tables.join('|');
  const read = useEffectEvent(async (isNewest: () => boolean) => {
    try {
      const next = await load();
      if (isNewest()) {
        setData(next);
      }
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });
      if (isNewest()) {
        setData(empty);
      }
    } finally {
      if (isNewest()) {
        setIsLoading(false);
      }
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = (delayMs: number) => {
      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        timer = undefined;
        const request = ++requestRef.current;
        void read(() => !cancelled && request === requestRef.current);
      }, delayMs);
    };

    schedule(0);
    const subscription = database.withChangesForTables(tablesKey.split('|')).subscribe(() => {
      if (isHeld()) {
        heldReloadRef.current = () => schedule(0);
        return;
      }

      schedule(debounceMs);
    });
    // WatermelonDB emits once on subscribe, which is not a change to catch up on.
    heldReloadRef.current = null;

    return () => {
      heldReloadRef.current = null;
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [enabled, key, tablesKey, debounceMs]);

  useEffect(() => {
    if (holdReloads) {
      return;
    }

    heldReloadRef.current?.();
    heldReloadRef.current = null;
  }, [holdReloads]);

  if (!enabled) {
    return { data: empty, isLoading: false };
  }

  return { data, isLoading };
}
